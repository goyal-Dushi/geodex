import { CheckCircle2, Eye, EyeOff, Info } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { PasswordRequirementsList } from '@/pages/Auth/components/PasswordRequirementsList';
import { validateSignupPassword } from '@/pages/Auth/utils/passwordValidation';

interface SignupPasswordFieldsProps {
  password: string;
  confirmPassword: string;
  onPasswordChange: (v: string) => void;
  onConfirmPasswordChange: (v: string) => void;
}

/**
 * Signup password & confirmation field pair enforcing Cognito complexity rules
 * (at least 8 characters, uppercase, lowercase, and a number or symbol) plus
 * native constraint validity and a live requirement checklist.
 */
export function SignupPasswordFields({
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmPasswordChange,
}: SignupPasswordFieldsProps) {
  const [showPassword, setShowPassword] = useState(false);
  const pwdInputRef = useRef<HTMLInputElement>(null);
  const confirmInputRef = useRef<HTMLInputElement>(null);
  const pwdId = useId();
  const pwdHintId = useId();
  const pwdRulesId = useId();
  const confirmId = useId();

  const passwordCheck = validateSignupPassword(password);
  const hasTypedPassword = password.length > 0;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const confirmMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  useEffect(() => {
    const input = pwdInputRef.current;
    if (!input) return;
    if (hasTypedPassword && !passwordCheck.isValid) {
      input.setCustomValidity(
        passwordCheck.errorMessage ??
          'Password must be at least 8 characters with uppercase, lowercase, and a number or symbol.',
      );
    } else {
      input.setCustomValidity('');
    }
  }, [hasTypedPassword, passwordCheck.isValid, passwordCheck.errorMessage]);

  useEffect(() => {
    const input = confirmInputRef.current;
    if (!input) return;
    input.setCustomValidity(confirmMismatch ? 'Passwords do not match.' : '');
  }, [confirmMismatch]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={pwdId} className="text-xs font-medium text-on-surface-variant">
          Password
        </label>
        <span id={pwdHintId} className="flex items-center gap-1 text-[11px] text-text-secondary">
          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>At least 8 characters with uppercase, lowercase, and a number or symbol</span>
        </span>
        <div className="relative flex items-center">
          <input
            ref={pwdInputRef}
            id={pwdId}
            name="password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby={`${pwdHintId} ${pwdRulesId}`}
            aria-invalid={hasTypedPassword && !passwordCheck.isValid}
            placeholder="Create strong password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            className="h-9 w-full rounded-sm border border-surface-stroke bg-surface-container-lowest px-3 pr-10 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-primary-accent focus:outline-none"
          />
          <button
            type="button"
            aria-pressed={showPassword}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2 rounded-sm p-1 text-outline hover:text-text-primary"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <PasswordRequirementsList
          id={pwdRulesId}
          requirements={passwordCheck.requirements}
          hasTyped={hasTypedPassword}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={confirmId} className="text-xs font-medium text-on-surface-variant">
          Confirm Password
        </label>
        <div className="relative flex items-center">
          <input
            ref={confirmInputRef}
            id={confirmId}
            name="confirmPassword"
            type="password"
            required
            autoComplete="new-password"
            aria-invalid={confirmMismatch}
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => onConfirmPasswordChange(e.target.value)}
            className="h-9 w-full rounded-sm border border-surface-stroke bg-surface-container-lowest px-3 pr-9 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-primary-accent focus:outline-none"
          />
          {passwordsMatch && (
            <CheckCircle2
              aria-label="Passwords match"
              className="absolute right-2.5 h-4 w-4 text-tertiary"
            />
          )}
        </div>
      </div>
    </>
  );
}
