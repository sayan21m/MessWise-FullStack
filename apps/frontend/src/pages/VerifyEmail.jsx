import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthHeader } from "../components/auth/AuthHeader";
import { AuthFeedback } from "../components/auth/AuthFeedback";
import { AuthLayout } from "../components/auth/AuthLayout";
import { verifyEmail } from "../services/authApi.js";
import { getErrorMessage } from "../lib/errors.js";

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState(token ? "loading" : "missing");
  const [message, setMessage] = useState(
    token ? "Verifying your email…" : "Verification token is missing."
  );

  useEffect(() => {
    if (!token) return;

    let active = true;

    verifyEmail(token)
      .then((data) => {
        if (!active) return;
        setStatus("success");
        setMessage(data.message || "Email verified successfully. You can sign in now.");
      })
      .catch((error) => {
        if (!active) return;
        setStatus("error");
        setMessage(getErrorMessage(error, "Unable to verify email."));
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthLayout>
      <div className="login-form">
        <AuthHeader
          tag="EMAIL VERIFICATION"
          title="Verify your email"
          subtitle="Email verification confirms your address before you sign in."
        />

        <AuthFeedback tone={status === "missing" ? "error" : status}>
          {message}
        </AuthFeedback>

        <div className="auth-switch">
          <Link to="/">Back to sign in</Link>
        </div>
      </div>
    </AuthLayout>
  );
}
