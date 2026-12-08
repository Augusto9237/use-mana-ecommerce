"use server";

import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";

import { db } from "@/db";
import {
  cartTable,
  notificationTable,
  orderItemTable,
  orderTable,
  productVariantTable,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { getReservedQuantity } from "@/lib/pending-order-policy";

import { FinishOrderSchema,finishOrderSchema } from "./schema";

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
  if (cart.items.length === 0) {
    throw new Error("O carrinho está vazio.");
  }
  if (!cart.shippingAddress) {
    throw new Error("Shipping address not found");
  }
  const shippingAddress = cart.shippingAddress;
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
    const quantityByVariantAndSize = new Map<string, Map<string, number>>();
    for (const item of cartItemsWithSize) {
      const quantityBySize =
        quantityByVariantAndSize.get(item.productVariant.id) ?? new Map();
      quantityBySize.set(
        item.size,
        (quantityBySize.get(item.size) ?? 0) + item.quantity,
      );
      quantityByVariantAndSize.set(item.productVariant.id, quantityBySize);
    }

    const variantsToCheck = [...quantityByVariantAndSize.entries()].sort(
      ([variantIdA], [variantIdB]) => variantIdA.localeCompare(variantIdB),
    );

    for (const [variantId, quantityBySize] of variantsToCheck) {
      const [variant] = await tx
        .select({ sizeInStock: productVariantTable.sizeInStock })
        .from(productVariantTable)
        .where(eq(productVariantTable.id, variantId))
        .for("update");

      if (!variant) {
        throw new Error("Uma das variantes do carrinho não existe mais.");
      }

      for (const [size, quantity] of quantityBySize) {
        const stockItem = variant.sizeInStock.find(
          (item) => item.size === size,
        );
        if (!stockItem) {
          throw new Error(
            "Um dos tamanhos do carrinho não está mais disponível para essa variante.",
          );
        }

        const reservedQuantity = await getReservedQuantity(tx, {
          productVariantId: variantId,
          size,
        });
        const availableQuantity = Math.max(
          0,
          stockItem.stock - reservedQuantity,
        );

        if (quantity > availableQuantity) {
          throw new Error(
            `Estoque insuficiente para o tamanho ${size}. Disponível: ${availableQuantity} unidade(s).`,
          );
        }
      }
    }

    const [order] = await tx
      .insert(orderTable)
      .values({
        email: shippingAddress.email,
        zipCode: shippingAddress.zipCode,
        country: shippingAddress.country,
        phone: shippingAddress.phone,
        cpfOrCnpj: shippingAddress.cpfOrCnpj,
        city: shippingAddress.city,
        complement: shippingAddress.complement,
        neighborhood: shippingAddress.neighborhood,
        number: shippingAddress.number,
        recipientName: shippingAddress.recipientName,
        state: shippingAddress.state,
        street: shippingAddress.street,
        userId: session.user.id,
        totalPriceInCents,
        shippingFeeInCents: shippingFee,
        shippingAddressId: shippingAddress.id,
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
  const createdOrderId = orderId;
  if (!createdOrderId) {
    throw new Error("Failed to create order");
  }

  try {
    await db.transaction(async (tx) => {
      const [notification] = await tx
        .insert(notificationTable)
        .values({
          type: "order.created",
          title: "Novo pedido recebido",
          message: `Pedido recebido de ${shippingAddress.recipientName}`,
          data: {
            orderId: createdOrderId,
            recipientName: shippingAddress.recipientName,
            totalPriceInCents,
          },
          eventKey: `order.created:${createdOrderId}`,
          targetRole: "admin",
          createdAt: sql`clock_timestamp()`,
        })
        .onConflictDoNothing({ target: notificationTable.eventKey })
        .returning({ id: notificationTable.id });

      if (notification) {
        await tx.execute(
          sql`select pg_notify('admin_notifications', ${notification.id})`,
        );
      }
    });
  } catch (error) {
    console.error(
      `[finish-order] Failed to create admin notification for order ${createdOrderId}:`,
      error,
    );
  }

  return { orderId: createdOrderId };
};
