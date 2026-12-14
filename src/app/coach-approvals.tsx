import { useClutchTheme } from '@/context/theme-context';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton, TeamPage } from '@/components/clutch/team-ui';
import { GAME_DETAILS } from '@/constants/game-details';
import { useAuth } from '@/context/auth-context';
import {
  coachingName, loadCoachApplications, reviewCoachApplication, revokeCoachApproval, type CoachListing,
} from '@/lib/coaching';

const tabs = ['Pending', 'Approved'] as const;

export default function CoachApprovalsScreen() {
  const { session } = useAuth();
  return session ? <ApprovalQueue key={session.user.id} /> : null;
}

function ApprovalQueue() {
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const [revision, setRevision] = useState(0);
  const [queue, setQueue] = useState<{ items: CoachListing[] | null; revision: number }>();
  const [loadError, setLoadError] = useState<number>();
  const [reviewError, setReviewError] = useState('');
  const [tab, setTab] = useState<(typeof tabs)[number]>('Pending');
  const [confirmRemoval, setConfirmRemoval] = useState<string>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const failed = loadError === revision;
  const loading = queue?.revision !== revision && !failed;
  const refresh = () => {
    setReviewError('');
    setRevision((value) => value + 1);
  };

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    loadCoachApplications(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) {
          setQueue({ items, revision });
          setLoadError(undefined);
        }
      },
      () => { if (!controller.signal.aborted) setLoadError(revision); },
    );
    return () => controller.abort();
  }, [revision]));

  async function runDecision(decision: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setReviewError('');
    try {
      await decision();
      setConfirmRemoval(undefined);
      refresh();
    } catch {
      setReviewError('Could not save the decision. Refresh the queue and try again.');
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  function review(application: CoachListing, approve: boolean) {
    const requestedAt = application.review_requested_at;
    if (requestedAt) void runDecision(() => reviewCoachApplication(application.id, requestedAt, approve));
  }

  function revoke(application: CoachListing) {
    const publishedAt = application.published_at;
    if (publishedAt) void runDecision(() => revokeCoachApproval(application.id, publishedAt));
  }

  const listings = queue?.items?.filter((item) => tab === 'Approved'
    ? !!item.published_at : !!item.review_requested_at) ?? [];

  return (
    <TeamPage title="COACH APPROVALS" back>
      {loading ? <ActivityIndicator accessibilityLabel="Loading applications" color={theme.colors.primaryDark} />
        : failed ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>Could not load applications.</Text>
            <TeamButton onPress={refresh}>Try again</TeamButton>
          </>
        ) : queue?.items === null ? (
          <Text style={styles.description}>Only coach administrators can review applications.</Text>
        ) : (
          <>
            <View style={styles.choiceRow}>
              {tabs.map((item) => (
                <TouchableOpacity key={item} accessibilityRole="button" accessibilityState={{ selected: tab === item }}
                  disabled={busy} style={[styles.choice, tab === item && styles.choiceActive]}
                  onPress={() => { setTab(item); setConfirmRemoval(undefined); }}>
                  <Text style={styles.secondary}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TeamButton disabled={busy} onPress={refresh}>Refresh list</TeamButton>
            {!!reviewError && <Text accessibilityRole="alert" style={styles.error}>{reviewError}</Text>}
            {!listings.length && (
              <Text style={styles.description}>{tab === 'Approved' ? 'No approved coaches.' : 'No pending applications.'}</Text>
            )}
            {listings.map((item) => (
              <View key={item.id} style={styles.card}>
                <Text style={styles.label}>{coachingName(item.profile, 'Applicant')} · {GAME_DETAILS[item.game].short}</Text>
                <Text style={styles.description}>{item.specialty} · {item.experience_years} years</Text>
                <Text style={styles.description}>{item.bio}</Text>
                {tab === 'Pending' ? (
                  <>
                    <TeamButton disabled={busy} onPress={() => review(item, true)}>Approve</TeamButton>
                    <TeamButton disabled={busy} onPress={() => review(item, false)}>Return to draft</TeamButton>
                  </>
                ) : (
                  <>
                    <Text style={styles.description}>{item.is_available ? 'Accepting bookings' : 'Bookings paused'}</Text>
                    {confirmRemoval === item.id ? (
                      <>
                        <Text style={styles.description}>Remove the COACH label and return this profile to draft?</Text>
                        <TeamButton disabled={busy} onPress={() => revoke(item)}>Confirm removal</TeamButton>
                        <TeamButton disabled={busy} onPress={() => setConfirmRemoval(undefined)}>Cancel</TeamButton>
                      </>
                    ) : (
                      <TeamButton disabled={busy} onPress={() => setConfirmRemoval(item.id)}>Remove approval</TeamButton>
                    )}
                  </>
                )}
              </View>
            ))}
          </>
        )}
    </TeamPage>
  );
}
