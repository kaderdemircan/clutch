import '@/global.css';
import { Platform } from 'react-native';

export const ClutchTheme = {
  colors: {
    // Clutch visual palette
    background: '#FFEBF3', // Soft pastel blush gaming background
    backgroundAlt: '#FFF5F9',
    card: '#FFFFFF',
    input: '#FFF5F9',
    tabBar: '#FFFFFF',
    navigation: '#FFF5F9',
    modal: '#FFFFFF',
    divider: 'rgba(150, 43, 43, 0.25)',
    overlay: 'rgba(0, 0, 0, 0.36)',
    statusBar: 'dark' as 'dark' | 'light',
    button: '#962B2B',
    onAccent: '#FFFFFF',
    switchTrack: '#E0E0E0',
    successSurface: '#E8F5E9',
    successBorder: '#BBF7D0',
    successText: '#166534',
    warningSurface: '#FFF8E1',
    dangerSurface: '#FEE2E2',
    cardBorder: '#962B2B', // Crimson outline
    cardBorderLight: 'rgba(150, 43, 43, 0.25)',
    primary: '#FF5C9D', // Clutch pink
    primaryDark: '#962B2B', // Deep crimson accent
    primaryLight: '#FFE1ED',
    secondary: '#0004E4', // Blue link accent
    text: '#161314',
    textSecondary: '#5A4E54',
    textMuted: '#70616A',
    textPink: '#FF5C9D',
    white: '#FFFFFF',
    black: '#000000',
    border: 'rgba(0, 0, 0, 0.1)',
    shadow: 'rgba(0, 0, 0, 0.18)',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#B91C35',
    gold: '#FFB800',
  },
  shadows: {
    retro: {
      shadowColor: '#000000',
      shadowOffset: { width: -3, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 4,
    },
    subtle: {
      shadowColor: '#962B2B',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 2,
    },
  },
  radius: {
    sm: 8,
    md: 14,
    lg: 20,
    xl: 28,
    pill: 999,
  },
};

export type AppTheme = typeof ClutchTheme;

export const DarkClutchTheme: AppTheme = {
  ...ClutchTheme,
  colors: {
    ...ClutchTheme.colors,
    background: '#110C18',
    backgroundAlt: '#191121',
    card: '#211629',
    input: '#18101F',
    tabBar: '#1A1222',
    navigation: '#191121',
    modal: '#25192F',
    divider: '#47334E',
    overlay: 'rgba(0, 0, 0, 0.68)',
    statusBar: 'light',
    cardBorder: '#85516E',
    cardBorderLight: '#4B354F',
    border: '#47334E',
    primary: '#FF73BA',
    primaryDark: '#FFA4D0',
    primaryLight: '#46223E',
    secondary: '#C0AEFF',
    button: '#F879B5',
    onAccent: '#260D21',
    text: '#F9ECF6',
    textSecondary: '#D8C3D7',
    textMuted: '#B9A4BA',
    textPink: '#FF89C7',
    success: '#58E2AE',
    warning: '#FFD277',
    danger: '#FF8BA2',
    gold: '#FFD277',
    switchTrack: '#54415C',
    successSurface: '#17332E',
    successBorder: '#356854',
    successText: '#9EF0C8',
    warningSurface: '#3C2B1B',
    dangerSurface: '#432332',
  },
};

export const Colors = {
  light: {
    text: ClutchTheme.colors.text,
    background: ClutchTheme.colors.background,
    backgroundElement: ClutchTheme.colors.card,
    backgroundSelected: ClutchTheme.colors.primaryLight,
    textSecondary: ClutchTheme.colors.textSecondary,
  },
  dark: {
    text: '#FFFFFF',
    background: '#1A0E15',
    backgroundElement: '#2B1723',
    backgroundSelected: '#421E33',
    textSecondary: '#B8A6B0',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
