"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { promotionTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

export const deletePromotion = async (id: string) => {
  await requireAdmin();

  const [deletedPromotion] = await db
    .delete(promotionTable)
    .where(eq(promotionTable.id, id))
    .returning();

  revalidatePath("/admin/promotions");

  return deletedPromotion;
};
