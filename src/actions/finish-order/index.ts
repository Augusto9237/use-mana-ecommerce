"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/db";
import {
  cartTable,
  orderItemTable,
  orderTable,
  productVariantTable,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { getReservedQuantity } from "@/lib/pending-order-policy";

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
