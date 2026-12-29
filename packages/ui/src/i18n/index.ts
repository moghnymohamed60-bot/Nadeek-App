import { I18nManager } from 'react-native';
import en from './en.json';

// Every text on screen goes through tr(). The English text is the key, and en.json lists them all.
// Arabic is added as ar.json with the same keys. Run `pnpm i18n` after changing a text.
type Dictionary = Record<string, string>;
const dictionaries: Record<string, Dictionary> = { en: en as Dictionary };
let locale = 'en';

export function setLocale(next: string) {
  if (dictionaries[next]) locale = next;
}

export const getLocale = () => locale;
export const isRTL = () => I18nManager.isRTL;

export function tr(text: string, values?: Record<string, string | number>): string {
  const found = dictionaries[locale]?.[text] ?? text;
  return values ? found.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? '')) : found;
}
