import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton } from '@/components/clutch/team-ui';
import { useClutchTheme } from '@/context/theme-context';

export type TournamentDateFieldProps = {
  label: string;
  value: Date | null;
  onChange: (date: Date | null) => void;
  disabled: boolean;
  optional?: boolean;
};

export function TournamentDateField({ label, value, onChange, disabled, optional }: TournamentDateFieldProps) {
  const styles = useLinkingStyles();
  const { theme, mode } = useClutchTheme();
  const [picker, setPicker] = useState<{ mode: 'date' | 'time'; draft: Date }>();
  function open(mode: 'date' | 'time') {
    const draft = value ?? new Date(Math.ceil(Date.now() / 3600000) * 3600000);
    setPicker({ mode, draft });
  }
  function applyDate(date: Date) {
    if (!picker) return;
    const next = new Date(value ?? picker.draft);
    if (picker.mode === 'date') next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    else next.setHours(date.getHours(), date.getMinutes(), 0, 0);
    onChange(next);
    setPicker(undefined);
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}{optional ? ' (optional)' : ''}</Text>
      <Text style={styles.description}>{value?.toLocaleString() ?? 'No date or time selected'}</Text>
      <View style={styles.choiceRow}>
        <TeamButton disabled={disabled || !!picker} onPress={() => open('date')}>{`Choose ${label.toLowerCase()} date`}</TeamButton>
        <TeamButton disabled={disabled || !!picker} onPress={() => open('time')}>{`Choose ${label.toLowerCase()} time`}</TeamButton>
        {optional && !!value && <TeamButton disabled={disabled || !!picker} onPress={() => onChange(null)}>Clear</TeamButton>}
      </View>
      {picker && (
        <>
          <DateTimePicker
            value={picker.draft}
            mode={picker.mode}
            presentation="dialog"
            accentColor={theme.colors.button}
            themeVariant={mode}
            onValueChange={(_, date) => {
              if (Platform.OS === 'android') applyDate(date);
              else setPicker({ ...picker, draft: date });
            }}
            onDismiss={() => setPicker(undefined)}
          />
          {Platform.OS === 'ios' && (
            <View style={styles.choiceRow}>
              <TeamButton onPress={() => applyDate(picker.draft)}>Done</TeamButton>
              <TeamButton onPress={() => setPicker(undefined)}>Cancel</TeamButton>
            </View>
          )}
        </>
      )}
    </View>
  );
}
