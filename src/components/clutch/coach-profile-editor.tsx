import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { gameFilterOptions } from '@/components/clutch/filter-bar';
import { linkingStyles as styles } from '@/components/clutch/linking-styles';
import { ClutchTheme } from '@/constants/theme';
import { GAME_DETAILS } from '@/constants/game-details';
import {
  coachingName, loadCoachApplications, loadOwnCoachProfiles, pauseCoachBookings,
  reviewCoachApplication, saveCoachProfile, type CoachListing,
} from '@/lib/coaching';
import type { CoachRow, SupportedGame } from '@/types/database';

export function CoachProfileEditor({ userId, activeGame }: { userId: string; activeGame: SupportedGame }) {
  const [open, setOpen] = useState(false);
  const [selectedGame, setSelectedGame] = useState<SupportedGame>();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ profiles: CoachRow[]; revision: number; error?: boolean }>();
  const game = selectedGame ?? activeGame;
  const loading = result?.revision !== revision;

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    loadOwnCoachProfiles(userId, controller.signal).then(
      (profiles) => { if (!controller.signal.aborted) setResult({ profiles, revision }); },
      () => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({ profiles: previous?.profiles ?? [], revision, error: true }));
        }
      },
    );
    return () => controller.abort();
  }, [userId, revision]));

  function updateProfile(profile: CoachRow) {
    setResult((current) => ({
      profiles: [...(current?.profiles ?? []).filter((item) => item.game !== profile.game), profile],
      revision,
    }));
  }

  const existing = result?.profiles.find((item) => item.game === game);
  const published = result?.profiles.some((item) => item.published_at);

  return (
    <View style={styles.card}>
      <View style={styles.gameHeading}>
        <Text style={styles.label}>Coaching</Text>
        {published && <Text style={[styles.choice, styles.choiceActive, styles.secondary]}>COACH</Text>}
      </View>
      <Action onPress={() => setOpen(!open)}>
        {open ? 'Close coach profile' : result?.profiles.length ? 'Manage coach profiles' : 'Become a Coach'}
      </Action>
      {open && (
        <>
          {loading && <ActivityIndicator accessibilityLabel="Loading coach profiles" color={ClutchTheme.colors.primaryDark} />}
          {!loading && result?.error && (
            <>
              <Text style={styles.error} accessibilityRole="alert">Could not load coach profiles. Check your connection.</Text>
              <Action onPress={() => setRevision((value) => value + 1)}>Try again</Action>
            </>
          )}
          {!loading && result && !result.error && (
            <>
              <Text style={styles.label}>Game</Text>
              <View style={styles.choiceRow}>
                {gameFilterOptions.map((option) => (
                  <TouchableOpacity key={option.value} accessibilityRole="button"
                    accessibilityState={{ selected: game === option.value }}
                    style={[styles.choice, game === option.value && styles.choiceActive]}
                    onPress={() => setSelectedGame(option.value)}>
                    <Text style={styles.secondary}>{option.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <CoachForm key={game} game={game} profile={existing} onSaved={updateProfile} />
            </>
          )}
        </>
      )}
      <CoachReviewQueue />
    </View>
  );
}

function Action({ children, onPress, disabled }: { children: string; onPress: () => void; disabled?: boolean }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled }}
      onPress={onPress} disabled={disabled} style={[styles.button, disabled && styles.disabled]}>
      <Text style={styles.buttonText}>{children}</Text>
    </TouchableOpacity>
  );
}

type SaveAction = 'save' | 'publish' | 'pause';

