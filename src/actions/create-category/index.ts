"use server";

import { db } from "@/db";
import { categoryTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

import { CreateCategorySchema, createCategorySchema } from "./schema";

export const createCategory = async (data: CreateCategorySchema) => {
  await requireAdmin();
  createCategorySchema.parse(data);

  // Verificar se slug já existe
  const existingCategory = await db.query.categoryTable.findFirst({
    where: (category, { eq }) => eq(category.slug, data.slug),
  });

  if (existingCategory) {
    throw new Error("Categoria com este slug já existe");
  }

  const [newCategory] = await db
    .insert(categoryTable)
    .values({
      name: data.name,
      slug: data.slug,
      imageUrl: data.imageUrl || null,
    })
    .returning();

  return newCategory;
};
