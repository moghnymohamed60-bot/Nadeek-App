import { Platform } from 'react-native';

export const colors = {
  navy: '#10182D',
  blue: '#176BFF',
  ink: '#1257D6',
  lime: '#B7F34A',
  bg: '#F4F7F8',
  steel: '#56647A',
  muted: '#5C6A7E',
  tint: '#E7F0FF',
  greyTint: '#E3E7EE',
  limeTint: '#EAF9CC',
  limeDark: '#3F5F00',
  red: '#B42318',
  redTint: '#FDECEA',
  green: '#1E7B3A',
  greenTint: '#E6F5EA',
  amber: '#6B4500',
  amberIcon: '#8A5A00',
  amberTint: '#FFF4DB',
  amberBorder: '#EDC773',
  border: '#DDE4EA',
  line: 'rgba(16, 24, 45, 0.07)',
  field: '#F6F8FB',
  bar: '#C9D4E3',
  overlay: 'rgba(15, 23, 46, 0.45)',
  white: '#FFFFFF',
  onDark: '#F4F7FB',
  onDarkMuted: 'rgba(244, 247, 251, 0.75)',
  glass: 'rgba(255, 255, 255, 0.1)',
  clear: 'transparent',
} as const;

export type Color = keyof typeof colors;

export const fonts = {
  R: 'Cairo_400Regular',
  M: 'Cairo_500Medium',
  S: 'Cairo_600SemiBold',
  B: 'Cairo_700Bold',
} as const;

export const softShadow = Platform.select({
  web: { boxShadow: '0 3px 10px rgba(16, 24, 45, 0.05)' },
  default: {
    shadowColor: '#10182D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
}) as object;
