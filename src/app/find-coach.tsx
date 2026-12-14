import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { ClutchHeader } from '@/components/clutch/header';
import { allOptions, filter, FilterBar, gameFilterOptions } from '@/components/clutch/filter-bar';
import { GAME_DETAILS } from '@/constants/game-details';
import { useAuth } from '@/context/auth-context';
import { useGameSelection } from '@/context/game-selection';
import {
  coachingFee,
  coachingName,
  loadCoaching,
  requestCoachBooking,
  respondToCoachBooking,
  type BookingAction,
  type CoachListing,
} from '@/lib/coaching';

type CoachingData = Awaited<ReturnType<typeof loadCoaching>>;
type Tab = 'Browse' | 'My requests' | 'Incoming';
type LoadResult = { revision: number } & ({ data: CoachingData } | { error: string });

const dateLabel = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' });
const timeLabel = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const bookingLabel = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const hour = 60 * 60 * 1000;

function errorMessage(error: unknown, fallback: string) {
  return typeof error === 'object' && error !== null && 'message' in error &&
    typeof error.message === 'string' ? error.message : fallback;
}

function Button({ label, onPress, disabled, selected }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
}) {
  const styles = useThemeStyles(createStyles);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        selected === undefined ? styles.inviteButton : styles.choice,
        selected && styles.selected,
        disabled && styles.disabled,
      ]}>
      <Text style={selected === undefined ? styles.inviteButtonText : styles.infoValue}>{label}</Text>
    </TouchableOpacity>
  );
}

