import * as Linking from 'expo-linking';

export const MIN_PASSWORD_LENGTH = 6;

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function authCallbackUrl(flow: 'confirmation' | 'recovery') {
  return Linking.createURL('/auth-callback', { queryParams: { flow } });
}

export function authMessage(error: Error) {
  const code = 'code' in error ? error.code : undefined;
  switch (code) {
    case 'invalid_credentials': return 'Invalid email or password. Check your details and try again.';
    case 'email_not_confirmed': return 'Confirm your email before signing in.';
    case 'user_already_exists':
    case 'email_exists': return 'An account already uses this email. Sign in or reset your password.';
    case 'weak_password': return error.message;
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Too many attempts. Wait a moment and try again.';
    default: return error.message || 'Something went wrong. Please try again.';
  }
}
