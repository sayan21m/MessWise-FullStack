import { CalendarDays, IndianRupee, Sandwich, Utensils } from "lucide-react";

export function BrandPanel() {
  return (
    <aside className="brand-panel" aria-label="About MessWise">
      <header className="brand">
        <div className="brand-icon">
          <Utensils size={22} aria-hidden="true" />
        </div>

        <div>
          <div className="brand-name">
            Mess<span>Wise</span>
          </div>
          <div className="brand-subtitle">Mess management</div>
        </div>
      </header>

      <div className="brand-content">
        <div className="eyebrow">Your shared table</div>

        <p className="brand-headline">
          Good food.
          <br />
          <span>Brighter days.</span>
        </p>

        <p className="brand-description">
          Menus, meals and shared expenses. Everything your mess needs, in one place.
        </p>
      </div>

      <ul className="features" aria-label="MessWise features">
        <Feature icon={CalendarDays} title="Daily menu" />
        <Feature icon={Sandwich} title="Meal tracking" />
        <Feature icon={IndianRupee} title="Payments" />
      </ul>
    </aside>
  );
}

function Feature({ icon: Icon, title }) {
  return (
    <li className="feature">
      <Icon size={16} aria-hidden="true" />
      {title}
    </li>
  );
}
