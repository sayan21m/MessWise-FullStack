import {
  loginUser,
  verifyUserEmail,
  googleLogin,
  refreshSession,
  revokeSession,
  requestPasswordReset,
  resetPassword,
} from "../services/auth.service.js";

export async function refreshSessionController(req, res, next) {
  try {
    const session = await refreshSession(req.body.refresh_token);

    return res.status(200).json({
      success: true,
      message: "Session refreshed",
      ...session,
    });
  } catch (error) {
    next(error);
  }
}

export async function logoutController(req, res, next) {
  try {
    await revokeSession(req.body.refresh_token);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPasswordController(req, res, next) {
  try {
    await requestPasswordReset(req.body.mail);

    return res.status(200).json({
      success: true,
      message: "If an account exists for this email, a reset link has been sent.",
    });
  } catch (error) {
    next(error);
  }
}

export async function resetPasswordController(req, res, next) {
  try {
    await resetPassword(req.body.token, req.body.password);

    return res.status(200).json({
      success: true,
      message: "Password updated. You can sign in with your new password.",
    });
  } catch (error) {
    next(error);
  }
}

export async function loginUserController(req, res, next) {
  try {
    const user = await loginUser(req.body);

    return res.status(200).json({
      success: true,
      message: "Logged in successfully",
      ...user,
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyUserEmailController(req, res, next) {
  try {
    const { token } = req.body;
    const user = await verifyUserEmail(token);

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      user,
    });
  } catch (error) {
    next(error);
  }
}

export async function googleLoginController(req, res, next) {
  try {
    const { id_token } = req.body;
    const user = await googleLogin(id_token);

    return res.status(200).json({
      success: true,
      message: "Logged in successfully",
      ...user,
    });
  } catch (error) {
    next(error);
  }
}
