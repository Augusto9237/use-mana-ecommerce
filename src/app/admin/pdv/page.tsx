import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { AdminLayout } from "@/components/admin/admin-layout";

import PdvContent from "./components/pdv-content";

interface PdvPageProps {
  searchParams: Promise<{ customerId?: string }>;
}

export default async function PdvPage({
  searchParams,
}: PdvPageProps) {
  const { customerId } = await searchParams;

  await auth.api.getSession({
    headers: await headers(),
  });

  const [categories, customers, variants] = await Promise.all([
    db.query.categoryTable.findMany(),

    db.query.userTable.findMany({
      where: (user, { eq }) => eq(user.role, "user"),
      with: {
        shippingAddresses: {
          limit: 1,
          orderBy: (address, { desc }) => [
            desc(address.createdAt),
          ],
        },
      },
      orderBy: (users, { asc }) => [asc(users.name)],
    }),

    db.query.productVariantTable.findMany({
      with: {
        product: {
          with: {
            category: true,
          },
        },
      },
    }),
  ]);

  const customerOptions = customers.map((customer) => {
    const address = customer.shippingAddresses[0];

    return {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: address?.phone ?? null,
      cpfOrCnpj: address?.cpfOrCnpj ?? null,
    };
  });

  return (
    <AdminLayout>
      <PdvContent
        variants={variants}
        categories={categories}
        customers={customerOptions}
        selectedCustomerId={customerId}
      />
    </AdminLayout>
  );
}