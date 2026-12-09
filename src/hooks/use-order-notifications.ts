"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { formatCentsToBRL } from "@/helpers/money";

const ORDER_NOTIFICATION_QUERY_KEY = ["admin", "order-notifications"] as const;
const POLL_INTERVAL_MS = 30_000;
const MAX_VISIBLE_NOTIFICATIONS = 50;
const MAX_SYNC_PAGES = 10;

const notificationSchema = z.object({
  id: z.uuid(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  data: z.object({
    orderId: z.uuid(),
    recipientName: z.string(),
    totalPriceInCents: z.number().int(),
  }),
  createdAt: z.iso.datetime(),
  isRead: z.boolean(),
});

const responseSchema = z.object({
  notifications: z.array(notificationSchema),
  unreadCount: z.number().int().nonnegative(),
  cursor: z.string().nullable(),
  hasMore: z.boolean(),
});
const notificationByIdResponseSchema = z.object({
  notification: notificationSchema,
  unreadCount: z.number().int().nonnegative(),
});

const serverEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("unavailable") }),
  z.object({
    type: z.literal("notification.created"),
    notificationId: z.uuid(),
  }),
]);
const readResponseSchema = z.object({
  unreadCount: z.number().int().nonnegative(),
});

type OrderNotification = z.infer<typeof notificationSchema>;
type OrderNotificationsResponse = z.infer<typeof responseSchema>;
type ConnectionStatus = "connecting" | "connected" | "disconnected";

async function requestNotifications(
  after: string | null,
  signal?: AbortSignal,
) {
  const search = new URLSearchParams({ limit: after ? "100" : "50" });
  if (after) search.set("after", after);

  const response = await fetch(
    `/api/admin/order-notifications?${search.toString()}`,
    { cache: "no-store", signal },
  );
  if (!response.ok) {
    throw new Error(`Notification request failed with status ${response.status}`);
  }

  const parsed = responseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error("Notification response had an invalid shape");
  }
  return parsed.data;
}

async function requestNotificationById(
  notificationId: string,
  signal: AbortSignal,
) {
  const search = new URLSearchParams({ notificationId });
  const response = await fetch(
    `/api/admin/order-notifications?${search.toString()}`,
    { cache: "no-store", signal },
  );
  if (!response.ok) {
    throw new Error(
      `Notification request failed with status ${response.status}`,
    );
  }

  const parsed = notificationByIdResponseSchema.safeParse(
    await response.json(),
  );
  if (!parsed.success) {
    throw new Error("Notification response had an invalid shape");
  }
  return parsed.data;
}

function mergeNotifications(
  current: OrderNotification[],
  incoming: OrderNotification[],
) {
  const byId = new Map<string, OrderNotification>();
  for (const notification of [...incoming, ...current]) {
    byId.set(notification.id, notification);
  }

  return [...byId.values()]
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() -
          new Date(left.createdAt).getTime() ||
        right.id.localeCompare(left.id),
    )
    .slice(0, MAX_VISIBLE_NOTIFICATIONS);
}

