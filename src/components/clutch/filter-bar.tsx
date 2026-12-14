import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { GAME_DETAILS } from '@/constants/game-details';

export const gameFilterOptions = (['mlbb', 'lol', 'valorant'] as const).map((value) => ({
  value,
  label: GAME_DETAILS[value].short,
}));

type Option<T extends string> = { value: T; label: string };
type Filter = {
  label: string;
  value: string;
  options: (Option<string> & { select: () => void })[];
};

export function filter<T extends string>(
  label: string,
  value: T,
  options: readonly Option<T>[],
  onChange: (value: T) => void,
): Filter {
  return {
    label,
    value,
    options: options.map((option) => ({ ...option, select: () => onChange(option.value) })),
  };
}

export function allOptions(values: readonly string[]) {
  return [{ value: '', label: 'All' }, ...[...new Set(values)].map((value) => ({ value, label: value }))];
}

export function FilterBar({ filters }: { filters: Filter[] }) {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const [openLabel, setOpenLabel] = useState<string>();
  const openFilter = filters.find((item) => item.label === openLabel);

  return (
    <View style={styles.section}>
      <Text style={styles.title}>Filters</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.triggers}>
        {filters.map((item) => {
          const expanded = item === openFilter;
          const selected = item.options.find((option) => option.value === item.value);
          return (
            <TouchableOpacity
              key={item.label}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setOpenLabel(expanded ? undefined : item.label)}
              style={[styles.trigger, expanded && styles.active]}>
              <Text style={styles.label}>{item.label}: {selected?.label ?? 'All'}</Text>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={theme.colors.primaryDark} />
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {openFilter && (
        <View style={styles.options}>
          {openFilter.options.map((option) => {
            const selected = option.value === openFilter.value;
            return (
              <TouchableOpacity
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.option, selected && styles.active]}
                onPress={() => { option.select(); setOpenLabel(undefined); }}>
                <Text style={styles.label}>{option.label}</Text>
                {selected && <Ionicons name="checkmark" size={16} color={theme.colors.primaryDark} />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  section: { backgroundColor: theme.colors.card, paddingVertical: 8 },
  title: { marginHorizontal: 16, marginBottom: 6, fontSize: 13, fontWeight: '800', color: theme.colors.text },
  triggers: { paddingHorizontal: 16, gap: 8 },
  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12,
    backgroundColor: theme.colors.card, borderRadius: theme.radius.pill,
    borderWidth: 1.5, borderColor: theme.colors.cardBorder,
  },
  active: { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primaryDark },
  options: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 16, marginTop: 8, padding: 8,
    backgroundColor: theme.colors.card, borderRadius: theme.radius.md,
    borderWidth: 1, borderColor: theme.colors.cardBorder,
  },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12,
    borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.cardBorderLight,
  },
  label: { fontSize: 13, fontWeight: '700', color: theme.colors.text },
});
