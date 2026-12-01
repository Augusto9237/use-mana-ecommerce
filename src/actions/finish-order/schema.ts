import { z } from "zod";

export const finishOrderSchema = z.object({
  deliveryType: z.enum(["delivery", "pickup"]).default("delivery"),
});

export type FinishOrderSchema = z.infer<typeof finishOrderSchema>;
