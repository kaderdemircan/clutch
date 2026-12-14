import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { useClutchTheme } from '@/context/theme-context';
import { Text, View } from 'react-native';

import type { TournamentDateFieldProps } from './tournament-date-field';

export function TournamentDateField({ label, value, onChange, disabled, optional }: TournamentDateFieldProps) {
  const styles = useLinkingStyles();
  const { theme, mode } = useClutchTheme();
  const local = value ? new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}{optional ? ' (optional)' : ''}</Text>
      <input
        type="datetime-local"
        aria-label={label + ' date and time'}
        value={local}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value ? new Date(event.target.value) : null)}
        style={{
          backgroundColor: theme.colors.input, color: theme.colors.text, colorScheme: mode,
          border: `1px solid ${theme.colors.cardBorder}`, borderRadius: 12, padding: 12,
        }}
      />
    </View>
  );
}