function BookingForm({ coach, busy, now, onClose, onSubmit }: {
  coach: CoachListing;
  busy: boolean;
  now: number;
  onClose: () => void;
  onSubmit: (start: Date, notes: string) => void;
}) {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const [today] = useState(() => new Date());
  const [day, setDay] = useState(0);
  const [time, setTime] = useState<number>();
  const [notes, setNotes] = useState('');
  const localDay = (offset: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  const start = localDay(day).getTime();
  const end = localDay(day + 1).getTime();
  const slots: number[] = [];
  for (let instant = start; instant < end; instant += hour) {
    if (instant > now) slots.push(instant);
  }

  return (
    <View style={styles.coachCard}>
      <Text style={styles.recommendedTitle}>Book {coachingName(coach.profile, 'coach')}</Text>
      <Text style={styles.descriptionText}>Free · 60 minutes · Times are shown in your local time.</Text>
      <Text style={styles.infoLabel}>Date</Text>
      <ScrollView horizontal contentContainerStyle={styles.choices} keyboardShouldPersistTaps="handled">
        {Array.from({ length: 14 }, (_, offset) => (
          <Button key={offset} label={dateLabel.format(localDay(offset))} selected={offset === day}
            disabled={busy} onPress={() => { setDay(offset); setTime(undefined); }} />
        ))}
      </ScrollView>
      <Text style={styles.infoLabel}>Start time</Text>
      <ScrollView horizontal contentContainerStyle={styles.choices} keyboardShouldPersistTaps="handled">
        {slots.map((instant) => (
          <Button key={instant} label={timeLabel.format(instant)} selected={instant === time}
            disabled={busy} onPress={() => setTime(instant)} />
        ))}
      </ScrollView>
      {!slots.length && <Text style={styles.descriptionText}>Choose another date for future times.</Text>}
      <Text style={styles.infoLabel}>Note (optional)</Text>
      <TextInput
        accessibilityLabel="Optional booking note"
        placeholder="What would you like to work on?"
        placeholderTextColor={theme.colors.textMuted}
        style={styles.input}
        multiline
        maxLength={500}
        editable={!busy}
        value={notes}
        onChangeText={setNotes}
      />
      <View style={styles.cardFooter}>
        <Button label="Back to coaches" onPress={onClose} disabled={busy} />
        <Button label={busy ? 'Sending…' : 'Send request'} disabled={busy || time === undefined || !slots.includes(time)}
          onPress={() => { if (time !== undefined) onSubmit(new Date(time), notes); }} />
      </View>
    </View>
  );
}

export default function FindCoachScreen() {
  const { session } = useAuth();
  return session ? <CoachingScreen key={session.user.id} userId={session.user.id} /> : null;
}

function CoachingScreen({ userId }: { userId: string }) {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const { activeGame: preferredGame } = useGameSelection();
  const [selectedGame, setSelectedGame] = useState<keyof typeof GAME_DETAILS>();
  const activeGame = selectedGame ?? preferredGame;
  const [search, setSearch] = useState('');
  const [rank, setRank] = useState('');
  const [fee, setFee] = useState('');
  const [experience, setExperience] = useState('');
  const [tab, setTab] = useState<Tab>('Browse');
  const [coach, setCoach] = useState<CoachListing>();
  const [result, setResult] = useState<LoadResult>();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const acting = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadCoaching(userId, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ revision, data }); },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ revision, error: errorMessage(error, 'Could not load coaching data.') });
        }
      },
    );
    return () => controller.abort();
  }, [revision, userId]);

  const refresh = () => setRevision((value) => value + 1);
  const loading = result?.revision !== revision;
  const data = result && 'data' in result ? result.data : undefined;
  const failure = result && 'error' in result ? result.error : undefined;
  const coaches = data?.listings.filter((item) => item.published_at && item.is_available && item.game === activeGame) ?? [];
  const tabs: Tab[] = ['Browse', 'My requests'];
  if (data?.listings.some((item) => item.published_at && item.user_id === userId) ||
      data?.requests.some((item) => item.coach.user_id === userId)) tabs.push('Incoming');

  const rankOptions = allOptions(coaches.flatMap((item) => item.rank ? [item.rank] : []));
  const selectedRank = rankOptions.some((option) => option.value === rank) ? rank : '';
  const filters = [
    filter('Game', activeGame, gameFilterOptions, setSelectedGame),
    filter('Rank', selectedRank, rankOptions, setRank),
    filter('Fee', fee, allOptions(['Free', 'Paid']), setFee),
    filter('Experience', experience, allOptions(['3+ years', '5+ years', '6+ years']), setExperience),
  ];
  const query = search.trim().toLowerCase();
  const filteredCoaches = coaches.filter((item) =>
    (!selectedRank || item.rank === selectedRank) &&
    (!fee || (fee === 'Free' ? item.hourly_rate === 0 : (item.hourly_rate ?? 0) > 0)) &&
    (!experience || (item.experience_years ?? -1) >= Number.parseInt(experience, 10)) &&
    [coachingName(item.profile, 'Coach'), item.specialty ?? ''].some((value) => value.toLowerCase().includes(query)),
  );
  const requests = data?.requests.filter((item) => tab === 'Incoming'
    ? item.coach.user_id === userId
    : item.student_id === userId) ?? [];

  async function perform(action: () => Promise<void>) {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      await action();
      refresh();
    } catch (error) {
      setMessage({ text: errorMessage(error, 'Could not save the booking. Please try again.'), error: true });
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }

  function submit(start: Date, notes: string) {
    if (!coach) return;
    void perform(async () => {
      if (start.getTime() <= Date.now()) throw new Error('Choose a future time.');
      await requestCoachBooking(coach.id, start, notes);
      setCoach(undefined);
      setTab('My requests');
      setMessage({ text: 'Request sent. You can track its status here.' });
    });
  }

  function respond(id: string, action: BookingAction) {
    void perform(async () => {
      await respondToCoachBooking(id, action);
      setMessage({ text: 'Booking updated.' });
    });
  }

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="FIND A COACH"
        showBack
        onBack={coach ? () => { if (!busy) { setCoach(undefined); setMessage(undefined); } } : undefined}
        showSearch={tab === 'Browse' && !coach}
        searchPlaceholder="Search coach name or specialty..."
        searchValue={search}
        onSearchChange={setSearch}
      />
      {!coach && (
        <View style={styles.tabs}>
          {tabs.map((item) => (
            <Button key={item} label={item} selected={tab === item} disabled={busy}
              onPress={() => { setTab(item); setMessage(undefined); refresh(); }} />
          ))}
        </View>
      )}
      {tab === 'Browse' && !coach && <FilterBar filters={filters} />}
      <ScrollView
        key={coach?.id ?? tab}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={coach ? undefined : <RefreshControl refreshing={loading && !!data} onRefresh={refresh} />}>
        {message && (
          <Text accessibilityLiveRegion="polite" style={[styles.descriptionText, message.error && styles.error]}>
            {message.text}
          </Text>
        )}
        {coach ? (
          <BookingForm coach={coach} busy={busy} now={now} onSubmit={submit}
            onClose={() => { setCoach(undefined); setMessage(undefined); }} />
        ) : loading && !data ? (
          <ActivityIndicator accessibilityLabel="Loading coaching data" color={theme.colors.primaryDark} />
        ) : failure ? (
          <View style={styles.coachCard}>
            <Text style={styles.recommendedTitle}>Could not load coaching data</Text>
            <Text style={styles.descriptionText}>{failure}</Text>
            <Button label="Try again" onPress={refresh} />
          </View>
        ) : tab === 'Browse' ? (
          <>
            <Text style={styles.recommendedTitle}>{GAME_DETAILS[activeGame].short} Coaches ({filteredCoaches.length})</Text>
            {!filteredCoaches.length && (
              <Text style={styles.descriptionText}>
                {coaches.length ? 'No coaches match your filters.' : 'No coaches are listed for this game yet.'}
              </Text>
            )}
            {filteredCoaches.map((item) => (
              <View key={item.id} style={styles.coachCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.coachAvatar}>
                    <Ionicons name="school" size={24} color={theme.colors.primaryDark} />
                  </View>
                  <View style={styles.titleBox}>
                    <Text style={styles.coachName}>COACH · {coachingName(item.profile, 'Coach')}</Text>
                    <View style={styles.ratingRow}>
                      <Ionicons name="star" size={13} color={theme.colors.gold} />
                      <Text style={styles.gameTag}>{item.rating.toFixed(2)} · {GAME_DETAILS[item.game].short}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Rank: <Text style={styles.infoValue}>{item.rank ?? 'Not listed'}</Text></Text>
                  <Text style={styles.infoLabel}>Experience: <Text style={styles.infoValue}>
                    {item.experience_years === null ? 'Not listed' : `${item.experience_years} years`}
                  </Text></Text>
                  <Text style={styles.infoLabel}>Coaching fee: <Text style={styles.infoValue}>{coachingFee(item)}</Text></Text>
                  {item.specialty && <Text style={styles.infoLabel}>Focus: <Text style={styles.infoValue}>{item.specialty}</Text></Text>}
                </View>
                {!!item.bio && <Text style={styles.descriptionText}>{item.bio}</Text>}
                <View style={styles.cardFooter}>
                  <Button
                    label={item.user_id === userId ? 'Your listing' : item.hourly_rate === null ? 'Rate required'
                      : item.hourly_rate !== 0 ? 'Paid booking unavailable' : 'Request booking'}
                    disabled={item.hourly_rate !== 0 || item.user_id === userId}
                    onPress={() => { setCoach(item); setMessage(undefined); }}
                  />
                </View>
              </View>
            ))}
          </>
        ) : (
          <>
            <Text style={styles.recommendedTitle}>{tab === 'Incoming' ? 'Incoming requests' : 'My requests'}</Text>
            <Button label="Refresh requests" onPress={refresh} disabled={loading || busy} />
            <View style={styles.requestList}>
              {!requests.length && <Text style={styles.descriptionText}>No coaching requests yet.</Text>}
              {requests.map((item) => {
                const incoming = tab === 'Incoming';
                const upcoming = new Date(item.scheduled_at).getTime() > now;
                return (
                  <View key={item.id} style={styles.coachCard}>
                    <Text style={styles.coachName}>{incoming
                      ? coachingName(item.student, 'Player')
                      : coachingName(item.coach.profile, 'Coach')}</Text>
                    <Text style={styles.infoLabel}>
                      {GAME_DETAILS[item.coach.game].short} · {item.duration_minutes} minutes
                    </Text>
                    <Text style={styles.infoLabel}>{bookingLabel.format(new Date(item.scheduled_at))} (local time)</Text>
                    <Text style={styles.status}>{item.status.toUpperCase()}</Text>
                    {!!item.notes && <Text style={styles.descriptionText}>{item.notes}</Text>}
                    {incoming && item.status === 'pending' && item.coach.hourly_rate !== 0 && (
                      <Text style={styles.descriptionText}>Only free sessions can be approved during preview.</Text>
                    )}
                    {incoming && item.status === 'pending' && (
                      <View style={styles.cardFooter}>
                        <Button label="Reject" disabled={busy || loading} onPress={() => respond(item.id, 'reject')} />
                        <Button label="Approve" disabled={busy || loading || !upcoming || item.coach.hourly_rate !== 0}
                          onPress={() => respond(item.id, 'confirm')} />
                      </View>
                    )}
                    {!incoming && (item.status === 'pending' || (item.status === 'confirmed' && upcoming)) && (
                      <View style={styles.cardFooter}>
                        <Button label="Cancel request" disabled={busy || loading} onPress={() => respond(item.id, 'cancel')} />
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
  },
  choices: {
    gap: 8,
    paddingVertical: 8,
  },
  choice: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.card,
  },
  selected: {
    backgroundColor: theme.colors.primaryLight,
  },
  disabled: {
    opacity: 0.55,
  },
  input: {
    minHeight: 84,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    borderRadius: theme.radius.md,
    color: theme.colors.text,
    padding: 10,
    marginVertical: 8,
    textAlignVertical: 'top',
  },
  requestList: {
    marginTop: 16,
  },
  status: {
    color: theme.colors.primaryDark,
    fontWeight: '800',
    marginVertical: 8,
  },
  error: {
    color: theme.colors.primaryDark,
  },
  recommendedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 14,
  },
  coachCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    marginBottom: 16,
    ...theme.shadows.retro,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  coachAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  titleBox: {
    flex: 1,
  },
  coachName: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  gameTag: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginLeft: 4,
  },
  infoBox: {
    backgroundColor: theme.colors.backgroundAlt,
    borderRadius: theme.radius.md,
    padding: 12,
    gap: 6,
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.text,
  },
  descriptionText: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    marginBottom: 14,
  },
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'flex-end',
  },
  inviteButton: {
    backgroundColor: theme.colors.button,
    borderRadius: theme.radius.pill,
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 22,
    ...theme.shadows.subtle,
  },
  inviteButtonText: {
    color: theme.colors.onAccent,
    fontSize: 13,
    fontWeight: '800',
  },
});
