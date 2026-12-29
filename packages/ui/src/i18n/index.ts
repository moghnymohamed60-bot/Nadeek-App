import { I18nManager } from 'react-native';
import { en } from './en';

export type Locale = 'en' | 'ar';

const dictionaries = {
  en,
  ar: en, // Arabic translations will drop in here; layout already uses logical start/end
} as const;

let currentLocale: Locale = 'en';

export function setLocale(locale: Locale) {
  currentLocale = locale;
}

export function getLocale(): Locale {
  return currentLocale;
}

export function isRTL(): boolean {
  return currentLocale === 'ar' || I18nManager.isRTL;
}

export function t() {
  return dictionaries[currentLocale];
}

export { en };
