"use client";

import { createContext, useContext } from "react";

import { useOrderNotifications } from "@/hooks/use-order-notifications";
import { authClient } from "@/lib/auth-client";

type OrderNotificationsValue = ReturnType<typeof useOrderNotifications>;

const OrderNotificationsContext = createContext<OrderNotificationsValue | null>(
  null,
);

export function OrderNotificationsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = authClient.useSession();
  const notifications = useOrderNotifications(
    session?.user?.role === "admin" ? session.user.id : null,
  );

  return (
    <OrderNotificationsContext.Provider value={notifications}>
      {children}
    </OrderNotificationsContext.Provider>
  );
}

export function useAdminOrderNotifications() {
  const notifications = useContext(OrderNotificationsContext);
  if (!notifications) {
    throw new Error(
      "Admin order notifications must be used within OrderNotificationsProvider",
    );
  }
  return notifications;
}
