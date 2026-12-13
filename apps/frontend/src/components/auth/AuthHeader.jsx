export function AuthHeader({ tag, title, subtitle }) {
  return (
    <header className="auth-header">
      <div className="welcome-tag">{tag}</div>
      <h1>{title}</h1>
      <p className="subtitle">{subtitle}</p>
    </header>
  );
}
