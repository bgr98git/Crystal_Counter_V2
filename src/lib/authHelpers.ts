import type { UiLocale } from '../types/models';

export const INTERNAL_AUTH_DOMAIN = 'crystalcounter.app';

const USERNAME_PATTERN = /^[a-z0-9._]{4,20}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_PATTERN.test(normalizeUsername(raw));
}

export function usernameToInternalEmail(raw: string): string {
  return `${normalizeUsername(raw)}@${INTERNAL_AUTH_DOMAIN}`;
}

export function isInternalUsernameEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith(`@${INTERNAL_AUTH_DOMAIN}`);
}

export function getDisplayIdentity(email?: string | null, fallbackName?: string | null): string {
  if (!email) return fallbackName || '';
  if (isInternalUsernameEmail(email)) {
    return email.slice(0, email.indexOf('@'));
  }
  return email;
}

export interface AuthScreenCopy {
  tabLogin: string;
  tabRegister: string;
  storeNameLabel: string;
  storeNamePlaceholder: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  usernameHint: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  confirmPasswordLabel: string;
  confirmPasswordPlaceholder: string;
  loginButton: string;
  loggingIn: string;
  createAccountButton: string;
  creatingAccount: string;
  orDivider: string;
  showPassword: string;
  hidePassword: string;
  registerNote: string;
  signingInGoogle: string;
  errors: {
    storeNameRequired: string;
    invalidUsername: string;
    weakPassword: string;
    passwordMismatch: string;
    wrongCredentials: string;
    usernameTaken: string;
    networkError: string;
    genericError: string;
  };
}

