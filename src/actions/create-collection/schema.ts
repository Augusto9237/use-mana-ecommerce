import { z } from "zod";

export const createCollectionSchema = z.object({
  name: z.string().trim().min(3, "Nome deve ter pelo menos 3 caracteres"),
  slug: z.string().trim().min(3, "Slug deve ter pelo menos 3 caracteres"),
});

export type CreateCollectionSchema = z.infer<typeof createCollectionSchema>;
