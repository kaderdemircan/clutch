import { StyleSheet } from 'react-native';

import { ClutchTheme } from '@/constants/theme';

export const linkingStyles = StyleSheet.create({
  card: {
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.xl,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    padding: 18,
    gap: 12,
    ...ClutchTheme.shadows.retro,
  },
  title: { fontSize: 22, fontWeight: '900', color: ClutchTheme.colors.text },
  description: { fontSize: 13, lineHeight: 19, color: ClutchTheme.colors.textSecondary },
  label: { fontSize: 13, fontWeight: '800', color: ClutchTheme.colors.text },
  field: { gap: 5 },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    backgroundColor: ClutchTheme.colors.backgroundAlt,
    borderWidth: 1,
    borderColor: ClutchTheme.colors.cardBorder,
    borderRadius: ClutchTheme.radius.md,
    fontSize: 15,
    color: ClutchTheme.colors.text,
  },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: ClutchTheme.radius.pill,
    borderWidth: 1, borderColor: ClutchTheme.colors.cardBorder },
  choiceActive: { backgroundColor: ClutchTheme.colors.primaryLight },
  gameHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  codeSlots: { flexDirection: 'row', gap: 6 },
  codeSlot: {
    flex: 1, height: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: ClutchTheme.colors.backgroundAlt, borderRadius: ClutchTheme.radius.md,
    borderWidth: 1, borderColor: ClutchTheme.colors.cardBorder,
  },
  codeSlotActive: { borderWidth: 2, borderColor: ClutchTheme.colors.primaryDark },
  codeDigit: { fontSize: 22, fontWeight: '900', color: ClutchTheme.colors.text },
  codeInput: { ...StyleSheet.absoluteFill, color: 'transparent' },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
    backgroundColor: ClutchTheme.colors.primaryDark,
    borderRadius: ClutchTheme.radius.pill,
  },
  buttonText: { color: ClutchTheme.colors.white, fontWeight: '900', fontSize: 14 },
  secondary: { color: ClutchTheme.colors.primaryDark, textAlign: 'center', fontWeight: '800' },
  disabled: { opacity: 0.55 },
  error: { color: '#A6192E', fontSize: 13, fontWeight: '700' },
});