function CoachForm({ game, profile, onSaved }: {
  game: SupportedGame;
  profile: CoachRow | undefined;
  onSaved: (profile: CoachRow) => void;
}) {
  const [specialty, setSpecialty] = useState(profile?.specialty ?? '');
  const [experience, setExperience] = useState(profile?.experience_years?.toString() ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean; retry?: SaveAction }>();
  const lock = useRef(false);
  const published = !!profile?.published_at;
  const retry = feedback?.retry;

  async function submit(action: SaveAction) {
    if (lock.current) return;
    const years = experience.trim();
    const details = {
      game,
      specialty: specialty.trim() || null,
      experience_years: years ? Number(years) : null,
      bio: bio.trim() || null,
    };
    if (action !== 'pause') {
      if (years && (!/^\d+$/.test(years) || Number(years) > 80)) {
        setFeedback({ error: true, message: 'Enter a whole number from 0 to 80 for years of experience.' });
        return;
      }
      if ((published || action === 'publish') &&
          (!details.specialty || details.experience_years === null || !details.bio)) {
        setFeedback({ error: true, message: 'Enter your specialty, years of experience and short bio to publish.' });
        return;
      }
    }

    lock.current = true;
    setBusy(true);
    setFeedback(undefined);
    try {
      const saved = action === 'pause' ? await pauseCoachBookings(game) : await saveCoachProfile(details, action === 'publish');
      onSaved(saved);
      setFeedback({ message: action === 'pause' ? 'New bookings paused.' : action === 'publish'
        ? (saved.published_at ? 'Your coach profile is accepting bookings.' : 'Application submitted for admin approval.')
        : published ? 'Changes saved.' : 'Draft saved.' });
    } catch (error) {
      const serverMessage = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
        ? error.message : 'Could not save your coach profile. Check your connection.';
      setFeedback({ error: true, message: serverMessage, retry: action });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Text style={styles.description}>
        {published ? (profile?.is_available ? 'Accepting bookings' : 'Bookings paused')
          : profile?.review_requested_at ? 'Awaiting admin approval' : 'Draft · Visible only to you'}
        {' · '}{profile && profile.hourly_rate !== 0 ? 'Existing listing' : 'Free sessions'}
      </Text>
      <View style={styles.field}>
        <Text style={styles.label}>Specialty</Text>
        <TextInput accessibilityLabel="Specialty" style={styles.input} value={specialty}
          editable={!busy} maxLength={120} onChangeText={setSpecialty} />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Years of experience</Text>
        <TextInput accessibilityLabel="Years of experience" style={styles.input} value={experience}
          keyboardType="number-pad" editable={!busy} maxLength={2} onChangeText={setExperience} />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Short bio</Text>
        <TextInput accessibilityLabel="Short bio" style={[styles.input, { minHeight: 84, textAlignVertical: 'top' }]}
          multiline value={bio} editable={!busy} maxLength={500} onChangeText={setBio} />
      </View>
      {feedback && (
        <Text accessibilityLiveRegion="polite" style={feedback.error ? styles.error : styles.description}>{feedback.message}</Text>
      )}
      {retry && !busy && <Action onPress={() => void submit(retry)}>Try again</Action>}
      <Action disabled={busy} onPress={() => void submit('save')}>
        {busy ? 'Saving…' : published ? 'Save changes' : 'Save draft'}
      </Action>
      {profile?.is_available
        ? <Action disabled={busy} onPress={() => void submit('pause')}>Pause bookings</Action>
        : <Action disabled={busy} onPress={() => void submit('publish')}>
          {published ? 'Resume bookings' : profile?.review_requested_at ? 'Resubmit for approval' : 'Submit for approval'}
        </Action>}
    </>
  );
}

function CoachReviewQueue() {
  const [queue, setQueue] = useState<{ items: CoachListing[]; revision: number }>();
  const [revision, refresh] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    loadCoachApplications(controller.signal).then((result) => {
      if (!controller.signal.aborted) setQueue(result ? { items: result, revision } : undefined);
    }, () => {
      if (!controller.signal.aborted) {
        setError('Could not load the approval queue. Refresh to try again.');
        return;
      }
    });
    return () => controller.abort();
  }, [revision]));

  async function review(application: CoachListing, approve: boolean) {
    if (lock.current || !application.review_requested_at) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await reviewCoachApplication(application.id, application.review_requested_at, approve);
      setQueue((current) => current && { ...current, items: current.items.filter((item) => item.id !== application.id) });
    } catch {
      setError('Could not save the decision. Refresh the queue and try again.');
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  if (!queue) return null;
  const applications = queue.items;
  const refreshing = queue.revision !== revision && !error;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Coach approvals</Text>
      <Action disabled={busy || refreshing} onPress={() => { setError(''); refresh((value) => value + 1); }}>Refresh queue</Action>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {!applications.length && <Text style={styles.description}>No pending applications.</Text>}
      {applications.map((item) => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.label}>{coachingName(item.profile, 'Applicant')} · {GAME_DETAILS[item.game].short}</Text>
          <Text style={styles.description}>{item.specialty} · {item.experience_years} years</Text>
          <Text style={styles.description}>{item.bio}</Text>
          <Action disabled={busy} onPress={() => void review(item, true)}>Approve</Action>
          <Action disabled={busy} onPress={() => void review(item, false)}>Return to draft</Action>
        </View>
      ))}
    </View>
  );
}
