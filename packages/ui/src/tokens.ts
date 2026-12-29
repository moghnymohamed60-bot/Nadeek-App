export const colors = {
  navy: '#10182D',
  blue: '#176BFF',
  ink: '#1257D6',
  lime: '#B7F34A',
  bg: '#F4F7F8',
  steel: '#56647A',
  muted: '#66758A',
  tint: '#E7F0FF',
  limeTint: '#EAF9CC',
  limeDark: '#3F5F00',
  red: '#B42318',
  redBright: '#BF2621',
  redTint: '#FDECEA',
  border: '#DDE4EA',
  cardBorder: 'rgba(16, 24, 45, 0.08)',
  inputBg: '#F6F8FB',
  overlay: 'rgba(15, 23, 46, 0.45)',
  white: '#FFFFFF',
  onDarkText: '#F4F7FB',
  onDarkMuted: '#B8C2D6',
} as const;

export const radii = {
  card: 16,
  cardLg: 20,
  sheet: 24,
  button: 16,
  input: 14,
  pill: 14,
  chip: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 30,
} as const;

export const typography = {
  regular: 'Cairo_400Regular',
  medium: 'Cairo_500Medium',
  semiBold: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
} as const;

export const shadows = {
  card: {
    shadowColor: '#10182D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sheet: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;
