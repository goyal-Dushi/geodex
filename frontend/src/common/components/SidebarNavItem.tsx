import { NavLink } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';

interface SidebarNavItemProps {
  to: string;
  label: string;
  icon: LucideIcon;
  badgeText?: string;
  badgeVariant?: 'tertiary' | 'secondary' | 'neutral';
  showAlertDot?: boolean;
  onNavigate?: () => void;
}

const BADGE_VARIANTS: Record<NonNullable<SidebarNavItemProps['badgeVariant']>, string> = {
  tertiary: 'bg-surface-container text-tertiary',
  secondary: 'bg-surface-container text-secondary',
  neutral: 'text-outline',
};

/**
 * Single navigation link row rendered inside `SidebarNav`.
 */
export function SidebarNavItem({
  to,
  label,
  icon: Icon,
  badgeText,
  badgeVariant = 'neutral',
  showAlertDot = false,
  onNavigate,
}: SidebarNavItemProps) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
          isActive
            ? 'bg-surface-container-high text-primary shadow-sm'
            : 'text-text-secondary hover:bg-surface-container-low hover:text-on-surface'
        }`
      }
    >
      <span className="flex items-center gap-2.5 truncate">
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </span>

      <span className="flex items-center gap-1.5">
        {badgeText && (
          <span
            className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold ${BADGE_VARIANTS[badgeVariant]}`}
          >
            {badgeText}
          </span>
        )}
        {showAlertDot && (
          <span className="h-2 w-2 rounded-full bg-[#EF4444]" aria-label="Unread alerts" />
        )}
      </span>
    </NavLink>
  );
}
