
import { z } from "zod";

export const createShopInventoryLocationSchema = z.object({
  locationCode: z
    .string()
    .trim()
    .min(1, "Location code is required.")
    .max(50, "Location code cannot exceed 50 characters."),

  name: z
    .string()
    .trim()
    .min(1, "Location name is required.")
    .max(150, "Location name cannot exceed 150 characters."),

  description: z
    .string()
    .trim()
    .max(1000, "Description cannot exceed 1000 characters.")
    .nullable()
    .optional(),

  locationType: z.enum([
    "STORE",
    "WAREHOUSE",
    "BRANCH",
    "OTHER",
  ]).default("STORE"),

  allowNegativeStock: z.boolean().default(false),
});

export type CreateShopInventoryLocationInput = z.infer<
  typeof createShopInventoryLocationSchema
>;
