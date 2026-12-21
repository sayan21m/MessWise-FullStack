import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage } from "../../lib/errors.js";
import { getGoogleClientId, loadGoogleIdentity } from "../../lib/googleIdentity.js";
import { AuthFeedback } from "./AuthFeedback";

export function GoogleButton({ onError }) {
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const hostRef = useRef(null);
  const onErrorRef = useRef(onError);
  const loginWithGoogleRef = useRef(loginWithGoogle);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [configError, setConfigError] = useState(() =>
    getGoogleClientId() ? "" : "Google sign-in is unavailable. Use your email instead."
  );

  useEffect(() => {
    onErrorRef.current = onError;
    loginWithGoogleRef.current = loginWithGoogle;
  }, [onError, loginWithGoogle]);

  useEffect(() => {
    const clientId = getGoogleClientId();
    if (!clientId) return;

    let cancelled = false;

    (async () => {
      try {
        const google = await loadGoogleIdentity();
        if (cancelled || !hostRef.current) return;

        google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response?.credential) {
              onErrorRef.current?.("Google did not return a sign-in credential.");
              return;
            }

            setBusy(true);
            try {
              await loginWithGoogleRef.current(response.credential);
              const redirectTo = location.state?.from || "/app";
              navigate(redirectTo, { replace: true });
            } catch (error) {
              onErrorRef.current?.(getErrorMessage(error, "Google sign-in failed."));
            } finally {
              setBusy(false);
            }
          },
          ux_mode: "popup",
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        hostRef.current.innerHTML = "";
        google.accounts.id.renderButton(hostRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "left",
        });

        if (!cancelled) setReady(true);
      } catch (error) {
        if (!cancelled) {
          setConfigError(getErrorMessage(error, "Unable to start Google sign-in."));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [location.state, navigate]);

  return (
    <div className="google-login-wrap">
      <div className="google-login-host" ref={hostRef} inert={busy || undefined} />
      {configError ? (
        <AuthFeedback tone="error">{configError}</AuthFeedback>
      ) : (
        (!ready || busy) && (
          <p role="status">{busy ? "Signing in with Google…" : "Loading Google sign-in…"}</p>
        )
      )}
    </div>
  );
}
