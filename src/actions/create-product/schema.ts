import { z } from "zod";

const optionalUuid = (message: string) =>
  z.union([
    z.string().uuid(message),
    z.literal(""),
  ]).optional();

export const createProductSchema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres"),
  description: z.string().min(10, "Descrição deve ter pelo menos 10 caracteres"),
  categoryId: z.string().uuid("ID de categoria inválido"),
  collectionId: optionalUuid("ID de coleção inválido"),
  genderId: optionalUuid("ID de gênero inválido"),
  slug: z.string().min(3, "Slug deve ter pelo menos 3 caracteres"),
});

export const createProductVariantSchema = z.object({
  productId: z.string().uuid("ID de produto inválido"),
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  slug: z.string().min(2, "Slug deve ter pelo menos 2 caracteres"),
  barcode: z
    .string()
    .trim()
    .max(64, "Código de barras deve ter até 64 caracteres")
    .optional(),
  sizeInStock: z
    .array(
      z.object({
        size: z.string().min(1, "Tamanho deve ser preenchido"),
        stock: z
          .number()
          .int()
          .nonnegative("Estoque deve ser zero ou maior"),
      })
    )
    .min(1, "Deve ter pelo menos um tamanho"),
  color: z.string().min(2, "Cor deve ser preenchida"),
  costInCents: z
    .number()
    .int()
    .positive("Custo deve ser maior que zero"),
  priceInCents: z
    .number()
    .int()
    .positive("Preço deve ser maior que zero"),
  discountPriceInCents: z
    .number()
    .int()
    .positive("Preço deve ser maior que zero")
    .optional(),
  imageUrl: z.array(z.string().url("URL de imagem inválida")),
});

export type CreateProductSchema = z.infer<typeof createProductSchema>;
export type CreateProductVariantSchema = z.infer<
  typeof createProductVariantSchema
>;
