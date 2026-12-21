import { z } from "zod";

// Meal record
export const createMealRecordSchema = z.object({
  meal_count: z
    .number({
      required_error: "Meal count is required",
      invalid_type_error: "Meal count must be a number",
    })
    .int("Meal count must be a whole number")
    .min(0, "Meal count cannot be negative"),

  record_date: z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(new Date(value).getTime()), "Invalid record date")
    .optional(),

  user_id: z
    .number({
      invalid_type_error: "User ID must be a number",
    })
    .int("User ID must be an integer")
    .positive("User ID must be a positive integer")
    .optional(),
});

const recordDate = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(new Date(value).getTime()), "Invalid record date");

// Update meal record
export const updateMealRecordSchema = z
  .object({
    meal_count: z
      .number({
        invalid_type_error: "Meal count must be a number",
      })
      .int("Meal count must be a whole number")
      .min(0, "Meal count cannot be negative")
      .optional(),

    record_date: recordDate.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "At least one field is required" });

// Meal record parameters
export const mealParamsSchema = z.object({
  mess_id: z.string().trim().min(1, "Mess ID is required"),

  meal_id: z
    .string()
    .regex(/^[1-9]\d*$/, "Invalid meal record ID")
    .transform(Number)
    .pipe(z.number().int().positive()),
});