export const AUTH_COPY: Record<UiLocale, AuthScreenCopy> = {
  en: {
    tabLogin: 'Login',
    tabRegister: 'Register',
    storeNameLabel: 'Store Name',
    storeNamePlaceholder: 'e.g. Patel Kirana Store',
    usernameLabel: 'Username',
    usernamePlaceholder: 'e.g. patel.kirana',
    usernameHint: '4–20 characters: letters, numbers, dot (.) and underscore (_) only.',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter password',
    confirmPasswordLabel: 'Confirm Password',
    confirmPasswordPlaceholder: 'Re-enter password',
    loginButton: 'Login',
    loggingIn: 'Logging in...',
    createAccountButton: 'Create Account',
    creatingAccount: 'Creating account...',
    orDivider: 'or',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    registerNote:
      'Remember your username and password. Password reset by email is not available for username accounts.',
    signingInGoogle: 'Signing in...',
    errors: {
      storeNameRequired: 'Please enter your store name.',
      invalidUsername:
        'Invalid username format. Use 4 to 20 characters with letters, numbers, dot (.) or underscore (_) only, and no spaces.',
      weakPassword: 'Password is too weak. Use at least 6 characters.',
      passwordMismatch: 'Passwords do not match.',
      wrongCredentials: 'Wrong username or password.',
      usernameTaken: 'This username is already taken. Please choose another.',
      networkError: 'Network error. Please check your internet connection and try again.',
      genericError: 'Could not sign in right now. Please try again.',
    },
  },
  hi: {
    tabLogin: 'लॉग इन',
    tabRegister: 'रजिस्टर',
    storeNameLabel: 'दुकान का नाम',
    storeNamePlaceholder: 'जैसे पटेल किराना स्टोर',
    usernameLabel: 'यूज़रनेम',
    usernamePlaceholder: 'जैसे patel.kirana',
    usernameHint: '4–20 अक्षर: केवल अंग्रेज़ी अक्षर, अंक, डॉट (.) और अंडरस्कोर (_).',
    passwordLabel: 'पासवर्ड',
    passwordPlaceholder: 'पासवर्ड दर्ज करें',
    confirmPasswordLabel: 'पासवर्ड की पुष्टि करें',
    confirmPasswordPlaceholder: 'पासवर्ड दोबारा लिखें',
    loginButton: 'लॉग इन',
    loggingIn: 'लॉग इन हो रहा है...',
    createAccountButton: 'खाता बनाएं',
    creatingAccount: 'खाता बन रहा है...',
    orDivider: 'या',
    showPassword: 'पासवर्ड दिखाएं',
    hidePassword: 'पासवर्ड छिपाएं',
    registerNote:
      'अपना यूज़रनेम और पासवर्ड याद रखें। यूज़रनेम खातों के लिए ईमेल से पासवर्ड रीसेट उपलब्ध नहीं है।',
    signingInGoogle: 'साइन इन हो रहा है...',
    errors: {
      storeNameRequired: 'कृपया अपनी दुकान का नाम लिखें।',
      invalidUsername:
        'गलत यूज़रनेम फॉर्मेट। बिना स्पेस के 4 से 20 अक्षर, अंक, डॉट (.) या अंडरस्कोर (_) का उपयोग करें।',
      weakPassword: 'पासवर्ड कमज़ोर है। कम से कम 6 अक्षर का पासवर्ड रखें।',
      passwordMismatch: 'दोनों पासवर्ड मेल नहीं खाते।',
      wrongCredentials: 'गलत यूज़रनेम या पासवर्ड।',
      usernameTaken: 'यह यूज़रनेम पहले से लिया जा चुका है। कृपया दूसरा चुनें।',
      networkError: 'नेटवर्क त्रुटि। कृपया अपना इंटरनेट जांचें और फिर से कोशिश करें।',
      genericError: 'अभी साइन इन नहीं हो सका। कृपया फिर से कोशिश करें।',
    },
  },
  gu: {
    tabLogin: 'લોગ ઇન',
    tabRegister: 'રજીસ્ટર',
    storeNameLabel: 'દુકાનનું નામ',
    storeNamePlaceholder: 'દા.ત. પટેલ કિરાણા સ્ટોર',
    usernameLabel: 'યુઝરનેમ',
    usernamePlaceholder: 'દા.ત. patel.kirana',
    usernameHint: '4–20 અક્ષરો: ફક્ત અંગ્રેજી અક્ષરો, અંકો, ડોટ (.) અને અંડરસ્કોર (_).',
    passwordLabel: 'પાસવર્ડ',
    passwordPlaceholder: 'પાસવર્ડ દાખલ કરો',
    confirmPasswordLabel: 'પાસવર્ડ ફરી દાખલ કરો',
    confirmPasswordPlaceholder: 'પાસવર્ડની ખાતરી કરો',
    loginButton: 'લોગ ઇન',
    loggingIn: 'લોગ ઇન થઈ રહ્યું છે...',
    createAccountButton: 'એકાઉન્ટ બનાવો',
    creatingAccount: 'એકાઉન્ટ બની રહ્યું છે...',
    orDivider: 'અથવા',
    showPassword: 'પાસવર્ડ બતાવો',
    hidePassword: 'પાસવર્ડ છુપાવો',
    registerNote:
      'તમારું યુઝરનેમ અને પાસવર્ડ યાદ રાખો. યુઝરનેમ એકાઉન્ટ માટે ઈમેઈલથી પાસવર્ડ રીસેટ ઉપલબ્ધ નથી.',
    signingInGoogle: 'સાઇન ઇન થઈ રહ્યું છે...',
    errors: {
      storeNameRequired: 'કૃપા કરીને તમારી દુકાનનું નામ દાખલ કરો.',
      invalidUsername:
        'ખોટું યુઝરનેમ ફોર્મેટ. સ્પેસ વગર 4 થી 20 અક્ષરો, અંકો, ડોટ (.) અથવા અંડરસ્કોર (_) વાપરો.',
      weakPassword: 'પાસવર્ડ નબળો છે. ઓછામાં ઓછા 6 અક્ષરોનો પાસવર્ડ રાખો.',
      passwordMismatch: 'બંને પાસવર્ડ મેળ ખાતા નથી.',
      wrongCredentials: 'ખોટું યુઝરનેમ અથવા પાસવર્ડ.',
      usernameTaken: 'આ યુઝરનેમ પહેલેથી લેવાયેલું છે. કૃપા કરીને બીજું પસંદ કરો.',
      networkError: 'નેટવર્ક ખામી. કૃપા કરીને તમારું ઇન્ટરનેટ તપાસીને ફરી પ્રયાસ કરો.',
      genericError: 'અત્યારે સાઇન ઇન થઈ શક્યું નહીં. કૃપા કરીને ફરી પ્રયાસ કરો.',
    },
  },
};

export function mapAuthErrorMessage(err: unknown, locale: UiLocale): string {
  const e = AUTH_COPY[locale].errors;
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const message = err instanceof Error ? err.message : String(err ?? '');

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    message.includes('invalid-credential') ||
    message.includes('wrong-password') ||
    message.includes('user-not-found')
  ) {
    return e.wrongCredentials;
  }
  if (code === 'auth/email-already-in-use' || message.includes('email-already-in-use')) {
    return e.usernameTaken;
  }
  if (code === 'auth/weak-password' || message.includes('weak-password')) {
    return e.weakPassword;
  }
  if (
    code === 'auth/network-request-failed' ||
    message.includes('network-request-failed')
  ) {
    return e.networkError;
  }
  if (code === 'auth/invalid-email' || message.includes('invalid-email')) {
    return e.invalidUsername;
  }

  return e.genericError;
}
