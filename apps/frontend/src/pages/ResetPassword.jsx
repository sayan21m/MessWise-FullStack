import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Lock } from "lucide-react";
import { AuthHeader } from "../components/auth/AuthHeader";
import { AuthFeedback } from "../components/auth/AuthFeedback";
import { AuthLayout } from "../components/auth/AuthLayout";
import { SecurityNote } from "../components/auth/AuthFooter";
import { Field } from "../components/auth/Field";
import { PrimaryButton } from "../components/auth/PrimaryButton";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";
import { resetPassword } from "../services/authApi.js";

export function ResetPassword() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(
    token ? "" : "This reset link is incomplete. Request a new one."
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const data = await resetPassword(token, password);
      if (isAuthenticated) logout();
      navigate("/", {
        replace: true,
        state: {
          notice: data.message || "Password updated. You can sign in with your new password.",
        },
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reset your password."));
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form className="login-form" onSubmit={handleSubmit}>
        <AuthHeader
          tag="ACCOUNT HELP"
          title="Choose a new password"
          subtitle="Use at least 8 characters. You'll be signed out on your other devices."
        />

        <Field
          id="password"
          label="New password"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          placeholder="Enter a new password"
        />
        <Field
          id="confirmPassword"
          label="Confirm new password"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Confirm your new password"
        />

        <PrimaryButton loading={loading} disabled={!token}>
          {loading ? "Saving…" : "Save new password"}
        </PrimaryButton>

        {error && <AuthFeedback tone="error">{error}</AuthFeedback>}

        <div className="auth-switch">
          <Link to="/forgot-password">Request a new link</Link>
          {" · "}
          <Link to="/">Back to sign in</Link>
        </div>
        <SecurityNote />
      </form>
    </AuthLayout>
  );
}
