import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/common/hooks/useAuth';
import { validateSignupPassword } from '@/pages/Auth/utils/passwordValidation';

export type AuthTabMode = 'signin' | 'signup' | 'confirm_otp';

/**
 * Page-scoped hook managing operator sign-in, registration, and Cognito OTP confirmation.
 * Maintains isolated form states for sign-in and sign-up, and resets all sign-up fields
 * upon successful registration/OTP verification.
 */
export function useAuthForm() {
  const navigate = useNavigate();
  const { login, register, confirmRegistration, resendOtp } = useAuth();

  const [mode, setMode] = useState<AuthTabMode>('signin');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [signupAcceptedTerms, setSignupAcceptedTerms] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearSignupState = () => {
    setSignupName('');
    setSignupEmail('');
    setSignupPassword('');
    setSignupConfirmPassword('');
    setSignupAcceptedTerms(false);
    setOtpCode('');
  };

  const switchMode = (nextMode: AuthTabMode) => {
    setErrorMessage(null);
    setMode(nextMode);
  };

  const submitLogin = async () => {
    setErrorMessage(null);
    if (!loginEmail.trim() || !loginPassword) {
      setErrorMessage('Email and password are required.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await login(loginEmail.trim(), loginPassword);
      if (res.requiresConfirmation) {
        toast.info('Account verification required. Enter your OTP code.');
        setOtpEmail(loginEmail.trim());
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
    if (!signupName.trim() || !signupEmail.trim()) {
      setErrorMessage('Full name and work email are required.');
      return;
    }
    const passwordCheck = validateSignupPassword(signupPassword);
    if (!passwordCheck.isValid) {
      setErrorMessage(
        passwordCheck.errorMessage ??
          'Password must be at least 8 characters with uppercase, lowercase, and a number or symbol.',
      );
      return;
    }
    if (signupPassword !== signupConfirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (!signupAcceptedTerms) {
      setErrorMessage('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await register({
        name: signupName.trim(),
        email: signupEmail.trim(),
        password: signupPassword,
      });
      if (res.isComplete) {
        toast.success('Account created. You can now sign in.');
        setLoginEmail(signupEmail.trim());
        clearSignupState();
        setMode('signin');
      } else {
        toast.info('Verification code sent to your email.');
        setOtpEmail(signupEmail.trim());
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
    if (!otpEmail.trim() || !otpCode.trim()) {
      setErrorMessage('Email and 6-digit verification code are required.');
      return;
    }
    setIsSubmitting(true);
    try {
      await confirmRegistration(otpEmail.trim(), otpCode.trim());
      toast.success('Account verified. Please sign in.');
      setLoginEmail(otpEmail.trim());
      clearSignupState();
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
    if (!otpEmail.trim()) {
      setErrorMessage('Enter your email address first to resend the code.');
      return;
    }
    try {
      await resendOtp(otpEmail.trim());
      toast.success('A new verification code has been dispatched.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to resend code.';
      toast.error(msg);
    }
  };

  return {
    mode,
    switchMode,
    loginEmail,
    setLoginEmail,
    loginPassword,
    setLoginPassword,
    signupName,
    setSignupName,
    signupEmail,
    setSignupEmail,
    signupPassword,
    setSignupPassword,
    signupConfirmPassword,
    setSignupConfirmPassword,
    signupAcceptedTerms,
    setSignupAcceptedTerms,
    otpEmail,
    setOtpEmail,
    otpCode,
    setOtpCode,
    errorMessage,
    setErrorMessage,
    isSubmitting,
    submitLogin,
    submitSignup,
    submitOtp,
    handleResendOtp,
    clearSignupState,
  };
}
