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
  const [picker, setPicker] = useState<{ mode: 'date' | 'time' | 'datetime'; draft: Date }>();
  function open() {
    const draft = value ?? new Date(Math.ceil(Date.now() / 3600000) * 3600000);
    setPicker({ mode: Platform.OS === 'android' ? 'date' : 'datetime', draft });
  }

  function confirm(date: Date) {
    if (!picker) return;
    const next = new Date(date);
    if (picker.mode === 'date') {
      setPicker({ mode: 'time', draft: next });
      return;
    }
    if (picker.mode === 'time') {
      next.setFullYear(picker.draft.getFullYear(), picker.draft.getMonth(), picker.draft.getDate());
    }
    next.setSeconds(0, 0);
    onChange(next);
    setPicker(undefined);
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}{optional ? ' (optional)' : ''}</Text>
      <Text style={styles.description}>{value?.toLocaleString() ?? 'No date or time selected'}</Text>
      <View style={styles.choiceRow}>
        <TeamButton disabled={disabled || !!picker} onPress={open}>
          {value ? 'Change Date & Time' : 'Choose Date & Time'}
        </TeamButton>
        {optional && !!value && <TeamButton disabled={disabled || !!picker} onPress={() => onChange(null)}>Clear</TeamButton>}
      </View>
      {picker && (
        <>
          <DateTimePicker
            key={picker.mode}
            value={picker.draft}
            mode={picker.mode}
            presentation="dialog"
            positiveButton={{ label: picker.mode === 'date' ? 'Next' : 'Done' }}
            accentColor={theme.colors.button}
            themeVariant={mode}
            onValueChange={(_, date) => {
              if (Platform.OS === 'android') confirm(date);
              else setPicker({ ...picker, draft: date });
            }}
            onDismiss={() => setPicker(undefined)}
          />
          {Platform.OS === 'ios' && (
            <View style={styles.choiceRow}>
              <TeamButton onPress={() => confirm(picker.draft)}>Done</TeamButton>
              <TeamButton onPress={() => setPicker(undefined)}>Cancel</TeamButton>
            </View>
          )}
        </>
      )}
    </View>
  );
}
