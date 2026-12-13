import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import { AuthHeader } from "../components/auth/AuthHeader";
import { AuthFeedback } from "../components/auth/AuthFeedback";
import { AuthLayout } from "../components/auth/AuthLayout";
import { AuthSwitch, SecurityNote } from "../components/auth/AuthFooter";
import { Field } from "../components/auth/Field";
import { GoogleButton } from "../components/auth/GoogleButton";
import { PrimaryButton } from "../components/auth/PrimaryButton";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your login credentials.");
      return;
    }

    setLoading(true);

    try {
      await login(email.trim(), password);
      if (!remember) {
        // Session still uses localStorage for API auth; remember is UI-only for now.
      }
      const redirectTo = location.state?.from || "/app";
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign in."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form className="login-form" onSubmit={handleSubmit}>
        <AuthHeader
          tag="WELCOME BACK"
          title="Sign in"
          subtitle="Sign in to see your meals, payments and mess updates."
        />

        <Field
          id="email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="username"
          value={email}
          onChange={setEmail}
          placeholder="Enter your email"
        />
        <Field
          id="password"
          label="Password"
          icon={Lock}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          placeholder="Enter your password"
        />

        <div className="form-options">
          <label className="remember">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            Remember me
          </label>
          <a href="/forgot-password">Forgot password?</a>
        </div>

        <PrimaryButton loading={loading}>{loading ? "Signing in…" : "Sign in"}</PrimaryButton>

        {error && <AuthFeedback tone="error">{error}</AuthFeedback>}
        {message && <AuthFeedback>{message}</AuthFeedback>}

        <div className="divider">or</div>
        <GoogleButton
          onError={(message) => {
            setMessage("");
            setError(message);
          }}
        />
        <AuthSwitch prompt="Don't have an account?" to="/register" label="Create account" />
        <SecurityNote />
      </form>
    </AuthLayout>
  );
}
