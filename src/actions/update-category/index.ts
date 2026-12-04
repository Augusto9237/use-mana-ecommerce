"use server";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { categoryTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

import { UpdateCategorySchema, updateCategorySchema } from "./schema";

export const updateCategory = async (data: UpdateCategorySchema) => {
  await requireAdmin();
  updateCategorySchema.parse(data);

  // Verificar se categoria existe
  const existingCategory = await db.query.categoryTable.findFirst({
    where: (category, { eq }) => eq(category.id, data.id),
  });

  if (!existingCategory) {
    throw new Error("Categoria não encontrada");
  }

  // Verificar se slug já pertence a outra categoria
  const slugConflict = await db.query.categoryTable.findFirst({
    where: (category, { and, eq, ne }) =>
      and(eq(category.slug, data.slug), ne(category.id, data.id)),
  });

  if (slugConflict) {
    throw new Error("Já existe outra categoria com este slug");
  }

  const [updatedCategory] = await db
    .update(categoryTable)
    .set({
      name: data.name,
      slug: data.slug,
      imageUrl: data.imageUrl || null,
    })
    .where(eq(categoryTable.id, data.id))
    .returning();

  return updatedCategory;
};
