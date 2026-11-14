import { Radar } from 'lucide-react';
import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { hasCognitoEnv } from '@/common/utils/amplifyConfig';
import { LoginForm } from '@/pages/Auth/components/LoginForm';
import { OtpConfirmForm } from '@/pages/Auth/components/OtpConfirmForm';
import { SignupForm } from '@/pages/Auth/components/SignupForm';
import { useAuthForm } from '@/pages/Auth/hooks/useAuthForm';
import { useAuthStore } from '@/store/useAuthStore';

/**
 * Public operator authentication page (`operator_authentication` & `operator_sign_up`).
 * Hosts segmented Sign In / Create Account tabs and inline Cognito OTP confirmation.
 */
export function AuthPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const form = useAuthForm();
  const cognitoReady = hasCognitoEnv();

  useEffect(() => {
    document.title = 'Operator Authentication | GEODEX';
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-surface px-4 py-8 text-on-surface">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.14)_0%,transparent_65%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:28px_28px]"
      />

      <div className="relative z-10 flex w-full max-w-md flex-col gap-5 rounded-xl border border-surface-stroke bg-surface-card/95 p-6 shadow-2xl backdrop-blur-md sm:p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-stroke bg-surface-container-high text-primary">
              <Radar className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wider text-text-primary uppercase">
                GEODEX
              </p>
              <p className="text-[11px] text-text-secondary">
                Geofence Intelligence
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-stroke bg-surface-container-low px-2.5 py-1 text-[11px] font-medium text-on-surface-variant">
            <span className="h-1.5 w-1.5 rounded-full bg-tertiary" />
            Secured Portal
          </span>
        </div>

        {!cognitoReady && (
          <div
            role="alert"
            className="rounded-sm border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200"
          >
            Missing Cognito configuration in <code>.env</code>. Set{' '}
            <code>VITE_AWS_COGNITO_USER_POOL_ID</code> and{' '}
            <code>VITE_AWS_COGNITO_CLIENT_ID</code>.
          </div>
        )}

        {form.mode !== 'confirm_otp' && (
          <div className="grid grid-cols-2 gap-1 rounded-sm border border-surface-stroke bg-surface-container-lowest p-1">
            <button
              type="button"
              onClick={() => form.switchMode('signin')}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${form.mode === 'signin'
                ? 'bg-secondary-container text-on-secondary-container shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
                }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => form.switchMode('signup')}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${form.mode === 'signup'
                ? 'bg-secondary-container text-on-secondary-container shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
                }`}
            >
              Create Account
            </button>
          </div>
        )}

        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text-primary">
            {form.mode === 'signin' && 'Operator Console Login'}
            {form.mode === 'signup' && 'Create Operator Account'}
            {form.mode === 'confirm_otp' && 'Verify Operator Email'}
          </h1>
          <p className="mt-0.5 text-xs text-text-secondary">
            {form.mode === 'signin' && 'Authenticate with AWS Cognito IAM credentials.'}
            {form.mode === 'signup' &&
              'Register for fleet tracking and perimeter intelligence access.'}
            {form.mode === 'confirm_otp' &&
              'Enter the verification code sent to your email address.'}
          </p>
        </div>

        {form.errorMessage && (
          <div
            role="alert"
            className="rounded-sm border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-[#ffb4ab]"
          >
            {form.errorMessage}
          </div>
        )}

        {form.mode === 'signin' && (
          <LoginForm
            email={form.loginEmail}
            password={form.loginPassword}
            isSubmitting={form.isSubmitting}
            onEmailChange={form.setLoginEmail}
            onPasswordChange={form.setLoginPassword}
            onSubmit={() => void form.submitLogin()}
          />
        )}

        {form.mode === 'signup' && (
          <SignupForm
            name={form.signupName}
            email={form.signupEmail}
            password={form.signupPassword}
            confirmPassword={form.signupConfirmPassword}
            acceptedTerms={form.signupAcceptedTerms}
            isSubmitting={form.isSubmitting}
            onNameChange={form.setSignupName}
            onEmailChange={form.setSignupEmail}
            onPasswordChange={form.setSignupPassword}
            onConfirmPasswordChange={form.setSignupConfirmPassword}
            onTermsChange={form.setSignupAcceptedTerms}
            onSubmit={() => void form.submitSignup()}
            onSwitchToLogin={() => form.switchMode('signin')}
          />
        )}

        {form.mode === 'confirm_otp' && (
          <OtpConfirmForm
            email={form.otpEmail}
            otpCode={form.otpCode}
            isSubmitting={form.isSubmitting}
            onEmailChange={form.setOtpEmail}
            onOtpChange={form.setOtpCode}
            onSubmit={() => void form.submitOtp()}
            onResend={() => void form.handleResendOtp()}
            onBack={() => form.switchMode('signup')}
          />
        )}
      </div>
    </main>
  );
}
