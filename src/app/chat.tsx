import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useLinkingStyles } from '@/components/clutch/linking-styles';
import { TeamButton, TeamPage, useTeamMutation } from '@/components/clutch/team-ui';
import { useClutchTheme } from '@/context/theme-context';
import { useLiveTeams } from '@/hooks/use-live-teams';
import { isNoticeId } from '@/lib/notice-navigation';
import { getSupabase } from '@/lib/supabase';

type Message = { id: string; sender_id: string; recipient_id: string | null; body: string; created_at: string };
const directChanges = [
  { table: 'clutch_messages', filter: 'recipient_id=eq.$user' },
  { table: 'clutch_messages', filter: 'sender_id=eq.$user' },
];

async function inbox(userId: string) {
  const db = getSupabase();
  const { data, error } = await db.from('clutch_messages').select('sender_id,recipient_id')
    .not('recipient_id', 'is', null).order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const peers = Array.from(new Set(data.map((row) => row.sender_id === userId ? row.recipient_id : row.sender_id)));
  if (!peers.length) return [];
  const result = await db.from('profiles').select('id,username,display_name').in('id', peers);
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export default function ChatScreen() {
  const { teamId, peerId } = useLocalSearchParams<{ teamId?: string; peerId?: string }>();
  if (isNoticeId(teamId) || isNoticeId(peerId)) {
    return <Conversation key={teamId ?? peerId} teamId={isNoticeId(teamId) ? teamId : undefined}
      peerId={!isNoticeId(teamId) && isNoticeId(peerId) ? peerId : undefined} />;
  }
  return <Inbox />;
}

function Inbox() {
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const query = useLiveTeams('direct-inbox', inbox, directChanges);
  const [username, setUsername] = useState('');
  const action = useTeamMutation();

  function openPeer(peerId: string) {
    router.push({ pathname: '/chat', params: { peerId } });
  }

  function startChat() {
    void action.run(async () => {
      const name = username.trim();
      if (!name) throw new Error('Enter a player’s exact CLUTCH username.');
      const { data, error } = await getSupabase().from('profiles').select('id').eq('username', name).maybeSingle();
      if (error || !data || data.id === query.userId) throw new Error('No other player found with that username.');
      openPeer(data.id);
    }, '');
  }

  return (
    <TeamPage title="MESSAGES" back loading={query.loading} error={action.error || query.error} refresh={query.refresh}>
      <View style={styles.card}>
        <Text style={styles.label}>New Direct Message</Text>
        <TextInput style={styles.input} accessibilityLabel="CLUTCH username" placeholder="Exact username"
          placeholderTextColor={theme.colors.textMuted} value={username} onChangeText={setUsername}
          autoCapitalize="none" autoCorrect={false} editable={!action.busy} />
        <TeamButton disabled={action.busy} onPress={startChat}>Open Chat</TeamButton>
      </View>
      {!query.loading && !query.error && !query.data?.length && <Text style={styles.description}>No direct messages yet.</Text>}
      {query.data?.map((peer) => <TeamButton key={peer.id} onPress={() => openPeer(peer.id)}>{peer.display_name || peer.username}</TeamButton>)}
    </TeamPage>
  );
}

function Conversation({ teamId, peerId }: { teamId?: string; peerId?: string }) {
  const { theme } = useClutchTheme();
  const styles = useLinkingStyles();
  const [body, setBody] = useState('');
  const load = useCallback(async (userId: string) => {
    const db = getSupabase();
    const list = db.from('clutch_messages').select('id,sender_id,recipient_id,body,created_at')
      .order('created_at', { ascending: false }).limit(100);
    if (teamId) {
      const [team, membership] = await Promise.all([
        db.from('teams').select('name,owner_id').eq('id', teamId).eq('game', 'mlbb').maybeSingle(),
        db.from('team_members').select('id').eq('team_id', teamId).eq('user_id', userId).maybeSingle(),
      ]);
      if (team.error || membership.error || !team.data || (team.data.owner_id !== userId && !membership.data)) {
        throw new Error('This team chat is available to current MLBB team members.');
      }
      const { data, error } = await list.eq('team_id', teamId);
      if (error) throw new Error(error.message);
      const ids = [...new Set((data as Message[]).map(({ sender_id }) => sender_id))];
      const senders = ids.length ? await db.from('profiles').select('id,display_name,username').in('id', ids) : null;
      if (senders?.error) throw new Error(senders.error.message);
      return {
        label: team.data.name, messages: data as Message[],
        names: Object.fromEntries((senders?.data ?? []).map((profile) => [profile.id, profile.display_name || profile.username])),
      };
    }

    if (!peerId || peerId === userId) throw new Error('Choose another player to start a conversation.');
    const [profile, messages] = await Promise.all([
      db.from('profiles').select('username,display_name').eq('id', peerId).maybeSingle(),
      list.or(`and(sender_id.eq.${userId},recipient_id.eq.${peerId}),and(sender_id.eq.${peerId},recipient_id.eq.${userId})`),
    ]);
    if (profile.error || messages.error || !profile.data) throw new Error('This conversation is unavailable.');
    const label = profile.data.display_name || profile.data.username;
    return { label, messages: messages.data as Message[], names: { [peerId]: label } };
  }, [peerId, teamId]);
  const changes = useMemo(() => teamId
    ? [{ table: 'clutch_messages', filter: `team_id=eq.${teamId}` }]
    : directChanges, [teamId]);
  const query = useLiveTeams(teamId ?? peerId ?? '', load, changes);
  const action = useTeamMutation(query.refresh);

  async function send() {
    const text = body.trim();
    if (!text) return;
    const sent = await action.run(async () => {
      const { error } = await getSupabase().rpc('send_clutch_message', { p_body: text, p_recipient: peerId, p_team: teamId });
      if (error) throw new Error(error.message);
    }, '');
    if (sent) setBody('');
  }

  return (
    <TeamPage title={teamId ? 'TEAM CHAT' : 'DIRECT MESSAGE'} back loading={query.loading}
      error={query.error || action.error} refresh={query.refresh}>
      {query.data && (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>{query.data.label}</Text>
            <TextInput style={styles.input} value={body} onChangeText={setBody} maxLength={1000}
              accessibilityLabel="Message" placeholder="Write a message" placeholderTextColor={theme.colors.textMuted}
              editable={!action.busy && !query.error} multiline />
            <TeamButton disabled={action.busy || !body.trim() || !!query.error} onPress={() => void send()}>Send Message</TeamButton>
          </View>
          {!query.data.messages.length && <Text style={styles.description}>No messages yet.</Text>}
          {query.data.messages.map((message) => (
            <View key={message.id} style={styles.card}>
              <Text style={styles.label}>{message.sender_id === query.userId ? 'You' : query.data?.names[message.sender_id] ?? 'Teammate'}</Text>
              <Text style={styles.description}>{message.body}</Text>
              <Text style={styles.description}>{new Date(message.created_at).toLocaleString()}</Text>
            </View>
          ))}
        </>
      )}
    </TeamPage>
  );
}
