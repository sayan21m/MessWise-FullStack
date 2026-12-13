import { Link, NavLink, Outlet } from "react-router-dom";
import { LogOut, UtensilsCrossed } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";

export function AppShell() {
  const { user, logout } = useAuth();
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");

  return (
    <div className="app-shell">
      <header className="app-topbar">
        <Link to="/app" className="app-brand">
          <span className="app-brand-icon">
            <UtensilsCrossed size={20} aria-hidden="true" />
          </span>
          <span className="app-brand-text">
            Mess<span>Wise</span>
          </span>
        </Link>

        <nav className="app-nav">
          <NavLink to="/app" end>
            My messes
          </NavLink>
        </nav>

        <div className="app-user">
          <div className="app-user-meta">
            <strong>{fullName || "Member"}</strong>
            <span>{user?.mail}</span>
          </div>
          <button type="button" className="app-logout" onClick={logout}>
            <LogOut size={16} aria-hidden="true" />
            Logout
          </button>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
