import { Router } from "express";

import { authenticate } from "../middleware/authenticate.middleware.js";
import { validateParams } from "../middleware/validate.middleware.js";
import { messParamsSchema } from "../validators/transaction.validator.js";
import { getMonthlySummaryController } from "../controllers/summary.controller.js";

const router = Router();

router.get(
  "/:mess_id/summary",
  authenticate,
  validateParams(messParamsSchema),
  getMonthlySummaryController
);

export default router;
