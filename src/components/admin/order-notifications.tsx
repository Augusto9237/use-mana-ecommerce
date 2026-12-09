"use client";

import { Bell, ChevronRight } from "lucide-react";
import Link from "next/link";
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
import type { useOrderNotifications } from "@/hooks/use-order-notifications";

type OrderNotificationsProps = ReturnType<typeof useOrderNotifications>;

const MAX_VISIBLE_NOTIFICATIONS = 10;

export function OrderNotifications({
  notifications,
  unreadCount,
  markRead,
  markAllRead,
}: OrderNotificationsProps) {
  const recentNotifications = notifications.slice(0, MAX_VISIBLE_NOTIFICATIONS);
  const notificationLabel =
    unreadCount === 1
      ? "Notificações, 1 item não lido"
      : unreadCount > 1
        ? `Notificações, ${unreadCount} itens não lidos`
        : "Notificações";

  const handleMarkRead = (notificationId: string) => {
    void markRead(notificationId).catch((error: unknown) => {
      console.error("[order-notifications] Failed to mark notification as read", error);
      toast.error("Não foi possível atualizar a notificação.");
    });
  };

  const handleMarkAllRead = () => {
    void markAllRead().catch((error: unknown) => {
      console.error("[order-notifications] Failed to mark notifications as read", error);
      toast.error("Não foi possível atualizar as notificações.");
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={notificationLabel}
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none text-muted">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notificações de pedidos</DropdownMenuLabel>
        <div className="scroll-fade-y max-h-80 overflow-y-auto no-scrollbar">
          {unreadCount > 0 && (
            <>
              <DropdownMenuItem onSelect={handleMarkAllRead}>
                Marcar todas como lidas
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {notifications.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              Nenhum pedido novo.
            </p>
          ) : (
            recentNotifications.map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                asChild
                className={!notification.isRead ? "bg-muted/50" : undefined}
              >
                <Link
                  href={`/admin/orders?search=${encodeURIComponent(notification.data.orderId)}`}
                  onClick={() => handleMarkRead(notification.id)}
                  className="flex cursor-pointer flex-col items-start gap-1"
                >
                  <span className="flex w-full items-center justify-between gap-2 font-medium">
                    <span>
                      {notification.title} #
                      {notification.data.orderId.slice(0, 8)}
                    </span>
                    {!notification.isRead && (
                      <span className="size-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </span>
                  <span className="text-muted-foreground">
                    {notification.data.recipientName} ·{" "}
                    {formatCentsToBRL(notification.data.totalPriceInCents)}
                  </span>
                  {(notification.type === "order.late_payment_review" ||
                    notification.type === "order.stock_shortfall") && (
                      <span className="text-xs text-destructive">
                        {notification.message}
                      </span>
                    )}
                  <span className="text-xs text-muted-foreground">
                    {new Date(notification.createdAt).toLocaleString("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                </Link>
              </DropdownMenuItem>
            ))
          )}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/admin/orders">
            <Button variant="link" size='sm' className="flex items-center justify-between w-full">
              <span>
                Ver todos os pedidos
              </span>
              <ChevronRight className="size-4" />
            </Button>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
