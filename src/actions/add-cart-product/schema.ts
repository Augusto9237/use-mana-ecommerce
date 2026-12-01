import { z } from "zod";

export const addProductToCartSchema = z.object({
  productVariantId: z.uuid(),
  size: z.string().trim().min(1, "Selecione um tamanho"),
  quantity: z.number().min(1),
});

export type AddProductToCartSchema = z.infer<typeof addProductToCartSchema>;
