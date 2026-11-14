/** Individual criteria evaluated for operator signup passwords. */
export interface PasswordRequirementItem {
  id: 'minLength' | 'uppercase' | 'lowercase' | 'numberOrSymbol';
  label: string;
  met: boolean;
}

/** Structured password validation summary for signup forms and hooks. */
export interface PasswordValidationResult {
  isValid: boolean;
  requirements: PasswordRequirementItem[];
  errorMessage: string | null;
}

/**
 * Evaluates a candidate password against all required operator complexity rules:
 * at least 8 characters, an uppercase letter, a lowercase letter, and a number or symbol.
 *
 * @example
 * const result = validateSignupPassword('Fleet#2026');
 * // result.isValid === true
 */
export function validateSignupPassword(password: string): PasswordValidationResult {
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumberOrSymbol = /[0-9]/.test(password) || /[^A-Za-z0-9\s]/.test(password);

  const requirements: PasswordRequirementItem[] = [
    { id: 'minLength', label: 'At least 8 characters', met: hasMinLength },
    { id: 'uppercase', label: 'One uppercase letter (A–Z)', met: hasUppercase },
    { id: 'lowercase', label: 'One lowercase letter (a–z)', met: hasLowercase },
    { id: 'numberOrSymbol', label: 'One number (0–9) or symbol', met: hasNumberOrSymbol },
  ];

  const missing = requirements.filter((req) => !req.met).map((req) => req.label.toLowerCase());
  const isValid = missing.length === 0;

  return {
    isValid,
    requirements,
    errorMessage: isValid ? null : `Password requirements missing: ${missing.join(', ')}.`,
  };
}
