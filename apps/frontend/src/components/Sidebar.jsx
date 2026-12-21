import { Link, NavLink, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowLeftRight,
  CalendarDays,
  ClipboardList,
  House,
  Settings,
  Soup,
  Users,
  UtensilsCrossed,
} from "lucide-react";

import "./Sidebar.css";

const ITEMS = [
  { label: "Dashboard", Icon: House, dashboard: true },
  { label: "Transactions", Icon: ArrowLeftRight, section: "transactions" },
  { label: "Meals", Icon: UtensilsCrossed, section: "meals" },
  { label: "Members", Icon: Users, section: "members" },
  { label: "Menu", Icon: ClipboardList },
  { label: "Monthly Summary", Icon: CalendarDays, section: "summary" },
  { label: "Settings", Icon: Settings },
];

function Sidebar() {
  const { messId } = useParams();

  return (
    <aside className="sidebar">
      <Link to="/app" className="sidebar-brand">
        <span className="sidebar-brand-icon">
          <UtensilsCrossed size={20} aria-hidden="true" />
        </span>
        <span className="sidebar-brand-text">MessWise</span>
      </Link>

      <Link to="/app" className="sidebar-back">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to my messes</span>
      </Link>

      <nav aria-label="Main navigation" className="sidebar-nav">
        <ul className="sidebar-list">
          {ITEMS.map(({ label, Icon, dashboard, section }) => (
            <li key={label}>
              {dashboard || (section && messId) ? (
                <NavLink
                  to={
                    section
                      ? `/app/messes/${messId}/${section}`
                      : messId
                        ? `/app/messes/${messId}`
                        : "/app"
                  }
                  end
                  className="sidebar-item"
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ) : (
                <span className="sidebar-item is-disabled" aria-disabled="true">
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                  <small className="sidebar-soon">Soon</small>
                </span>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-promo" aria-hidden="true">
        <Soup size={44} strokeWidth={1.4} />
        <p>
          Manage your mess
          <br />
          the smart way.
        </p>
      </div>
    </aside>
  );
}

export default Sidebar;
