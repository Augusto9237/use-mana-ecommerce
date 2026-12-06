"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatCentsToBRL } from "@/helpers/money";

const POLL_INTERVAL_MS = 30_000;
const MAX_VISIBLE_NOTIFICATIONS = 8;

type OrderNotification = {
  id: string;
  recipientName: string;
  totalPriceInCents: number;
  createdAt: string;
};

type OrderNotificationsResponse = {
  cursor: string;
  orders: OrderNotification[];
};

export function OrderNotifications() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<OrderNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const seenOrderIds = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    let isPolling = false;
    let hasReportedError = false;
    let cursor = new Date().toISOString();
    const controller = new AbortController();

    const pollForOrders = async () => {
      if (!active || isPolling || document.visibilityState === "hidden") return;

      isPolling = true;
      try {
        const response = await fetch(
          `/api/admin/order-notifications?since=${encodeURIComponent(cursor)}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error(
            `Order notification request failed with status ${response.status}`,
          );
        }

        const result =
          (await response.json()) as OrderNotificationsResponse;
        if (!active) return;

        const nextCursor = new Date(result.cursor);
        if (Number.isNaN(nextCursor.getTime())) {
          throw new Error("Order notification response contained an invalid cursor");
        }
        cursor = nextCursor.toISOString();

        const newOrders = result.orders.filter(
          (order) => !seenOrderIds.current.has(order.id),
        );
        seenOrderIds.current = new Set(
          result.orders.map((order) => order.id),
        );

        if (newOrders.length > 0) {
          setNotifications((current) =>
            [...newOrders.slice().reverse(), ...current].slice(
              0,
              MAX_VISIBLE_NOTIFICATIONS,
            ),
          );
          setUnreadCount((current) => current + newOrders.length);

          for (const order of newOrders) {
            toast.info("Novo pedido recebido", {
              description: `${order.recipientName} · ${formatCentsToBRL(order.totalPriceInCents)}`,
              action: {
                label: "Ver pedido",
                onClick: () =>
                  router.push(
                    `/admin/orders?search=${encodeURIComponent(order.id)}`,
                  ),
              },
            });
          }
        }

        hasReportedError = false;
      } catch (error) {
        if (active && !hasReportedError) {
          console.error("[order-notifications] Failed to check new orders:", error);
          toast.error("Não foi possível verificar novos pedidos.");
          hasReportedError = true;
        }
      } finally {
        isPolling = false;
      }
    };

    void pollForOrders();
    const intervalId = window.setInterval(
      () => void pollForOrders(),
      POLL_INTERVAL_MS,
    );

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [router]);

  const notificationLabel =
    unreadCount === 1
      ? "Notificações, 1 pedido novo"
      : unreadCount > 1
        ? `Notificações, ${unreadCount} pedidos novos`
        : "Notificações";

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) setUnreadCount(0);
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={notificationLabel}
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none text-destructive-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notificações de pedidos</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {notifications.length === 0 ? (
          <p className="px-2 py-4 text-center text-sm text-muted-foreground">
            Nenhum pedido novo.
          </p>
        ) : (
          notifications.map((order) => (
            <DropdownMenuItem key={order.id} asChild>
              <Link
                href={`/admin/orders?search=${encodeURIComponent(order.id)}`}
                className="flex cursor-pointer flex-col items-start gap-1"
              >
                <span className="font-medium">
                  Novo pedido #{order.id.slice(0, 8)}
                </span>
                <span className="text-muted-foreground">
                  {order.recipientName} ·{" "}
                  {formatCentsToBRL(order.totalPriceInCents)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(order.createdAt).toLocaleString("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </Link>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/admin/orders">Ver todos os pedidos</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
