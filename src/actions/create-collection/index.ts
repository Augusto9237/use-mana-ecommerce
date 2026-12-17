"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { collectionTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

import { CreateCollectionSchema, createCollectionSchema } from "./schema";

function generateCollectionSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const createCollection = async (data: CreateCollectionSchema) => {
  await requireAdmin();
  const parsed = createCollectionSchema.parse(data);

  const slug = generateCollectionSlug(parsed.name);
  if (!slug) {
    throw new Error("Nome inválido para gerar o slug da coleção");
  }

  // Verificar se slug já existe
  const existingCollection = await db.query.collectionTable.findFirst({
    where: (collection, { eq }) => eq(collection.slug, slug),
  });

  if (existingCollection) {
    throw new Error("Coleção com este slug já existe");
  }

  const [newCollection] = await db
    .insert(collectionTable)
    .values({
      name: parsed.name,
      slug,
    })
    .returning();

  revalidatePath("/admin/products");

  return newCollection;
};
