import express from "express";
import {
  createUserSchema,
  loginSchema,
  verifyEmailSchema,
  googleLoginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validators/user.validator.js";
import { validate } from "../middleware/validate.middleware.js";
import { createUserController } from "../controllers/user.controller.js";
import {
  loginUserController,
  verifyUserEmailController,
  googleLoginController,
  refreshSessionController,
  logoutController,
  forgotPasswordController,
  resetPasswordController,
} from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/register", validate(createUserSchema), createUserController);
router.post("/login", validate(loginSchema), loginUserController);
router.post("/verify-email", validate(verifyEmailSchema), verifyUserEmailController);
router.post("/google-login", validate(googleLoginSchema), googleLoginController);
router.post("/refresh", validate(refreshTokenSchema), refreshSessionController);
router.post("/logout", validate(refreshTokenSchema), logoutController);
router.post("/forgot-password", validate(forgotPasswordSchema), forgotPasswordController);
router.post("/reset-password", validate(resetPasswordSchema), resetPasswordController);

export default router;
