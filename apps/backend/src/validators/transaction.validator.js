import { z } from "zod";

// Clients send noon local time, which is up to 12 hours ahead of now in UTC.
const FUTURE_SLACK_MS = 12 * 60 * 60 * 1000;

const transactionDate = z
  .string()
  .datetime({ message: "Invalid transaction date" })
  .refine(
    (value) => new Date(value).getTime() <= Date.now() + FUTURE_SLACK_MS,
    "Transaction date cannot be in the future"
  );

// Cash In
export const cashInSchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, "Category cannot be empty")
    .max(50, "Category cannot exceed 50 characters")
    .optional(),

  amount: z
    .number({
      required_error: "Amount is required",
      invalid_type_error: "Amount must be a number",
    })
    .positive("Amount must be greater than zero")
    .max(9999999999.99, "Amount is too large"),

  description: z.string().trim().max(500, "Description cannot exceed 500 characters").optional(),

  transaction_date: transactionDate.optional(),

  user_id: z
    .number({
      invalid_type_error: "User ID must be a number",
    })
    .int("User ID must be an integer")
    .positive("User ID must be a positive integer")
    .optional(),
});

// Cash Out
export const cashOutSchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, "Category cannot be empty")
    .max(50, "Category cannot exceed 50 characters")
    .optional(),

  amount: z
    .number({
      required_error: "Amount is required",
      invalid_type_error: "Amount must be a number",
    })
    .positive("Amount must be greater than zero")
    .max(9999999999.99, "Amount is too large"),

  description: z.string().trim().max(500, "Description cannot exceed 500 characters").optional(),

  transaction_date: transactionDate.optional(),

  user_id: z
    .number({
      invalid_type_error: "User ID must be a number",
    })
    .int("User ID must be an integer")
    .positive("User ID must be a positive integer")
    .optional(),
});

// Update Transaction
export const updateTransactionSchema = z
  .object({
    category: z
      .string()
      .trim()
      .min(1, "Category cannot be empty")
      .max(50, "Category cannot exceed 50 characters")
      .optional(),

    amount: z
      .number({
        invalid_type_error: "Amount must be a number",
      })
      .positive("Amount must be greater than zero")
      .max(9999999999.99, "Amount is too large")
      .optional(),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .nullable()
      .optional(),

    transaction_date: transactionDate.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "At least one field is required" });

// Transaction ID parameters
export const transactionParamsSchema = z.object({
  mess_id: z.string().trim().min(1, "Mess ID is required"),

  tid: z
    .string()
    .regex(/^[1-9]\d*$/, "Invalid transaction ID")
    .transform(Number)
    .pipe(z.number().int().positive()),
});

// Mess ID parameters
export const messParamsSchema = z.object({
  mess_id: z.string().trim().min(1, "Mess ID is required"),
});

// Clear a member's due for a month
export const clearDueSchema = z.object({
  month: z
    .string({
      required_error: "Month is required",
    })
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be in YYYY-MM format"),

  user_id: z
    .number({
      invalid_type_error: "User ID must be a number",
    })
    .int("User ID must be an integer")
    .positive("User ID must be a positive integer")
    .optional(),
});
