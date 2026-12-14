/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useClutchTheme } from '@/context/theme-context';

export function useTheme() {
  const { theme: { colors } } = useClutchTheme();
  return {
    text: colors.text, background: colors.background, backgroundElement: colors.card,
    backgroundSelected: colors.primaryLight, textSecondary: colors.textSecondary,
  };
}
