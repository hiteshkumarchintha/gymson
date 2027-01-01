/**
 * Design tokens from docs/design/DESIGN_SYSTEM.md.
 * Exception: dark outlines are black, as in every *_neo_brutalist_dark screen, where the
 * document lists cream.
 */
const accents = {
  lime: '#9EEB25',
  orange: '#FE6A34',
  lavender: '#DACFFF',
  blue: '#C0E8FF',
  yellow: '#FFE264',
};

const light = {
  ...accents,
  background: '#FFF8EF',
  card: '#FFFFFF',
  inset: '#F9F3E9',
  track: '#EEE7DE',
  text: '#1D1B16',
  textMuted: '#414A35',
  placeholder: '#727A63',
  primary: '#426900',
  secondary: '#AB3500',
  tertiary: '#625595',
  onLime: '#416700',
  onAccent: '#1D1B16',
  outline: '#1D1B16',
  shadow: '#1D1B16',
  tabBar: '#FFFFFF',
  error: '#BA1A1A',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#93000A',
};

export type Colors = typeof light;

const dark: Colors = {
  ...accents,
  background: '#15130E',
  card: '#221F19',
  inset: '#1D1B16',
  track: '#100E09',
  text: '#E8E2D8',
  textMuted: '#C1CAAF',
  placeholder: '#8B947B',
  primary: '#D7FFA1',
  secondary: '#FFB59D',
  tertiary: '#F6EFFF',
  onLime: '#15130E',
  onAccent: '#15130E',
  outline: '#000000',
  shadow: '#000000',
  tabBar: '#1D1B16',
  error: '#FFB4AB',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',
};

export const palettes = { light, dark };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, section: 32 } as const;
export const radius = { sm: 4, base: 8, md: 12, lg: 16, full: 9999 } as const;

/** Keeps phone layouts readable on tablets, foldables and desktop browsers. */
export const MAX_CONTENT_WIDTH = 600;
export const MIN_TOUCH = 48;

export const typography = {
  display: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 32, lineHeight: 36, letterSpacing: -0.75 },
  headlineLg: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  headline: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, lineHeight: 26, letterSpacing: -0.25 },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, lineHeight: 22 },
  bodyLg: { fontFamily: 'Geist_500Medium', fontSize: 16, lineHeight: 24 },
  body: { fontFamily: 'Geist_400Regular', fontSize: 14, lineHeight: 20 },
  labelLg: { fontFamily: 'Geist_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  label: { fontFamily: 'Geist_600SemiBold', fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  mono: { fontFamily: 'SpaceMono_700Bold', fontSize: 13, lineHeight: 18 },
  monoSm: { fontFamily: 'SpaceMono_400Regular', fontSize: 12, lineHeight: 16 },
} as const;
