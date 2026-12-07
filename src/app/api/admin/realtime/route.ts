import { upgradeWebSocket } from "@vercel/functions";

import { adminNotificationRealtime, assertAdminNotificationListenerConfigured } from "@/lib/admin-notification-realtime";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

function isAllowedOrigin(originHeader: string | null) {
  if (!originHeader) return false;

  let origin: string;
  try {
    origin = new URL(originHeader).origin;
  } catch {
    return false;
  }

  const allowedOrigins = [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    ...(process.env.NODE_ENV === "development"
      ? ["http://localhost:3000", "https://localhost:3000"]
      : []),
  ]
    .filter((value): value is string => Boolean(value))
    .flatMap((value) => {
      try {
        return [new URL(value).origin];
      } catch {
        return [];
      }
    });

  return allowedOrigins.includes(origin);
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (session.user.role !== "admin") {
    return Response.json(
      { error: "Forbidden" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!isAllowedOrigin(request.headers.get("origin"))) {
    return Response.json(
      { error: "Origin not allowed" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    assertAdminNotificationListenerConfigured();
  } catch {
    console.error(
      "[admin-notifications] Realtime listener configuration is invalid",
    );
    return Response.json(
      { error: "Realtime notifications are not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return upgradeWebSocket(
    (socket) => {
      void adminNotificationRealtime.add(socket).catch((error: unknown) => {
        console.error("[admin-notifications] Failed to register WebSocket", error);
      });
    },
    { maxPayload: 1024 },
  );
}
