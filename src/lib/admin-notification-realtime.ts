import { and, eq } from "drizzle-orm";
import { Client } from "pg";
import type { WebSocket } from "ws";
import { z } from "zod";

import { db } from "@/db";
import { notificationTable } from "@/db/schema";

const CHANNEL = "admin_notifications";
const NOTIFICATION_ID_SCHEMA = z.uuid();

function getListenerConnectionString() {
  const rawUrl = process.env.DATABASE_LISTENER_URL;
  if (!rawUrl) {
    throw new Error("DATABASE_LISTENER_URL is required for realtime notifications");
  }

  const url = new URL(rawUrl);
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("DATABASE_LISTENER_URL must be a PostgreSQL connection URL");
  }
  if (
    url.port === "6543" &&
    (url.hostname.endsWith(".pooler.supabase.com") ||
      url.hostname.endsWith(".supabase.co"))
  ) {
    throw new Error(
      "DATABASE_LISTENER_URL must use a direct or session-mode PostgreSQL connection",
    );
  }

  url.searchParams.delete("sslmode");
  url.searchParams.delete("sslrootcert");
  return url.toString();
}

export function assertAdminNotificationListenerConfigured() {
  getListenerConnectionString();
}

type ClientEvent =
  | { type: "ready" }
  | { type: "unavailable" }
  | { type: "notification.created"; notificationId: string };

class AdminNotificationRealtime {
  private readonly sockets = new Set<WebSocket>();
  private client: Client | null = null;
  private connecting: Promise<void> | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempt = 0;
  private listening = false;

  async add(socket: WebSocket) {
    this.sockets.add(socket);
    socket.once("close", () => this.remove(socket));
    socket.once("error", (error) => {
      console.error("[admin-notifications] WebSocket error", error);
      this.remove(socket);
      socket.terminate();
    });
    socket.on("message", () => {
      socket.close(1008, "Server-to-client connection");
    });

    try {
      await this.ensureListener();
      this.send(socket, { type: "ready" });
    } catch (error) {
      this.remove(socket);
      if (socket.readyState === 1) {
        socket.close(1011, "Realtime listener unavailable");
      }
      throw error;
    }
  }

  private remove(socket: WebSocket) {
    this.sockets.delete(socket);
    if (this.sockets.size > 0) return;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopListener();
  }

  private async ensureListener() {
    if (this.listening && this.client) return;
    if (this.connecting) return this.connecting;

    this.connecting = this.connectListener();
    try {
      await this.connecting;
    } finally {
      this.connecting = null;
    }
  }

  private async connectListener() {
    const client = new Client({
      connectionString: getListenerConnectionString(),
      ssl: { rejectUnauthorized: false },
      keepAlive: true,
      connectionTimeoutMillis: 10_000,
    });

    this.client = client;
    client.on("notification", (notification) => {
      if (
        notification.channel !== CHANNEL ||
        !notification.payload ||
        !NOTIFICATION_ID_SCHEMA.safeParse(notification.payload).success
      ) {
        return;
      }
      void this.forward(notification.payload).catch((error: unknown) =>
        this.handleForwardError(client, error),
      );
    });
    client.on("error", (error) => this.handleClientError(client, error));
    client.on("end", () => {
      if (this.client === client) {
        this.client = null;
        this.listening = false;
        this.broadcast({ type: "unavailable" });
        this.scheduleReconnect();
      }
    });

    try {
      await client.connect();
      await client.query(`LISTEN ${CHANNEL}`);
      this.listening = true;
      this.reconnectAttempt = 0;
      if (this.sockets.size === 0) this.stopListener();
    } catch (error) {
      if (this.client === client) this.client = null;
      this.listening = false;
      try {
        await client.end();
      } catch (closeError) {
        console.error("[admin-notifications] Failed to close PostgreSQL listener", closeError);
      }
      this.scheduleReconnect();
      throw error;
    }
  }

  private handleClientError(client: Client, error: Error) {
    console.error("[admin-notifications] PostgreSQL listener error", error);
    if (this.client !== client) return;

    this.client = null;
    this.listening = false;
    this.broadcast({ type: "unavailable" });
    void client.end().catch((closeError: unknown) => {
      console.error("[admin-notifications] Failed to close PostgreSQL listener", closeError);
    });
    this.scheduleReconnect();
  }

  private handleForwardError(client: Client, error: unknown) {
    console.error("[admin-notifications] Failed to forward notification", error);
    if (this.client !== client) return;

    this.broadcast({ type: "unavailable" });

    this.client = null;
    this.listening = false;
    void client.end().catch((closeError: unknown) => {
      console.error("[admin-notifications] Failed to close PostgreSQL listener", closeError);
    });
    this.scheduleReconnect();
  }

  private scheduleReconnect() {
    if (this.sockets.size === 0 || this.reconnectTimer) return;

    const baseDelay = Math.min(1_000 * 2 ** this.reconnectAttempt, 30_000);
    const delay = baseDelay + Math.floor(Math.random() * 500);
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.ensureListener()
        .then(() => this.broadcast({ type: "ready" }))
        .catch((error: unknown) => {
          console.error("[admin-notifications] PostgreSQL listener reconnect failed", error);
          this.scheduleReconnect();
        });
    }, delay);
  }

  private stopListener() {
    const client = this.client;
    this.client = null;
    this.listening = false;
    if (!client) return;

    void client.end().catch((error: unknown) => {
      console.error("[admin-notifications] Failed to close PostgreSQL listener", error);
    });
  }

  private async forward(notificationId: string) {
    const [notification] = await db
      .select({ id: notificationTable.id })
      .from(notificationTable)
      .where(
        and(
          eq(notificationTable.id, notificationId),
          eq(notificationTable.targetRole, "admin"),
        ),
      )
      .limit(1);

    if (!notification) return;
    this.broadcast({
      type: "notification.created",
      notificationId: notification.id,
    });
  }

  private broadcast(event: ClientEvent) {
    for (const socket of this.sockets) {
      this.send(socket, event);
    }
  }

  private send(socket: WebSocket, event: ClientEvent) {
    if (socket.readyState !== 1) {
      this.remove(socket);
      return;
    }

    try {
      socket.send(JSON.stringify(event), (error) => {
        if (!error) return;
        console.error("[admin-notifications] Failed to send WebSocket event", error);
        this.remove(socket);
        socket.terminate();
      });
    } catch (error) {
      console.error("[admin-notifications] Failed to send WebSocket event", error);
      this.remove(socket);
      socket.terminate();
    }
  }
}

const globalForRealtime = globalThis as typeof globalThis & {
  __adminNotificationRealtime?: AdminNotificationRealtime;
};

export const adminNotificationRealtime =
  globalForRealtime.__adminNotificationRealtime ??
  new AdminNotificationRealtime();

globalForRealtime.__adminNotificationRealtime = adminNotificationRealtime;
