import { ArrowRight, LoaderCircle } from "lucide-react";

export function PrimaryButton({
  children,
  loading = false,
  disabled = false,
  type = "submit",
  onClick,
}) {
  return (
    <button
      type={type}
      className="login-button"
      disabled={disabled || loading}
      aria-busy={loading}
      onClick={onClick}
    >
      {children}
      {loading ? (
        <LoaderCircle size={18} className="auth-spin" aria-hidden="true" />
      ) : (
        <ArrowRight size={18} aria-hidden="true" />
      )}
    </button>
  );
}
