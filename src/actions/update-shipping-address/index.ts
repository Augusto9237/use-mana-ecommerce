"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/db";
import { cartTable, shippingAddressTable } from "@/db/schema";
import { auth } from "@/lib/auth";

import {
  UpdateShippingAddressSchema,
  updateShippingAddressSchema,
} from "./schema";

export const updateShippingAddress = async (
  data: UpdateShippingAddressSchema,
) => {
  updateShippingAddressSchema.parse(data);

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    throw new Error("Unauthorized");
  }

  const linkedCart = await db.query.cartTable.findFirst({
    where: and(
      eq(cartTable.userId, session.user.id),
      eq(cartTable.shippingAddressId, data.id),
    ),
    columns: { id: true },
  });

  const [shippingAddress] = await db
    .update(shippingAddressTable)
    .set({
      recipientName: data.fullName,
      street: data.address,
      number: data.number,
      complement: data.complement || null,
      city: data.city,
      state: data.state,
      neighborhood: data.neighborhood,
      zipCode: data.zipCode,
      phone: data.phone,
      email: data.email,
      cpfOrCnpj: data.cpf,
    })
    .where(eq(shippingAddressTable.id, data.id))
    .returning();

  if (linkedCart) {
    await db
      .update(cartTable)
      .set({ shippingFeeInCents: null })
      .where(eq(cartTable.id, linkedCart.id));
  }

  revalidatePath("/cart/identification");
  revalidatePath("/addreses");

  return shippingAddress;
};
