import { ArrowRight, CheckCircle2, Eye, EyeOff, Info } from 'lucide-react';
import { useId, useState } from 'react';

interface SignupFormProps {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
  isSubmitting: boolean;
  onNameChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onConfirmPasswordChange: (v: string) => void;
  onTermsChange: (v: boolean) => void;
  onSubmit: () => void;
  onSwitchToLogin: () => void;
}

/**
 * Operator account registration form matching Stitch `operator_sign_up` screen.
 * Includes live password match indicator and Cognito password complexity hints.
 */
export function SignupForm({
  name,
  email,
  password,
  confirmPassword,
  acceptedTerms,
  isSubmitting,
  onNameChange,
  onEmailChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onTermsChange,
  onSubmit,
  onSwitchToLogin,
}: SignupFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const nameId = useId();
  const emailId = useId();
  const pwdId = useId();
  const pwdHintId = useId();
  const confirmId = useId();
  const termsId = useId();
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-3.5"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="text-xs font-medium text-on-surface-variant">
          Full Name
        </label>
        <input
          id={nameId}
          name="name"
          type="text"
          required
          autoComplete="name"
          placeholder="e.g. Alex Morgan"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className="h-9 w-full rounded-sm border border-surface-stroke bg-surface-container-lowest px-3 text-xs text-text-primary placeholder:text-text-muted focus:border-primary-accent focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={emailId} className="text-xs font-medium text-on-surface-variant">
          Work Email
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
        <label htmlFor={pwdId} className="text-xs font-medium text-on-surface-variant">
          Password
        </label>
        <span id={pwdHintId} className="flex items-center gap-1 text-[11px] text-text-secondary">
          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>At least 8 characters with uppercase, lowercase, and a number or symbol</span>
        </span>
        <div className="relative flex items-center">
          <input
            id={pwdId}
            name="password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            aria-describedby={pwdHintId}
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
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={confirmId} className="text-xs font-medium text-on-surface-variant">
          Confirm Password
        </label>
        <div className="relative flex items-center">
          <input
            id={confirmId}
            name="confirmPassword"
            type="password"
            required
            autoComplete="new-password"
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

      <div className="flex items-start gap-2 pt-1">
        <input
          id={termsId}
          type="checkbox"
          required
          checked={acceptedTerms}
          onChange={(e) => onTermsChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded-sm accent-primary-accent"
        />
        <label htmlFor={termsId} className="text-xs text-on-surface-variant">
          I agree to the operator security policy and terms of service.
        </label>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-1 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-sm bg-primary-accent text-xs font-semibold text-white transition-colors hover:bg-indigo-600 disabled:opacity-60"
      >
        <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>

      <p className="text-center text-xs text-text-secondary">
        Already have an account?{' '}
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="font-medium text-primary hover:underline"
        >
          Sign in
        </button>
      </p>
    </form>
  );
}
