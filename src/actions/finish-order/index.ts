"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/db";
import { cartTable, orderItemTable, orderTable } from "@/db/schema";
import { auth } from "@/lib/auth";

import { finishOrderSchema, FinishOrderSchema } from "./schema";

export const finishOrder = async (data?: FinishOrderSchema) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    throw new Error("Unauthorized");
  }

  const { deliveryType } = finishOrderSchema.parse(data || {});

  const cart = await db.query.cartTable.findFirst({
    where: eq(cartTable.userId, session.user.id),
    with: {
      shippingAddress: true,
      items: {
        with: {
          productVariant: true,
        },
      },
    },
  });

  if (!cart) {
    throw new Error("Cart not found");
  }
  if (!cart.shippingAddress) {
    throw new Error("Shipping address not found");
  }
  const cartItemsWithSize = cart.items.map((item) => {
    const size = item.size;
    if (
      !size ||
      !item.productVariant.sizeInStock.some(
        (sizeInStock) => sizeInStock.size === size,
      )
    ) {
      throw new Error(
        "O carrinho contém um item sem tamanho válido. Remova-o e adicione o produto novamente.",
      );
    }

    return { ...item, size };
  });

  const itemsTotal = cart.items.reduce(
    (acc, item) => acc + (item.productVariant.discountPriceInCents ?? item.productVariant.priceInCents) * item.quantity,
    0,
  );
  const shippingFee =
    deliveryType === "pickup" ? 0 : cart.shippingFeeInCents;
  if (shippingFee === null) {
    throw new Error(
      "Frete não calculado. Selecione o endereço e calcule o frete novamente.",
    );
  }
  const totalPriceInCents = itemsTotal + shippingFee;

  let orderId: string | undefined;
  await db.transaction(async (tx) => {
    if (!cart.shippingAddress) {
      throw new Error("Shipping address not found");
    }
    const [order] = await tx
      .insert(orderTable)
      .values({
        email: cart.shippingAddress.email,
        zipCode: cart.shippingAddress.zipCode,
        country: cart.shippingAddress.country,
        phone: cart.shippingAddress.phone,
        cpfOrCnpj: cart.shippingAddress.cpfOrCnpj,
        city: cart.shippingAddress.city,
        complement: cart.shippingAddress.complement,
        neighborhood: cart.shippingAddress.neighborhood,
        number: cart.shippingAddress.number,
        recipientName: cart.shippingAddress.recipientName,
        state: cart.shippingAddress.state,
        street: cart.shippingAddress.street,
        userId: session.user.id,
        totalPriceInCents,
        shippingFeeInCents: shippingFee,
        shippingAddressId: cart.shippingAddress!.id,
      })
      .returning();
    if (!order) {
      throw new Error("Failed to create order");
    }
    orderId = order.id;
    const orderItemsPayload: Array<typeof orderItemTable.$inferInsert> =
      cartItemsWithSize.map((item) => ({
        orderId: order.id,
        productVariantId: item.productVariant.id,
        size: item.size,
        quantity: item.quantity,
        priceInCents: item.productVariant.discountPriceInCents ?? item.productVariant.priceInCents,
      }));
    await tx.insert(orderItemTable).values(orderItemsPayload);
  });
  if (!orderId) {
    throw new Error("Failed to create order");
  }
  return { orderId };
};
