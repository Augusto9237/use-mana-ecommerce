"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { promotionTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

import { UpdatePromotionSchema, updatePromotionSchema } from "./schema";

export const updatePromotion = async (data: UpdatePromotionSchema) => {
  await requireAdmin();
  updatePromotionSchema.parse(data);

  const [updatedPromotion] = await db
    .update(promotionTable)
    .set({
      title: data.title,
      description: data.description,
      imageUrl: data.imageUrl,
      linkUrl: data.linkUrl,
      isActive: data.isActive,
    })
    .where(eq(promotionTable.id, data.id))
    .returning();

  revalidatePath("/admin/promotions");

  return updatedPromotion;
};