export function useOrderNotifications(userId: string | null) {
  const enabled = userId !== null;
  const queryClient = useQueryClient();
  const router = useRouter();
  const queryKey = useMemo(
    () => [...ORDER_NOTIFICATION_QUERY_KEY, userId] as const,
    [userId],
  );
  const cursorRef = useRef<string | null>(null);
  const seenNotificationIds = useRef(new Set<string>());
  const pendingNotificationIds = useRef(new Set<string>());
  const hasHydrated = useRef(false);
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttempt = useRef(0);
  const isRealtimeReady = useRef(false);
  const hasReportedQueryError = useRef(false);
  const [connectionStatusState, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const previousUserId = useRef(userId);

  const syncNotifications = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<OrderNotificationsResponse> => {
      const current =
        queryClient.getQueryData<OrderNotificationsResponse>(
          queryKey,
        );
      let after = cursorRef.current;
      let cursor = after;
      let unreadCount = current?.unreadCount ?? 0;
      let incoming: OrderNotification[] = [];

      for (const notificationId of pendingNotificationIds.current) {
        const result = await requestNotificationById(notificationId, signal);
        incoming.push(result.notification);
        unreadCount = result.unreadCount;
        pendingNotificationIds.current.delete(notificationId);
      }

      for (let page = 0; page < MAX_SYNC_PAGES; page += 1) {
        const result = await requestNotifications(after, signal);
        incoming = [...incoming, ...result.notifications];
        unreadCount = result.unreadCount;
        if (result.cursor) cursor = result.cursor;
        if (!result.hasMore || !result.cursor || result.cursor === after) break;
        after = result.cursor;
      }

      cursorRef.current = cursor;
      return {
        notifications: mergeNotifications(
          current?.notifications ?? [],
          incoming,
        ),
        unreadCount,
        cursor,
        hasMore: false,
      };
    },
    [queryClient, queryKey],
  );

  const query = useQuery({
    queryKey,
    queryFn: syncNotifications,
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
  });

  const invalidateNotifications = useCallback(() => {
    void queryClient
      .invalidateQueries({ queryKey })
      .catch((error: unknown) => {
        console.error("[order-notifications] Failed to synchronize notifications", error);
      });
  }, [queryClient, queryKey]);

  useEffect(() => {
    if (previousUserId.current === userId) return;
    previousUserId.current = userId;
    cursorRef.current = null;
    seenNotificationIds.current.clear();
    pendingNotificationIds.current.clear();
    hasHydrated.current = false;
  }, [userId]);

  useEffect(() => {
    if (!enabled || !query.data) return;

    if (!hasHydrated.current) {
      for (const notification of query.data.notifications) {
        seenNotificationIds.current.add(notification.id);
      }
      hasHydrated.current = true;
      hasReportedQueryError.current = false;
      return;
    }

    let shouldRefreshOrders = false;
    for (const notification of query.data.notifications) {
      if (seenNotificationIds.current.has(notification.id)) continue;
      seenNotificationIds.current.add(notification.id);

      if (notification.type === "order.created") {
        shouldRefreshOrders = true;
        toast.info(notification.title, {
          description: `${notification.data.recipientName} · ${formatCentsToBRL(notification.data.totalPriceInCents)}`,
          action: {
            label: "Ver pedido",
            onClick: () =>
              router.push(
                `/admin/orders?search=${encodeURIComponent(notification.data.orderId)}`,
              ),
          },
        });
      } else if (
        notification.type === "order.late_payment_review" ||
        notification.type === "order.stock_shortfall"
      ) {
        shouldRefreshOrders = true;
        toast.error(notification.title, {
          description: notification.message,
          action: {
              label: "Revisar pedido",
              onClick: () =>
                router.push(
                  `/admin/orders?search=${encodeURIComponent(notification.data.orderId)}`,
                ),
          },
        });
      }
    }

    if (shouldRefreshOrders) {
      router.refresh();
    }

    hasReportedQueryError.current = false;
  }, [enabled, query.data, router]);

  useEffect(() => {
    if (query.error && !hasReportedQueryError.current) {
      console.error(
        "[order-notifications] Failed to synchronize notifications:",
        query.error,
      );
      toast.error("Não foi possível verificar novos pedidos.");
      hasReportedQueryError.current = true;
    }
  }, [query.error]);

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    let socket: WebSocket | null = null;
    let pollTimer: number | null = null;

    const scheduleReconnect = () => {
      if (!active || reconnectTimerRef.current !== null) return;
      const delay = Math.min(1_000 * 2 ** reconnectAttempt.current, 30_000);
      reconnectAttempt.current += 1;
      const jitter = Math.floor(Math.random() * 500);
      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = null;
        connect();
      }, delay + jitter);
    };

    const connect = () => {
      if (
        !active ||
        document.visibilityState === "hidden" ||
        (socket &&
          (socket.readyState === WebSocket.CONNECTING ||
            socket.readyState === WebSocket.OPEN))
      ) {
        return;
      }

      setConnectionStatus("connecting");
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const connectedSocket = new WebSocket(
        `${protocol}//${window.location.host}/api/admin/realtime`,
      );
      socket = connectedSocket;
      socketRef.current = connectedSocket;

      connectedSocket.addEventListener("message", (event) => {
        let payload: unknown;
        try {
          payload = JSON.parse(String(event.data));
        } catch {
          console.error("[order-notifications] Received invalid WebSocket JSON");
          connectedSocket.close(1002, "Invalid event");
          return;
        }

        const parsedEvent = serverEventSchema.safeParse(payload);
        if (!parsedEvent.success) {
          console.error("[order-notifications] Received invalid WebSocket event");
          connectedSocket.close(1002, "Invalid event");
          return;
        }

        if (parsedEvent.data.type === "ready") {
          isRealtimeReady.current = true;
          reconnectAttempt.current = 0;
          setConnectionStatus("connected");
          invalidateNotifications();
          return;
        }

        if (parsedEvent.data.type === "unavailable") {
          isRealtimeReady.current = false;
          setConnectionStatus("disconnected");
          invalidateNotifications();
          return;
        }

        pendingNotificationIds.current.add(parsedEvent.data.notificationId);
        invalidateNotifications();
      });

      connectedSocket.addEventListener("close", () => {
        if (!active || socketRef.current !== connectedSocket) return;
        socketRef.current = null;
        isRealtimeReady.current = false;
        setConnectionStatus("disconnected");
        invalidateNotifications();
        scheduleReconnect();
      });

      connectedSocket.addEventListener("error", () => {
        connectedSocket.close();
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      invalidateNotifications();
      if (!socket || socket.readyState === WebSocket.CLOSED) connect();
    };

    connect();
    pollTimer = window.setInterval(() => {
      if (
        document.visibilityState === "hidden" ||
        isRealtimeReady.current
      ) {
        return;
      }
      invalidateNotifications();
    }, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      isRealtimeReady.current = false;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      document.removeEventListener("visibilitychange", onVisibilityChange);
      socket?.close();
      socketRef.current = null;
    };
  }, [enabled, invalidateNotifications]);

  const markRead = useCallback(
    async (notificationId: string) => {
      const response = await fetch("/api/admin/order-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-read", notificationId }),
      });
      if (!response.ok) {
        throw new Error(`Mark-read request failed with status ${response.status}`);
      }
      const parsed = readResponseSchema.safeParse(await response.json());
      if (!parsed.success) {
        throw new Error("Mark-read response had an invalid shape");
      }
      queryClient.setQueryData<OrderNotificationsResponse>(queryKey, (current) =>
        current
          ? {
              ...current,
              unreadCount: parsed.data.unreadCount,
              notifications: current.notifications.map((notification) =>
                notification.id === notificationId
                  ? { ...notification, isRead: true }
                  : notification,
              ),
            }
          : current,
      );
      invalidateNotifications();
    },
    [invalidateNotifications, queryClient, queryKey],
  );

  const markAllRead = useCallback(async () => {
    const response = await fetch("/api/admin/order-notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark-all-read" }),
    });
    if (!response.ok) {
      throw new Error(`Mark-all-read request failed with status ${response.status}`);
    }
    const parsed = readResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error("Mark-all-read response had an invalid shape");
    }
    queryClient.setQueryData<OrderNotificationsResponse>(queryKey, (current) =>
      current
        ? {
            ...current,
            unreadCount: parsed.data.unreadCount,
            notifications: current.notifications.map((notification) => ({
              ...notification,
              isRead: true,
            })),
          }
        : current,
    );
    invalidateNotifications();
  }, [invalidateNotifications, queryClient, queryKey]);

  return {
    notifications: enabled ? query.data?.notifications ?? [] : [],
    unreadCount: enabled ? query.data?.unreadCount ?? 0 : 0,
    connectionStatus: enabled ? connectionStatusState : "disconnected",
    markRead,
    markAllRead,
  };
}
