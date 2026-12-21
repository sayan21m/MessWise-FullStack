import { Link, NavLink, Outlet } from "react-router-dom";
import { LogOut, UtensilsCrossed } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";

export function AppShell() {
  const { user, logout } = useAuth();
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");

  return (
    <div className="app-shell">
      <a className="app-skip" href="#workspace">
        Skip to workspace
      </a>
      <header className="app-topbar">
        <Link to="/app" className="app-brand">
          <span className="app-brand-icon">
            <UtensilsCrossed size={20} aria-hidden="true" />
          </span>
          <span className="app-brand-text">
            Mess<span>Wise</span>
          </span>
        </Link>

        <nav className="app-nav" aria-label="Workspace navigation">
          <NavLink to="/app" end>
            My messes
          </NavLink>
        </nav>

        <div className="app-user">
          <div className="app-user-meta">
            <strong title={fullName}>{fullName || "Member"}</strong>
            <span title={user?.mail}>{user?.mail}</span>
          </div>
          <button type="button" className="app-logout" onClick={logout}>
            <LogOut size={16} aria-hidden="true" />
            Logout
          </button>
        </div>
      </header>

      <main className="app-main" id="workspace" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
