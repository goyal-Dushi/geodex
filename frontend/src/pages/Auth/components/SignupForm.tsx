import { SignupPasswordFields } from '@/pages/Auth/components/SignupPasswordFields';
import type { useAuthForm } from '@/pages/Auth/hooks/useAuthForm';
import { ArrowRight } from 'lucide-react';
import { useId } from 'react';

export type SignupFormProps = Pick<
  ReturnType<typeof useAuthForm>,
  | 'signupName'
  | 'signupEmail'
  | 'signupPassword'
  | 'signupConfirmPassword'
  | 'signupAcceptedTerms'
  | 'isSubmitting'
  | 'setSignupName'
  | 'setSignupEmail'
  | 'setSignupPassword'
  | 'setSignupConfirmPassword'
  | 'setSignupAcceptedTerms'
  | 'submitSignup'
  | 'switchMode'
>;

/**
 * Operator account registration form matching Stitch `operator_sign_up` screen.
 * Enforces full password complexity validation via `SignupPasswordFields`.
 */
export function SignupForm({
  signupName,
  signupEmail,
  signupPassword,
  signupConfirmPassword,
  signupAcceptedTerms,
  isSubmitting,
  setSignupName,
  setSignupEmail,
  setSignupPassword,
  setSignupConfirmPassword,
  setSignupAcceptedTerms,
  submitSignup,
  switchMode,
}: SignupFormProps) {
  const nameId = useId();
  const emailId = useId();
  const termsId = useId();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitSignup();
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
          value={signupName}
          onChange={(e) => setSignupName(e.target.value)}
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
          value={signupEmail}
          onChange={(e) => setSignupEmail(e.target.value)}
          className="h-9 w-full rounded-sm border border-surface-stroke bg-surface-container-lowest px-3 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-primary-accent focus:outline-none"
        />
      </div>

      <SignupPasswordFields
        password={signupPassword}
        confirmPassword={signupConfirmPassword}
        onPasswordChange={setSignupPassword}
        onConfirmPasswordChange={setSignupConfirmPassword}
      />

      <div className="flex items-start gap-2 pt-1">
        <input
          id={termsId}
          type="checkbox"
          required
          checked={signupAcceptedTerms}
          onChange={(e) => setSignupAcceptedTerms(e.target.checked)}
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
          onClick={() => switchMode('signin')}
          className="font-medium text-primary hover:underline"
        >
          Sign in
        </button>
      </p>
    </form>
  );
}
