import { CheckCircle2, Circle } from 'lucide-react';
import type { PasswordRequirementItem } from '@/pages/Auth/utils/passwordValidation';

interface PasswordRequirementsListProps {
  id: string;
  requirements: PasswordRequirementItem[];
  hasTyped: boolean;
}

/**
 * Live password complexity checklist displayed beneath the signup password field.
 * Visually tracks each mandatory rule (length, uppercase, lowercase, and number or symbol).
 */
export function PasswordRequirementsList({
  id,
  requirements,
  hasTyped,
}: PasswordRequirementsListProps) {
  return (
    <ul id={id} aria-live="polite" className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
      {requirements.map((req) => {
        const textTone = req.met
          ? 'text-tertiary'
          : hasTyped
            ? 'text-[#ffb4ab]'
            : 'text-text-secondary';

        return (
          <li key={req.id} className={`flex items-center gap-1.5 text-[11px] ${textTone}`}>
            {req.met ? (
              <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
            <span>{req.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
