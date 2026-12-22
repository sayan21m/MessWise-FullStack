import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Mail } from "lucide-react";
import { AuthHeader } from "../components/auth/AuthHeader";
import { AuthFeedback } from "../components/auth/AuthFeedback";
import { AuthLayout } from "../components/auth/AuthLayout";
import { AuthSwitch, SecurityNote } from "../components/auth/AuthFooter";
import { Field } from "../components/auth/Field";
import { PrimaryButton } from "../components/auth/PrimaryButton";
import { getErrorMessage } from "../lib/errors.js";
import { requestPasswordReset } from "../services/authApi.js";

export function ForgotPassword() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }

    setLoading(true);

    try {
      const data = await requestPasswordReset(email.trim());
      setMessage(
        `${data.message || "If an account exists for this email, a reset link has been sent."} The link works for 1 hour.`
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to send the reset link."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form className="login-form" onSubmit={handleSubmit}>
        <AuthHeader
          tag="ACCOUNT HELP"
          title="Forgot password?"
          subtitle="Enter the email you signed up with and we'll send you a link to choose a new password."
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

        <PrimaryButton loading={loading}>
          {loading ? "Sending link…" : "Send reset link"}
        </PrimaryButton>

        {error && <AuthFeedback tone="error">{error}</AuthFeedback>}
        {message && <AuthFeedback>{message}</AuthFeedback>}

        <AuthSwitch prompt="Remembered it?" to="/" label="Back to sign in" />
        <SecurityNote />
      </form>
    </AuthLayout>
  );
}
