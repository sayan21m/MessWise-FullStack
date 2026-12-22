import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";

export function AuthFeedback({ children, tone = "success" }) {
  const Icon = tone === "error" ? CircleAlert : tone === "loading" ? LoaderCircle : CircleCheck;
  return (
    <p
      className={`auth-feedback auth-feedback--${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={18} className={tone === "loading" ? "auth-spin" : undefined} aria-hidden="true" />
      {children}
    </p>
  );
}
