import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';

interface LoginFormProps {
  email: string;
  password: string;
  isSubmitting: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  onOpenOtp: () => void;
}

/**
 * Operator sign-in form matching Stitch `operator_authentication` screen.
 * Implements accessible `<label htmlFor>` associations, `autocomplete` hints,
 * and an explicit password visibility toggle button (`aria-pressed`).
 */
export function LoginForm({
  email,
  password,
  isSubmitting,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onOpenOtp,
}: LoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const emailId = useId();
  const passwordId = useId();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-3.5"
    >
      <div className="flex flex-col gap-1">
        <label
          htmlFor={emailId}
          className="text-[11px] font-semibold tracking-wider text-outline uppercase"
        >
          Email <span aria-hidden="true" className="text-error">*</span>
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="operator@company.io"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          className="h-9 w-full rounded-sm border border-surface-stroke bg-surface-container-lowest px-3 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-primary-accent focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor={passwordId}
          className="text-[11px] font-semibold tracking-wider text-outline uppercase"
        >
          Password <span aria-hidden="true" className="text-error">*</span>
        </label>
        <div className="relative flex items-center">
          <input
            id={passwordId}
            name="password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            placeholder="Enter your password"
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
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-sm bg-primary-accent text-xs font-semibold text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span>{isSubmitting ? 'SIGNING IN...' : 'LOGIN'}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="mt-2 border-t border-surface-stroke pt-3">
        <button
          type="button"
          onClick={onOpenOtp}
          className="font-mono text-[11px] text-secondary transition-colors hover:text-text-primary"
        >
          Enter OTP verification code
        </button>
      </div>
    </form>
  );
}
