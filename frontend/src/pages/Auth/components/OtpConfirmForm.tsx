import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useId } from 'react';

interface OtpConfirmFormProps {
  email: string;
  otpCode: string;
  isSubmitting: boolean;
  onEmailChange: (value: string) => void;
  onOtpChange: (value: string) => void;
  onSubmit: () => void;
  onResend: () => void;
  onBack: () => void;
}

/**
 * Inline Cognito `CONFIRM_SIGN_UP` verification form using accessible
 * `inputMode="numeric"` and `autoComplete="one-time-code"` attributes.
 */
export function OtpConfirmForm({
  email,
  otpCode,
  isSubmitting,
  onEmailChange,
  onOtpChange,
  onSubmit,
  onResend,
  onBack,
}: OtpConfirmFormProps) {
  const emailId = useId();
  const otpId = useId();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-3.5"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={emailId} className="text-xs font-medium text-on-surface-variant">
          Registered Email
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          className="h-9 w-full rounded-sm border border-surface-stroke bg-surface-container-lowest px-3 font-mono text-xs text-text-primary focus:border-primary-accent focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={otpId} className="text-xs font-medium text-on-surface-variant">
          Verification Code (OTP)
        </label>
        <input
          id={otpId}
          name="otp"
          type="text"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="6-digit code"
          value={otpCode}
          onChange={(e) => onOtpChange(e.target.value)}
          className="h-9 w-full rounded-sm border border-surface-stroke bg-surface-container-lowest px-3 font-mono text-sm tracking-widest text-text-primary placeholder:tracking-normal placeholder:text-text-muted focus:border-primary-accent focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-sm bg-primary-accent text-xs font-semibold text-white transition-colors hover:bg-indigo-600 disabled:opacity-60"
      >
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        <span>{isSubmitting ? 'Verifying...' : 'Verify Account'}</span>
      </button>

      <div className="flex items-center justify-between pt-1 text-xs">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Sign Up</span>
        </button>
        <button
          type="button"
          onClick={onResend}
          className="font-medium text-primary hover:underline"
        >
          Resend code
        </button>
      </div>
    </form>
  );
}
