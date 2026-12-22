import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

export interface TabItem {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

/** Alt sekme çubuğu: ana bölümler tek elle erişilen yerde. */
export function TabBar({ items, label }: { items: TabItem[]; label: string }) {
  return (
    <nav
      aria-label={label}
      className="flex h-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${isActive ? 'font-semibold text-accent' : 'text-muted'}`
          }
        >
          {({ isActive }) => (
            <>
              {/* Seçili sekme yalnız renkle değil çizgiyle de belli olur (vurgusu beyaz kulüplerde renk ayırt ettirmez). */}
              {isActive && <span className="absolute inset-x-3 top-0 h-0.5 rounded-b bg-accent" aria-hidden="true" />}
              <span className="relative">
                {item.icon}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-bold text-bg">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
