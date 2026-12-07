import type { ReactNode } from "react";

import { OrderNotificationsProvider } from "@/components/admin/order-notifications-provider";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <OrderNotificationsProvider>{children}</OrderNotificationsProvider>;
}
