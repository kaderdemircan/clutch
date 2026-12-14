import type { AppTheme } from '@/constants/theme';
import { useClutchTheme, useThemeStyles } from '@/context/theme-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { ClutchHeader } from '@/components/clutch/header';
import { filter, FilterBar } from '@/components/clutch/filter-bar';
import { useTeamNotices } from '@/context/team-notices';
import { TeamButton, useTeamMutation } from '@/components/clutch/team-ui';
import { openNoticeDestination } from '@/lib/notice-navigation';
import { markNoticesRead, type Notice } from '@/lib/mlbb-teams';

function category(item: Notice) {
  if (item.type === 'direct_message' || item.type === 'team_message') return 'message';
  if (item.type === 'tournament_update') return 'tournament';
  if (item.type === 'team_application') return 'team';
  if (item.type === 'team_invite') return 'invite';
  if (item.type === 'coach_booking') return 'coach';
  return 'other';
}

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'team', label: 'Team' },
  { value: 'coach', label: 'Coach' },
  { value: 'invite', label: 'Invite' },
  { value: 'message', label: 'Messages' },
  { value: 'tournament', label: 'Tournaments' },
  { value: 'other', label: 'Other' },
];

export default function NotificationsScreen() {
  const { theme } = useClutchTheme();
  const styles = useThemeStyles(createStyles);
  const [activeTab, setActiveTab] = useState('all');
  const query = useTeamNotices();
  const action = useTeamMutation(query.refresh);
  const filtered = (query.data?.notices ?? []).filter((item) => activeTab === 'all' || category(item) === activeTab);

  function markAllRead() {
    if (query.userId) void action.run(() => markNoticesRead(query.userId!), '');
  }

  async function openNotice(item: Notice) {
    const userId = query.userId;
    if (!userId) return;
    if (!item.is_read && !await action.run(() => markNoticesRead(userId, item.id), '')) return;
    openNoticeDestination(item);
  }

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="NOTIFICATIONS"
        showBack={true}
        showSearch={false}
      />

      <FilterBar filters={[filter('Type', activeTab, CATEGORIES, setActiveTab)]} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={query.loading} onRefresh={() => void query.refresh()} />}>
        <TeamButton onPress={() => router.push('/chat')}>Messages</TeamButton>
        <View style={styles.listHeader}>
          <Text style={styles.allNotifTitle}>All Notifications ({filtered.length})</Text>
          <TouchableOpacity onPress={markAllRead} disabled={action.busy || !query.data?.unread}>
            <Text style={styles.markReadText}>Mark all as read</Text>
          </TouchableOpacity>
        </View>

        {!!(action.error || query.error) && <Text accessibilityRole="alert">{action.error || query.error}</Text>}
        {!query.userId && <Text>Sign in to CLUTCH to receive notifications.</Text>}
        {!!query.userId && !query.loading && !query.error && !filtered.length && <Text>No notifications to display.</Text>}
        <View style={styles.notificationsContainer}>
          {filtered.map((item) => (
            <TouchableOpacity
              onPress={() => void openNotice(item)} disabled={action.busy}
              accessibilityRole="button"
              key={item.id}
              style={[styles.notifCard, !item.is_read && styles.notifCardUnread]}>
              <View
                style={[
                  styles.iconCircle,
                  !item.is_read && styles.iconCircleUnread,
                ]}>
                <Ionicons
                  name={category(item) === 'team' ? 'people' : category(item) === 'tournament' ? 'trophy-outline' : 'notifications-outline'}
                  size={20}
                  color={
                    !item.is_read ? theme.colors.primaryDark : theme.colors.textMuted
                  }
                />
              </View>

              <View style={styles.notifContent}>
                <Text
                  style={[styles.notifText, !item.is_read && styles.notifTextUnread]}>
                  {item.title}
                </Text>
                <Text style={styles.timeText}>{item.body ? `${item.body} · ` : ''}{new Date(item.created_at).toLocaleString()}</Text>
              </View>

              {!item.is_read && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          ))}
        </View>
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
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  allNotifTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
  },
  markReadText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primaryDark,
  },
  notificationsContainer: {
    gap: 10,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    ...theme.shadows.subtle,
  },
  notifCardUnread: {
    backgroundColor: theme.colors.primaryLight,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.colors.backgroundAlt,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconCircleUnread: {
    backgroundColor: theme.colors.card,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
  },
  notifContent: {
    flex: 1,
  },
  notifText: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    lineHeight: 18,
    fontWeight: '500',
  },
  notifTextUnread: {
    fontWeight: '700',
    color: theme.colors.text,
  },
  timeText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 4,
    fontWeight: '600',
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: theme.colors.button,
    marginLeft: 8,
  },
});
