import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Mail, User } from "lucide-react";
import { AuthHeader } from "../components/auth/AuthHeader";
import { AuthLayout } from "../components/auth/AuthLayout";
import { AuthSwitch, SecurityNote } from "../components/auth/AuthFooter";
import { Field } from "../components/auth/Field";
import { GoogleButton } from "../components/auth/GoogleButton";
import { PrimaryButton } from "../components/auth/PrimaryButton";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!agreed) {
      setError("Please agree to the terms and privacy policy.");
      return;
    }

    setLoading(true);

    try {
      await register({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        mail: email.trim(),
        password,
      });
      setMessage("Account created. Check your email to verify before signing in.");
      setTimeout(() => navigate("/", { replace: true }), 1800);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create account."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form className="login-form" onSubmit={handleSubmit}>
        <AuthHeader
          tag="CREATE ACCOUNT"
          title="Create your account"
          subtitle="Enter your details to get started with MessWise."
        />

        <div className="name-row">
          <Field
            id="firstName"
            label="First name"
            icon={User}
            autoComplete="given-name"
            value={firstName}
            onChange={setFirstName}
            placeholder="Enter first name"
          />
          <Field
            id="lastName"
            label="Last name"
            icon={User}
            autoComplete="family-name"
            value={lastName}
            onChange={setLastName}
            placeholder="Enter last name"
          />
        </div>

        <Field
          id="email"
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          placeholder="Enter your email"
        />

        <Field
          id="password"
          label="Password"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          placeholder="Enter your password"
        />
        <Field
          id="confirmPassword"
          label="Confirm password"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Confirm your password"
        />

        <label className="remember terms">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
          />
          I agree to the terms and privacy policy
        </label>

        <PrimaryButton loading={loading}>Register</PrimaryButton>

        {error && (
          <p className="form-message form-message-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="form-message" role="status">
            {message}
          </p>
        )}

        <div className="divider">or continue with</div>
        <GoogleButton
          onError={(message) => {
            setMessage("");
            setError(message);
          }}
        />
        <AuthSwitch prompt="Already have an account?" to="/" label="Login" />
        <SecurityNote />
      </form>
    </AuthLayout>
  );
}
