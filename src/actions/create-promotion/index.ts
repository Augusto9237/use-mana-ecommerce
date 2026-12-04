"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { promotionTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

import { CreatePromotionSchema, createPromotionSchema } from "./schema";

export const createPromotion = async (data: CreatePromotionSchema) => {
  await requireAdmin();
  createPromotionSchema.parse(data);

  const [newPromotion] = await db
    .insert(promotionTable)
    .values({
      title: data.title,
      description: data.description,
      imageUrl: data.imageUrl,
      linkUrl: data.linkUrl,
      isActive: data.isActive,
    })
    .returning();

  revalidatePath("/admin/promotions");

  return newPromotion;
};
