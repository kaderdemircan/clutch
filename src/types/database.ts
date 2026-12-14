// ============================================================
// CLUTCH – Supabase / PostgreSQL Database Type Definitions
// ============================================================
// Matches the Supabase schema and migrations in supabase/migrations/
// Compatible with @supabase/supabase-js v2 GenericSchema
// ============================================================

export type SupportedGame = 'mlbb' | 'lol' | 'valorant';

export type TeamRole = 'owner' | 'captain' | 'member' | 'substitute';
export type ApplicationStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected';
export type TournamentStatus = 'upcoming' | 'registration_open' | 'in_progress' | 'completed' | 'cancelled';
export type RegistrationStatus = 'pending' | 'registered' | 'checked_in' | 'eliminated' | 'rejected' | 'withdrawn';
export type NotificationType =
  | 'team_invite'
  | 'team_application'
  | 'match_result'
  | 'tournament_update'
  | 'direct_message'
  | 'team_message'
  | 'coach_booking'
  | 'system';

// ---------------------------------------------------------------------------
// Row types – one per table
// ---------------------------------------------------------------------------

export interface ProfileRow {
  id: string; // references auth.users(id)
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  country: string | null;
  primary_game: SupportedGame | null;
  created_at: string;
  updated_at: string;
}

export interface GameAccountRow {
  id: string;
  user_id: string;
  game: SupportedGame;
  game_tag: string;
  game_email: string | null;
  player_id: string | null;
  tagline: string | null;
  preferred_agent: string | null;
  data_source: string | null;
  connected_at: string | null;
  server_id: string | null;
  preferred_role: string | null;
  email_verified_at: string | null;
  region: string | null;
  rank: string | null;
  is_verified: boolean;
  last_synced_at: string | null;
  favorite_characters: string[];
  stats: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface GameMatchRow {
  id: string;
  game_account_id: string;
  hero_or_agent: string;
  result: 'VICTORY' | 'DEFEAT';
  kda: string;
  role_or_position: string;
  is_mvp: boolean;
  score_or_rating: string | null;
  stat_extra: string | null;
  played_at: string;
  created_at: string;
}

export interface TeamRow {
  id: string;
  name: string;
  tag: string;
  game: SupportedGame;
  logo_url: string | null;
  description: string | null;
  region: string | null;
  is_recruiting: boolean;
  required_roles: string[];
  minimum_rank: string | null;
  max_members: number;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface TeamMemberRow {
  id: string;
  team_id: string;
  user_id: string;
  role: TeamRole;
  player_role: string | null;
  joined_at: string;
}

export interface TeamApplicationRow {
  id: string;
  team_id: string;
  applicant_id: string;
  message: string | null;
  status: ApplicationStatus;
  preferred_role: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoachRow {
  id: string;
  user_id: string;
  game: SupportedGame;
  rank: string | null;
  experience_years: number | null;
  specialty: string | null;
  hourly_rate: number | null;
  currency: string;
  bio: string | null;
  rating: number;
  total_sessions: number;
  is_available: boolean;
  published_at: string | null;
  review_requested_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoachBookingRow {
  id: string;
  coach_id: string;
  student_id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: BookingStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TournamentRow {
  id: string;
  name: string;
  game: SupportedGame;
  description: string | null;
  prize_pool: string | null;
  max_teams: number;
  registration_deadline: string | null;
  start_date: string;
  end_date: string | null;
  status: TournamentStatus;
  organizer_id: string;
  rules_url: string | null;
  created_at: string;
  updated_at: string;
}

export type MlbbTournament = Pick<TournamentRow,
  'id' | 'name' | 'description' | 'prize_pool' | 'max_teams' | 'registration_deadline' |
  'start_date' | 'end_date' | 'status' | 'rules_url'> & {
  organizer: string;
  is_organizer: boolean;
  registered_count: number;
  pending_count: number;
};

export type TournamentTeam = {
  id: string;
  name: string;
  is_registered: boolean;
  can_manage: boolean;
  registration_status: RegistrationStatus | null;
  member_count: number;
  requested_at: string | null;
};

export interface TournamentRegistrationRow {
  id: string;
  tournament_id: string;
  team_id: string;
  registered_by: string;
  status: RegistrationStatus;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Insert types
// ---------------------------------------------------------------------------

export interface ProfileInsert {
  id: string;
  username: string;
  display_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  country?: string | null;
  primary_game?: SupportedGame | null;
  created_at?: string;
  updated_at?: string;
}

export interface GameAccountInsert {
  id?: string;
  user_id: string;
  game: SupportedGame;
  game_tag: string;
  game_email?: string | null;
  player_id?: string | null;
  tagline?: string | null;
  preferred_agent?: string | null;
  data_source?: string | null;
  connected_at?: string | null;
  server_id?: string | null;
  preferred_role?: string | null;
  email_verified_at?: string | null;
  region?: string | null;
  rank?: string | null;
  is_verified?: boolean;
  last_synced_at?: string | null;
  favorite_characters?: string[];
  stats?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

export interface GameMatchInsert {
  id?: string;
  game_account_id: string;
  hero_or_agent: string;
  result: 'VICTORY' | 'DEFEAT';
  kda: string;
  role_or_position: string;
  is_mvp?: boolean;
  score_or_rating?: string | null;
  stat_extra?: string | null;
  played_at?: string;
  created_at?: string;
}

export interface TeamInsert {
  id?: string;
  name: string;
  tag: string;
  game: SupportedGame;
  logo_url?: string | null;
  description?: string | null;
  region?: string | null;
  is_recruiting?: boolean;
  required_roles?: string[];
  minimum_rank?: string | null;
  max_members?: number;
  owner_id: string;
  created_at?: string;
  updated_at?: string;
}

export interface TeamMemberInsert {
  id?: string;
  team_id: string;
  user_id: string;
  role?: TeamRole;
  player_role?: string | null;
  joined_at?: string;
}

export interface TeamApplicationInsert {
  id?: string;
  team_id: string;
  applicant_id: string;
  message?: string | null;
  status?: ApplicationStatus;
  preferred_role?: string | null;
  reviewed_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CoachInsert {
  id?: string;
  user_id: string;
  game: SupportedGame;
  rank?: string | null;
  experience_years?: number | null;
  specialty?: string | null;
  hourly_rate?: number | null;
  currency?: string;
  bio?: string | null;
  rating?: number;
  total_sessions?: number;
  is_available?: boolean;
  published_at?: string | null;
  review_requested_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface CoachBookingInsert {
  id?: string;
  coach_id: string;
  student_id: string;
  scheduled_at: string;
  duration_minutes?: number;
  status?: BookingStatus;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TournamentInsert {
  id?: string;
  name: string;
  game: SupportedGame;
  description?: string | null;
  prize_pool?: string | null;
  max_teams?: number;
  registration_deadline?: string | null;
  start_date: string;
  end_date?: string | null;
  status?: TournamentStatus;
  organizer_id: string;
  rules_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TournamentRegistrationInsert {
  id?: string;
  tournament_id: string;
  team_id: string;
  registered_by: string;
  status?: RegistrationStatus;
  created_at?: string;
}

export interface NotificationInsert {
  id?: string;
  user_id: string;
  type?: NotificationType;
  title: string;
  body?: string | null;
  data?: Record<string, unknown> | null;
  is_read?: boolean;
  created_at?: string;
}

export interface GenericRelationship {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
}

// ---------------------------------------------------------------------------
// Supabase Database helper type (used by createClient<Database>)
// ---------------------------------------------------------------------------

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: ProfileInsert;
        Update: Partial<ProfileInsert>;
        Relationships: GenericRelationship[];
      };
      game_accounts: {
        Row: GameAccountRow;
        Insert: GameAccountInsert;
        Update: Partial<GameAccountInsert>;
        Relationships: GenericRelationship[];
      };
      game_matches: {
        Row: GameMatchRow;
        Insert: GameMatchInsert;
        Update: Partial<GameMatchInsert>;
        Relationships: GenericRelationship[];
      };
      teams: {
        Row: TeamRow;
        Insert: TeamInsert;
        Update: Partial<TeamInsert>;
        Relationships: GenericRelationship[];
      };
      team_members: {
        Row: TeamMemberRow;
        Insert: TeamMemberInsert;
        Update: Partial<TeamMemberInsert>;
        Relationships: GenericRelationship[];
      };
      team_applications: {
        Row: TeamApplicationRow;
        Insert: TeamApplicationInsert;
        Update: Partial<TeamApplicationInsert>;
        Relationships: GenericRelationship[];
      };
      coaches: {
        Row: CoachRow;
        Insert: CoachInsert;
        Update: Partial<CoachInsert>;
        Relationships: GenericRelationship[];
      };
      coach_bookings: {
        Row: CoachBookingRow;
        Insert: CoachBookingInsert;
        Update: Partial<CoachBookingInsert>;
        Relationships: GenericRelationship[];
      };
      tournaments: {
        Row: TournamentRow;
        Insert: TournamentInsert;
        Update: Partial<TournamentInsert>;
        Relationships: GenericRelationship[];
      };
      tournament_registrations: {
        Row: TournamentRegistrationRow;
        Insert: TournamentRegistrationInsert;
        Update: Partial<TournamentRegistrationInsert>;
        Relationships: GenericRelationship[];
      };
      notifications: {
        Row: NotificationRow;
        Insert: NotificationInsert;
        Update: Partial<NotificationInsert>;
        Relationships: GenericRelationship[];
      };
    };
    Views: Record<string, never>;
    Functions: {
      list_mlbb_tournaments: { Args: { p_id?: string }; Returns: MlbbTournament[] };
      mlbb_tournament_teams: { Args: { p_id: string }; Returns: TournamentTeam[] };
      manage_mlbb_tournament: {
        Args: { p_action: 'create' | 'edit' | 'cancel' | 'delete'; p_id?: string; p_form?: Record<string, unknown> };
        Returns: string;
      };
      set_mlbb_tournament_registration: {
        Args: { p_id: string; p_team_id: string; p_register: boolean };
        Returns: undefined;
      };
      review_mlbb_tournament_registration: {
        Args: { p_id: string; p_team_id: string; p_approve: boolean };
        Returns: undefined;
      };
      is_coach_admin: { Args: Record<string, never>; Returns: boolean };
      revoke_coach_approval: {
        Args: { p_id: string; p_published_at: string };
        Returns: CoachRow;
      };
      review_coach_profile: {
        Args: { p_id: string; p_requested_at: string; p_approve: boolean };
        Returns: CoachRow;
      };
      save_coach_profile: {
        Args: {
          p_game: SupportedGame;
          p_specialty: string | null;
          p_experience_years: number | null;
          p_bio: string | null;
          p_publish?: boolean;
        };
        Returns: CoachRow;
      };
      pause_coach_bookings: {
        Args: { p_game: SupportedGame };
        Returns: CoachRow;
      };
      request_coach_booking: {
        Args: { p_coach_id: string; p_scheduled_at: string; p_notes?: string | null };
        Returns: CoachBookingRow;
      };
      respond_to_coach_booking: {
        Args: { p_booking_id: string; p_action: 'confirm' | 'reject' | 'cancel' };
        Returns: CoachBookingRow;
      };
    };
    Enums: {
      supported_game: SupportedGame;
      team_role: TeamRole;
      application_status: ApplicationStatus;
      booking_status: BookingStatus;
      tournament_status: TournamentStatus;
      registration_status: RegistrationStatus;
      notification_type: NotificationType;
    };
  };
}
