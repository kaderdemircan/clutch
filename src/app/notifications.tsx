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
import { useTeamNotices } from '@/context/team-notices';
import { useTeamMutation } from '@/components/clutch/team-ui';
import { markNoticesRead, type Notice } from '@/lib/mlbb-teams';
import { ClutchTheme } from '@/constants/theme';

function category(item: Notice) {
  if (item.type === 'team_application') return 'team';
  if (item.type === 'team_invite') return 'invite';
  if (item.type === 'coach_booking') return 'coach';
  return 'other';
}

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'team', label: 'Team' },
  { id: 'coach', label: 'Coach' },
  { id: 'invite', label: 'Invite' },
  { id: 'other', label: 'Other' },
];

export default function NotificationsScreen() {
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
    if (item.data?.teamId) {
      router.push({ pathname: '/team-details', params: { teamId: item.data.teamId, applicationId: item.data.applicationId } });
    }
  }

  return (
    <View style={styles.container}>
      <ClutchHeader
        title="NOTIFICATIONS"
        showBack={true}
        showSearch={false}
      />

      {/* Filter Chips */}
      <View style={styles.filterSection}>
        <Text style={styles.filterTitle}>Filters</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}>
          {CATEGORIES.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.7}>
                <Text
                  style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={query.loading} onRefresh={() => void query.refresh()} />}>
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
                  name={category(item) === 'team' ? 'people' : 'notifications-outline'}
                  size={20}
                  color={
                    !item.is_read ? ClutchTheme.colors.primaryDark : ClutchTheme.colors.textMuted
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ClutchTheme.colors.background,
  },
  filterSection: {
    backgroundColor: ClutchTheme.colors.card,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: ClutchTheme.colors.cardBorderLight,
  },
  filterTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: ClutchTheme.colors.primaryDark,
    letterSpacing: 1,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    backgroundColor: ClutchTheme.colors.white,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: ClutchTheme.radius.pill,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    ...ClutchTheme.shadows.subtle,
  },
  filterChipActive: {
    backgroundColor: ClutchTheme.colors.primaryDark,
    borderColor: ClutchTheme.colors.primaryDark,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: ClutchTheme.colors.text,
  },
  filterChipTextActive: {
    color: ClutchTheme.colors.white,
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
    color: ClutchTheme.colors.text,
  },
  markReadText: {
    fontSize: 12,
    fontWeight: '700',
    color: ClutchTheme.colors.primaryDark,
  },
  notificationsContainer: {
    gap: 10,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ClutchTheme.colors.white,
    borderRadius: ClutchTheme.radius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
    ...ClutchTheme.shadows.subtle,
  },
  notifCardUnread: {
    backgroundColor: ClutchTheme.colors.primaryLight,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: ClutchTheme.colors.backgroundAlt,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconCircleUnread: {
    backgroundColor: ClutchTheme.colors.white,
    borderWidth: 1.5,
    borderColor: ClutchTheme.colors.cardBorder,
  },
  notifContent: {
    flex: 1,
  },
  notifText: {
    fontSize: 13,
    color: ClutchTheme.colors.textSecondary,
    lineHeight: 18,
    fontWeight: '500',
  },
  notifTextUnread: {
    fontWeight: '700',
    color: ClutchTheme.colors.text,
  },
  timeText: {
    fontSize: 11,
    color: ClutchTheme.colors.textMuted,
    marginTop: 4,
    fontWeight: '600',
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: ClutchTheme.colors.primaryDark,
    marginLeft: 8,
  },
});
