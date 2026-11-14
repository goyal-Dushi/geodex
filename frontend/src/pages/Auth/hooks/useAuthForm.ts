import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/common/hooks/useAuth';

export type AuthTabMode = 'signin' | 'signup' | 'confirm_otp';

/**
 * Page-scoped hook managing operator sign-in, registration, and Cognito OTP confirmation.
 * Coordinates form validation, loading state, and inline transition to `confirm_otp`
 * whenever Cognito returns `CONFIRM_SIGN_UP`.
 *
 * @example
 * const authForm = useAuthForm();
 * // Call authForm.submitLogin() or authForm.submitSignup() from form components.
 */
export function useAuthForm() {
  const navigate = useNavigate();
  const { login, register, confirmRegistration, resendOtp } = useAuth();

  const [mode, setMode] = useState<AuthTabMode>('signin');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const switchMode = (nextMode: AuthTabMode) => {
    setErrorMessage(null);
    setMode(nextMode);
  };

  const submitLogin = async () => {
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage('Email and password are required.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await login(email.trim(), password);
      if (res.requiresConfirmation) {
        toast.info('Account verification required. Enter your OTP code.');
        setMode('confirm_otp');
        return;
      }
      toast.success('Authenticated successfully.');
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitSignup = async () => {
    setErrorMessage(null);
    if (!name.trim() || !email.trim()) {
      setErrorMessage('Full name and work email are required.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMessage('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (res.isComplete) {
        toast.success('Account created. You can now sign in.');
        setMode('signin');
      } else {
        toast.info('Verification code sent to your email.');
        setMode('confirm_otp');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitOtp = async () => {
    setErrorMessage(null);
    if (!email.trim() || !otpCode.trim()) {
      setErrorMessage('Email and 6-digit verification code are required.');
      return;
    }
    setIsSubmitting(true);
    try {
      await confirmRegistration(email.trim(), otpCode.trim());
      toast.success('Account verified. Please sign in.');
      setOtpCode('');
      setMode('signin');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid verification code.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email.trim()) {
      setErrorMessage('Enter your email address first to resend the code.');
      return;
    }
    try {
      await resendOtp(email.trim());
      toast.success('A new verification code has been dispatched.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to resend code.';
      toast.error(msg);
    }
  };

  return {
    mode,
    switchMode,
    email,
    setEmail,
    name,
    setName,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    otpCode,
    setOtpCode,
    acceptedTerms,
    setAcceptedTerms,
    errorMessage,
    setErrorMessage,
    isSubmitting,
    submitLogin,
    submitSignup,
    submitOtp,
    handleResendOtp,
  };
}
