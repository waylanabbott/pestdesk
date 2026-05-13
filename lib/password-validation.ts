const MIN_LENGTH = 10;

export function validatePassword(password: string): { valid: boolean; error?: string } {
  if (password.length < MIN_LENGTH) {
    return { valid: false, error: `Password must be at least ${MIN_LENGTH} characters.` };
  }

  if (!/[a-z]/.test(password)) {
    return { valid: false, error: "Password must include a lowercase letter." };
  }

  if (!/[A-Z]/.test(password)) {
    return { valid: false, error: "Password must include an uppercase letter." };
  }

  if (!/[0-9]/.test(password)) {
    return { valid: false, error: "Password must include a number." };
  }

  return { valid: true };
}

export const PASSWORD_RULES = `At least ${MIN_LENGTH} characters with uppercase, lowercase, and a number`;
