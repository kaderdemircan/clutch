import type { AppTheme } from '@/constants/theme';
import { useThemeStyles } from '@/context/theme-context';
import { StyleSheet } from 'react-native';


const createStyles = (theme: AppTheme) => StyleSheet.create({
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    padding: 18,
    gap: 12,
    ...theme.shadows.retro,
  },
  title: { fontSize: 22, fontWeight: '900', color: theme.colors.text },
  description: { fontSize: 13, lineHeight: 19, color: theme.colors.textSecondary },
  label: { fontSize: 13, fontWeight: '800', color: theme.colors.text },
  field: { gap: 5 },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.input,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    borderRadius: theme.radius.md,
    fontSize: 15,
    color: theme.colors.text,
  },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: theme.radius.pill,
    borderWidth: 1, borderColor: theme.colors.cardBorder },
  choiceActive: { backgroundColor: theme.colors.primaryLight },
  gameHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  codeSlots: { flexDirection: 'row', gap: 6 },
  codeSlot: {
    flex: 1, height: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.colors.backgroundAlt, borderRadius: theme.radius.md,
    borderWidth: 1, borderColor: theme.colors.cardBorder,
  },
  codeSlotActive: { borderWidth: 2, borderColor: theme.colors.primaryDark },
  codeDigit: { fontSize: 22, fontWeight: '900', color: theme.colors.text },
  codeInput: { ...StyleSheet.absoluteFill, color: 'transparent' },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
    backgroundColor: theme.colors.button,
    borderRadius: theme.radius.pill,
  },
  buttonText: { color: theme.colors.onAccent, fontWeight: '900', fontSize: 14 },
  buttonOutline: {
    backgroundColor: theme.colors.card,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
  },
  buttonOutlineText: { color: theme.colors.primaryDark },
  secondary: { color: theme.colors.primaryDark, textAlign: 'center', fontWeight: '800' },
  disabled: { opacity: 0.55 },
  error: { color: theme.colors.danger, fontSize: 13, fontWeight: '700' },
});


export function useLinkingStyles() {
  return useThemeStyles(createStyles);
}
