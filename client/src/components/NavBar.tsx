import { NavLink } from 'react-router-dom';

export function NavBar() {
  return (
    <nav
      className="w-full border-b px-6 py-3 flex items-center gap-6"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
    >
      <span className="text-sm font-semibold tracking-tight mr-4" style={{ color: 'hsl(var(--foreground))' }}>
        Finance
      </span>
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `text-sm font-medium transition-colors ${isActive ? '' : 'opacity-50 hover:opacity-80'}`
        }
        style={{ color: 'hsl(var(--foreground))' }}
      >
        Portfolio
      </NavLink>
      <NavLink
        to="/real-estate"
        className={({ isActive }) =>
          `text-sm font-medium transition-colors ${isActive ? '' : 'opacity-50 hover:opacity-80'}`
        }
        style={{ color: 'hsl(var(--foreground))' }}
      >
        Real Estate
      </NavLink>
      <NavLink
        to="/stock-options"
        className={({ isActive }) =>
          `text-sm font-medium transition-colors ${isActive ? '' : 'opacity-50 hover:opacity-80'}`
        }
        style={{ color: 'hsl(var(--foreground))' }}
      >
        Stock Options
      </NavLink>
      <NavLink
        to="/investments"
        className={({ isActive }) =>
          `text-sm font-medium transition-colors ${isActive ? '' : 'opacity-50 hover:opacity-80'}`
        }
        style={{ color: 'hsl(var(--foreground))' }}
      >
        Investments
      </NavLink>
    </nav>
  );
}
