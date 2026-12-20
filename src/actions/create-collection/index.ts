"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { collectionTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

import { CreateCollectionSchema, createCollectionSchema } from "./schema";
import { generateSlug } from "@/lib/slug-generator";

export const createCollection = async (data: CreateCollectionSchema) => {
  await requireAdmin();
  const parsed = createCollectionSchema.parse(data);

  // Verificar se slug já existe
  const existingCollection = await db.query.collectionTable.findFirst({
    where: (collection, { eq }) => eq(collection.slug, parsed.slug),
  });

  if (existingCollection) {
    throw new Error("Coleção com este slug já existe");
  }

  const [newCollection] = await db
    .insert(collectionTable)
    .values({
      name: parsed.name,
      slug: parsed.slug,
    })
    .returning();

  revalidatePath("/admin/products");

  return newCollection;
};
