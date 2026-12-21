import { Router } from "express";

import { authenticate } from "../middleware/authenticate.middleware.js";
import { validate, validateParams } from "../middleware/validate.middleware.js";

import { messParamsSchema } from "../validators/transaction.validator.js";
import {
  createMealRecordSchema,
  updateMealRecordSchema,
  mealParamsSchema,
} from "../validators/meal.validator.js";

import {
  createMealRecordController,
  getMealRecordController,
  getMealRecordByIdController,
  updateMealRecordController,
  deleteMealRecordController,
  getTotalMealCountController,
  getMealRateController,
} from "../controllers/meal.controller.js";

const router = Router();

router.post(
  "/:mess_id/meals",
  authenticate,
  validateParams(messParamsSchema),
  validate(createMealRecordSchema),
  createMealRecordController
);

router.get(
  "/:mess_id/meals",
  authenticate,
  validateParams(messParamsSchema),
  getMealRecordController
);

router.get(
  "/:mess_id/meals/total",
  authenticate,
  validateParams(messParamsSchema),
  getTotalMealCountController
);

router.get(
  "/:mess_id/meals/rate",
  authenticate,
  validateParams(messParamsSchema),
  getMealRateController
);

router.get(
  "/:mess_id/meals/:meal_id",
  authenticate,
  validateParams(mealParamsSchema),
  getMealRecordByIdController
);

router.patch(
  "/:mess_id/meals/:meal_id",
  authenticate,
  validateParams(mealParamsSchema),
  validate(updateMealRecordSchema),
  updateMealRecordController
);

router.delete(
  "/:mess_id/meals/:meal_id",
  authenticate,
  validateParams(mealParamsSchema),
  deleteMealRecordController
);

export default router;
