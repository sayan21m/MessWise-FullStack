import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { getErrorMessage } from "../../lib/errors.js";
import { getGoogleClientId, loadGoogleIdentity } from "../../lib/googleIdentity.js";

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
    getGoogleClientId() ? "" : "Google sign-in is not configured (missing GOOGLE_CLIENT_ID)."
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
          width: Math.max(hostRef.current.parentElement?.clientWidth || 320, 240),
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
    <div className={`google-login-wrap${busy ? " is-busy" : ""}`}>
      <button type="button" className="google-login-btn" disabled tabIndex={-1} aria-hidden="true">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="google-icon">
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.28 5.65c4.25-3.93 7.49-9.72 7.49-17.3z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59A14.5 14.5 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.92-5.8l-7.28-5.65c-2.02 1.35-4.6 2.15-8.64 2.15-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
        </svg>
        <span>{busy ? "Signing in…" : "Continue with Google"}</span>
      </button>

      <div
        ref={hostRef}
        className="google-login-overlay"
        aria-label="Continue with Google"
        hidden={!ready && !configError}
      />

      {configError && (
        <p className="form-message form-message-error" role="alert">
          {configError}
        </p>
      )}
    </div>
  );
}
