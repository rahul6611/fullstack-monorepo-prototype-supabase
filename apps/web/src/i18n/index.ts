import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import gu from '../locales/gu.json';

const LANGUAGE_KEY = 'music-app-language';

export const defaultLanguage = 'en';
export const supportedLanguages = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'gu', label: 'ગુજરાતી' },
] as const;
export type SupportedLanguageCode = (typeof supportedLanguages)[number]['code'];

function getStoredLanguage(): string {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY);
    if (stored === 'en' || stored === 'hi' || stored === 'gu') return stored;
  } catch {
    // ignore
  }
  return defaultLanguage;
}

export function setStoredLanguage(code: SupportedLanguageCode): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, code);
  } catch {
    // ignore
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    gu: { translation: gu },
  },
  lng: getStoredLanguage(),
  fallbackLng: defaultLanguage,
  supportedLngs: ['en', 'hi', 'gu'],
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  setStoredLanguage(lng as SupportedLanguageCode);
});

export default i18n;
