import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthHeader } from "../components/auth/AuthHeader";
import { AuthFeedback } from "../components/auth/AuthFeedback";
import { AuthLayout } from "../components/auth/AuthLayout";
import { PrimaryButton } from "../components/auth/PrimaryButton";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";
import { acceptInvitation } from "../services/messApi.js";

export function AcceptInvitation() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState(token ? "idle" : "error");
  const [message, setMessage] = useState(token ? "" : "Invitation token is missing.");
  const [loading, setLoading] = useState(false);

  async function handleAccept() {
    if (!token) return;

    if (!isAuthenticated) {
      navigate("/", { state: { from: `/accept-invitation?token=${encodeURIComponent(token)}` } });
      return;
    }

    setLoading(true);
    setStatus("idle");
    setMessage("");

    try {
      await acceptInvitation(token);

      setStatus("success");
      setMessage("Invitation accepted. Opening your dashboard…");
      navigate("/app", { replace: true });
    } catch (error) {
      setStatus("error");
      setMessage(getErrorMessage(error, "Unable to accept invitation."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="login-form">
        <AuthHeader
          tag="MESS INVITATION"
          title="Join your mess"
          subtitle="Accept your invitation to start managing meals and funds together."
        />

        {message && <AuthFeedback tone={status}>{message}</AuthFeedback>}

        <PrimaryButton type="button" loading={loading} disabled={!token} onClick={handleAccept}>
          {loading
            ? "Accepting invitation…"
            : isAuthenticated
              ? "Accept invitation"
              : "Sign in to accept"}
        </PrimaryButton>

        <div className="auth-switch">
          <Link to={isAuthenticated ? "/app" : "/"}>
            {isAuthenticated ? "Back to dashboard" : "Back to sign in"}
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
