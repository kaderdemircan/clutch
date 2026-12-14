# CLUTCH – Supabase Backend Guide

This directory contains database migrations, schemas, and configurations for the **CLUTCH** mobile application.

---

## 🗄️ Database Architecture & Tables

| Table | Description | Key Relations |
|-------|-------------|---------------|
| `profiles` | User profile linked to `auth.users` | `id` -> `auth.users(id)` |
| `game_accounts` | Linked game accounts (MLBB, LoL, Valorant) | `user_id` -> `profiles(id)` |
| `game_matches` | Recent match history (last 5+ matches) | `game_account_id` -> `game_accounts(id)` |
| `teams` | Competitive squads & rosters | `owner_id` -> `profiles(id)` |
| `team_members` | Team roster memberships & roles | `team_id` -> `teams(id)`, `user_id` -> `profiles(id)` |
| `team_applications`| Player applications to join teams | `team_id` -> `teams(id)`, `applicant_id` -> `profiles(id)` |
| `coaches` | Coach listings, rates, rating & game specialty | `user_id` -> `profiles(id)` |
| `coach_bookings` | Coaching sessions booked by players | `coach_id` -> `coaches(id)`, `student_id` -> `profiles(id)` |
| `tournaments` | Tournaments, prize pools & deadlines | `organizer_id` -> `profiles(id)` |
| `tournament_registrations` | Teams registered in tournaments | `tournament_id`, `team_id`, `registered_by` |
| `notifications` | User notifications (invites, matches, system)| `user_id` -> `profiles(id)` |

---

## 🚀 Setup Instructions

### 1. Create a Supabase Project
1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. Click **New Project** and choose a name (e.g. `clutch-prod`) and database password.
3. Select a region close to your target users (e.g., Frankfurt / Central EU).

### 2. Apply Database Migrations
Apply the numbered migrations in order for the current application. The consolidated schema is a legacy baseline.

#### Option A: Supabase Dashboard
1. Open your project on the Supabase Dashboard.
2. In the left navigation, click **SQL Editor**.
3. Click **New Query**.
4. On an existing project, identify the migrations already applied. Run only the missing files from [migrations](./migrations/) in numerical order. On a fresh project, start with migration 001.

#### Option B: Supabase CLI
```bash
# Login to Supabase CLI
npx supabase login

# Link your remote project (find reference ID in Project Settings)
npx supabase link --project-ref your-project-ref

# Push migrations
npx supabase db push
```

### 3. Configure Mobile App Environment Variables
1. Go to your Supabase Project Settings: **Project Settings -> API**.
2. Copy the **Project URL** and the **`anon` `public` key**.
3. Create or update `.env.local` in the project root:
```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-actual-anon-key
```

> ⚠️ **SECURITY WARNING:**
> Never expose your `service_role` key in `.env.local` or frontend code. The `EXPO_PUBLIC_SUPABASE_ANON_KEY` is safe for client applications because all data access is gated by Postgres Row Level Security (RLS) policies.

---

## 🔒 Row Level Security (RLS) Summary

Every table has RLS enabled with strict policies:
- **Tournament reads:** Signed-in users can browse MLBB tournaments and participating team names through the tournament RPCs. Direct table reads are restricted. The RPCs omit organizer and registrant account IDs.
- **Private Data:** `game_accounts`, `game_matches`, `coach_bookings`, `team_applications`, and `notifications` can only be viewed by the owning user or authorized participants.
- **Mutation Guards:** Only owners/creators can update or delete their respective resources.

---

## MLBB tournaments

Apply [migration 017](./migrations/017_mlbb_tournaments.sql) (and after [019](./migrations/019_message_events.sql), apply [020](./migrations/020_tournament_registration_statuses.sql) and [021](./migrations/021_mlbb_tournament_registration_approvals.sql) separately in order) to the app’s Supabase project before releasing the tournament screens. It preserves existing records and restricts tournament reads and writes to authenticated RPCs.

New tournaments accept free team join requests. Owners and captains can send a join request while registration is open and cancel a pending request or withdraw an approved registration before the event starts. Tournament organizers receive join request notifications and can approve or reject pending requests under the same tournament lock used for edits, capacity checks, and withdrawals. Withdrawing frees a spot. Organizers can edit upcoming events, cancel active tournaments, or delete their own tournament and its registrations.

## 📱 Mobile App Supabase Client

The reusable client is initialized in:
`src/lib/supabase.ts`

- Uses `expo-secure-store` for native encrypted credential & session persistence on iOS and Android.
- Provides fallback to `localStorage` on web.
- Includes `isSupabaseConfigured()` helper to gracefully fall back to mock/demo data when credentials are not yet configured.
- Full TypeScript types are available in `src/types/database.ts`.

## Profile photo storage

Apply [migration 010](./migrations/010_profile_avatars.sql) to the existing Supabase project. If the project was initialized in the SQL Editor, run this file there. The bucket is private. Authenticated users can read, upload, and remove files only in their own avatar folder.

## Real MLBB team demonstration

### Supabase setup

1. Apply [migration 008](./migrations/008_manual_game_profiles.sql) and then [migration 009](./migrations/009_mlbb_team_system.sql). Use the SQL Editor for projects originally initialized with `schema.sql`. Apply each unapplied file separately. Use `npx supabase db push` only when the original migrations are tracked by the CLI. Keep RLS enabled.
2. Enable Supabase Auth Email sign-in. If email confirmation is enabled, prepare two different inboxes and confirm both accounts before class. Use different usernames. MLBB linking saves the entered ID, server and optional role and rank through `clutch_mlbb`. This flow uses no game-provider API or verification email.
3. Confirm the `supabase_realtime` publication includes `public.teams`, `public.team_members`, `public.team_applications`, and `public.notifications`. Migration 009 adds these tables when the publication exists. If it was absent, enable the four tables in Supabase Database → Publications and refresh both apps.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` for development. In the Expo project dashboard, set the same two **plain text** variables in the **Preview** environment. Use the project's public client key. The backend role key stays server-side.

### Android preview APK

The `preview` profile uses internal distribution and produces a standalone Android APK. The app needs internet access to Supabase.

1. Log in with `npx eas-cli@latest login`. If the repository has no linked EAS project yet, run `npx eas-cli@latest init` and select the intended Expo account and project.
2. In the EAS **Preview** environment, confirm that `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` both belong to the designated Supabase friend-test project. Confirm that project has the coaching migrations below. Build with `npx eas-cli@latest build --platform android --profile preview` using the existing Android signing credentials.
3. Once the build finishes, verify that its APK downloads without an Expo session. Put the build's install link in the repository README. Open it on an Android phone, install the APK, sign in, and check the coaching flow. Alternatively, run `adb install -r clutch-preview.apk` with the phone connected and USB debugging enabled.

[Expo APK guide](https://docs.expo.dev/build-reference/apk/) · [EAS environment variables](https://docs.expo.dev/eas/environment-variables/) · [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)

### Coaching friend test

Apply [migration 014](./migrations/014_coach_approval.sql) after 011–013 for coach moderation. A new coach submits an application from **Profile**, and the account with the confirmed email configured in migration 014 can review it under **Coach approvals**. Only approved profiles that accept bookings appear in search. Existing listings need review and their reservations are preserved.

Apply [migration 015](./migrations/015_coach_application_notifications.sql) after 014. New submissions appear under **Notifications → Coach** for the administrator. Opening the notification takes the administrator to the **Coach approvals** page. Drafts and resubmissions that are already pending send no duplicate notification.

Apply [migration 016](./migrations/016_revoke_coach_approval.sql) after 015. Admins can open the **Approved** tab under **Coach approvals** and select **Remove approval**. This returns the listing to draft, removes it from coach search and stops new bookings. Existing reservations are preserved.

On the designated **non-production Supabase test project**, apply the earlier migrations through 010, then [011](./migrations/011_coach_booking_status.sql), [012](./migrations/012_secure_coach_bookings.sql), and [013](./migrations/013_self_service_coach_profiles.sql) in order. When using the SQL Editor, run each file separately so the enum change commits before the booking functions are installed. Existing coach listings and bookings are preserved.

Have the player, coach, and an independent tester sign up with distinct CLUTCH test accounts. Each account starts as a player. On the account that will offer coaching, open **Profile → Become a Coach**. Choose the game and save a draft, then enter a specialty, experience in whole years, and a short bio. Select **Start accepting bookings**. The **Coach** label comes from a published profile. Each account can have one listing per game and can continue to use its teams, linked games, and avatar. New listings offer free sessions. Existing paid rates remain visible and paid bookings are disabled.

1. On the player account, open **Find a Coach**, choose the listing, pick a future local date and time, and send an optional note. Confirm **My requests** shows **Pending**. A second submission for the same coach and start time returns the existing active request.
2. On the coach account, open **Find a Coach → Incoming**. Approve a request and reject another. Refresh **My requests** on the player account and verify **Confirmed** and **Rejected**. Cancel a pending or future confirmed request from the player account and verify both accounts see **Cancelled**.
3. Have the independent tester confirm they cannot read or change either account's booking. Then have that tester submit a separate request that overlaps a confirmed session. The coach must be able to approve at most one overlapping session, even across different game listings for that coach.
4. On the coach account, select **Pause bookings**. Verify the listing is removed from **Find a Coach**, existing bookings remain visible to both participants, and new requests are rejected. Select **Resume bookings** to list it again.

### Cross-platform rehearsal

Use the designated non-production Supabase test project on both phones. The Android `preview` profile and future iOS `testflight` profile use the same EAS **Preview** environment. Expo Go gets its two public Supabase settings from the development machine's `.env.local`. Use identical URL and public key values in both places. Restart Metro after editing `.env.local` and rebuild the APK after editing EAS variables. Keep service-role keys and email service credentials in Supabase only.

**iPhone, same network.** Install Expo Go from the App Store and check that it supports the project's SDK 58. In the repository, run `npm ci` if dependencies have yet to be installed, then run `npx expo start --go`. Open the QR code with the iPhone Camera and continue in Expo Go. If prompted for local network access, allow it for the LAN test.

**iPhone, remote.** Run `npx expo start --go --tunnel ngrok` and share the QR code or Expo project link from the terminal with your testers. The default `npx expo start --go --tunnel` uses Expo’s signed tunnel. Use it after signing in on the development machine with `npx expo login`. Keep that process running and the development computer awake. When the tunnel restarts, share the new link. The tunnel carries the Expo Go bundle. Login, team data, and Realtime connect directly to Supabase from both phones. Android testers can instead use the installed standalone APK while Metro is stopped. Expo Go testing requires no paid Apple Developer membership. [Expo CLI tunnel guide](https://docs.expo.dev/more/expo-cli/) · [Expo Go installation](https://expo.dev/go)

**Auth and permissions.** Each friend signs in with their own account. CLUTCH stores the native session in SecureStore. Configure email redirects before testing confirmation or password recovery in a preview build. See [Authentication setup](#authentication-setup).

**MLBB launcher.** On iPhone, use the home screen or the App Store listing to open MLBB. Android preview builds contain Android's package visibility entries for the global and US MLBB packages. If Expo Go falls back to the store, switch to the game manually and return to CLUTCH. The team workflow uses in-app Realtime notifications and needs no push permissions. [Expo IntentLauncher](https://docs.expo.dev/versions/v58.0.0/sdk/intent-launcher/)

**Optional later: TestFlight.** The `testflight` build profile uses App Store distribution and increments the internal build number. The iOS bundle identifier is `com.kaderdemircan.clutch`. After obtaining Apple Developer Program access and creating the matching App Store Connect app, run `npx eas-cli@latest build --platform ios --profile testflight`, then `npx eas-cli@latest submit --platform ios` and select that build. Use App Store Connect to add testers once the build is processed. External TestFlight distribution can require beta review. [EAS iOS submission guide](https://docs.expo.dev/submit/ios/) · [Apple TestFlight](https://developer.apple.com/testflight/)

### Two-phone presentation checklist

1. Use two separate CLUTCH accounts, one on the Android APK and one on iPhone Expo Go. Save a different MLBB ID on each phone in the format `123456789 (1234)`. Add a rank and role to demonstrate the owner's applicant view.
2. On A, open **Teams → Create Team**, set the capacity to two including the owner, and leave recruitment open. On B, search for the team and open it. Send an application with a role and message.
3. On A, open the new bell notification. Approve from **Incoming Applications**. On B, open the acceptance notification and confirm **My Team** shows the membership, counted as the second member.
4. Restart both apps and check the signed-in sessions, profiles, application state, roster, and unread/read notifications. Rotate the owner and applicant roles so both platforms exercise creation, approvals, and rejection. Check iPhone home-indicator spacing, the team form keyboard, and navigating back from a notification. Pull down to refresh if a device reconnects after a network interruption.
5. In a separate round, cancel and reapply, then reject from A. Use a full or closed team and try applying again. Briefly disable internet on one phone and check that pending actions show an error and can be retried.

The existing LoL and Valorant game selection and demo screens remain available. MLBB team roles are selectable, and team minimum rank is shown to applicants as a self-reported requirement.

## Optional email verification backend (paused)

### Supabase and Resend

1. Apply [migration 008](./migrations/008_manual_game_profiles.sql) after migrations 001–007. If you initialized the database with `schema.sql`, run migration 008 separately in the SQL Editor. If the earlier migrations are tracked by the CLI, run `npx supabase db push` in the linked project.
2. Verify a sender domain in Resend and create a sending key. Set these secrets on the Supabase project:
   - `RESEND_API_KEY` is the Resend sending API key.
   - `GAME_LINK_VERIFICATION_FROM` is a sender on the verified domain, such as `CLUTCH <verify@example.com>`.
   - `GAME_LINK_CODE_SECRET` is a persistent random secret. Generate it with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Deploy with `npx supabase functions deploy game-profile --project-ref YOUR_PROJECT_REF --no-verify-jwt`. The function authenticates the CLUTCH access token directly with Supabase Auth and uses the built-in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` server-side.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` for the same project. Keep existing Supabase Auth SMTP and login settings for CLUTCH registration and sign-in. The game verification emails use the Resend sender independently.

The code expires in 10 minutes and accepts up to five incorrect guesses. Resending replaces the previous code and is available after 60 seconds. Send limits apply across games per CLUTCH account and destination. Existing unverified demo rows can be replaced by completing the game linking form.

### Optional Riot development API

This version uses manually entered League of Legends and Valorant profiles. A future private LoL prototype can obtain a development key from the Riot Developer Portal, store it only as a backend secret, and use the official Account-V1 Riot ID to PUUID lookup plus the appropriate official Summoner, League, and Match APIs. Development keys expire every 24 hours. Review Riot's product registration and key restrictions before sharing a prototype. Keep the manual profile usable when requests fail, and treat API records as game data. League of Legends and Valorant linking, including the classroom demonstration, run without a Riot key. [Riot key rules](https://developer.riotgames.com/docs/portal#web-apis_api-keys) · [League of Legends API guidance](https://developer.riotgames.com/docs/lol) · [Valorant API guidance](https://developer.riotgames.com/docs/valorant)

### Phone and classroom walkthrough

1. Run `npx expo start` and scan the QR code in SDK 58 Expo Go. Sign up or sign in using a normal CLUTCH account. If the classroom Wi-Fi blocks local devices, use `npx expo start --go --tunnel ngrok`.
2. Open **Link Game**, select MLBB, and enter a draft. Tap **Open Mobile Legends**, then return and show that CLUTCH kept the draft. Android uses Expo's package launcher. If Expo Go cannot see the installed game, use Google Play or the home screen. A CLUTCH Android build adds package visibility. On iOS, use the home screen or **Open** from the official App Store listing if available.
3. Send a verification code. Show the masked destination, countdown, and an incorrect attempt. Paste the real inbox code, confirm the connection, and open **Game Profiles**.
4. Add League of Legends and Valorant using their forms. To rehearse all three in quick succession, plan for the per-account 60-second cooldown and use inboxes that you control. Show **Email Verified**, **Manually linked**, and **Game ownership unverified**.
5. Restart the app, switch between saved game profiles, edit one and verify the email again, then disconnect it. Show that the other profiles and the CLUTCH login remain active. The home screen shows the five original MLBB demonstration matches.
6. Before class, confirm the Resend sender reaches your inbox, test resending after a minute, test an expired code after ten minutes, and try sending with the phone offline to verify the error state.

[Supabase Edge Function email example](https://supabase.com/docs/guides/functions/examples/send-emails) · [Expo IntentLauncher reference](https://docs.expo.dev/versions/v58.0.0/sdk/intent-launcher/)


## Authentication setup

In Supabase **Authentication → URL Configuration**, keep the project’s Site URL pointed to its reachable web origin. Add these exact native redirect URLs under **Redirect URLs**:

- `clutch://auth-callback?flow=confirmation`
- `clutch://auth-callback?flow=recovery`

For web, add the same callback path and query values under each trusted deployment origin, for example `https://YOUR-APP-HOST/auth-callback?flow=recovery`. Use the actual web origin and port for local testing. The `clutch` scheme is already declared in `app.json`. Use a preview or development build to test the native callback.

Keep the Supabase confirmation and recovery email templates linked to `{{ .ConfirmationURL }}`. For external test users, configure custom SMTP in Supabase so the project can send to their addresses. The app uses PKCE. Request the email and open the link in the same CLUTCH installation or web browser profile. A password reset link opens the new-password form. CLUTCH returns the player to sign-in after the password is saved.

### Enabling Google and Discord later

| Provider | Credentials | Redirect to register with the provider |
| --- | --- | --- |
| Google | OAuth 2.0 Web application Client ID and Client Secret. Configure the Google consent screen and test users when applicable. | Authorized redirect URI `https://<project-ref>.supabase.co/auth/v1/callback` |
| Discord | OAuth2 Client ID and Client Secret from the Discord Developer Portal. | OAuth2 redirect `https://<project-ref>.supabase.co/auth/v1/callback` |

1. Copy the exact callback URL shown for each provider in **Supabase → Authentication → Sign In / Providers**. Use that URL in the provider portal, including the project's custom auth domain if applicable.
2. Enable each provider in Supabase and enter its own Client ID and Client Secret there. Keep secrets out of the app, Expo public environment variables, and Git.
3. In the future OAuth implementation, register a separate app return route such as `clutch://oauth-callback` in the Supabase redirect allowlist and add the corresponding Expo Router screen. For web, allow the equivalent HTTPS return URL. Pass the app return URL as Supabase's `redirectTo`, complete the PKCE code exchange on that route, and test both providers on an installed build before enabling the buttons.

[Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Mobile deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking) · [Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google) · [Discord setup](https://supabase.com/docs/guides/auth/social-login/auth-discord) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Device push notifications

CLUTCH keeps the existing in-app inbox. Migration **018** adds private device registrations, account-wide push preferences and the delivery queue. Migration **019** adds private direct messages and MLBB team chat. A player can start a direct conversation from **Notifications → Messages** or open **Team Chat** from a team they belong to.

### Supabase and scheduled delivery

1. Apply migrations through [021](./migrations/021_mlbb_tournament_registration_approvals.sql) in order to the intended Supabase project. When using the SQL Editor, run [020](./migrations/020_tournament_registration_statuses.sql) separately before [021](./migrations/021_mlbb_tournament_registration_approvals.sql) so the new enum values commit first. In an existing project, apply only missing migrations.
2. Generate a random worker secret, for example with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. In **Supabase → Edge Functions → Secrets**, set `PUSH_WORKER_SECRET` to that value. Keep the built-in `SUPABASE_SERVICE_ROLE_KEY` in Edge Functions. If **Enhanced Push Security** is enabled in the Expo project, create an Expo access token and set it as `EXPO_ACCESS_TOKEN` in the same secret store.
3. Deploy the worker with `npx supabase functions deploy push-delivery --project-ref YOUR_PROJECT_REF`. Leave JWT verification enabled. The function requires the project’s legacy anon JWT at the gateway and a dedicated worker secret in the `x-clutch-worker-secret` header.
4. Enable `pg_cron` and `pg_net` in Supabase. In **Vault**, create secrets named `clutch_push_worker_secret` (the same secret from step 2) and `clutch_push_project_url` (the project base URL, with no trailing slash), as well as `clutch_push_gateway_jwt` (the project’s legacy anon JWT). Run the SQL below once to schedule delivery every minute.

```sql
select cron.schedule('clutch-expo-push', '* * * * *', $cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'clutch_push_project_url')
      || '/functions/v1/push-delivery',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'clutch_push_gateway_jwt'),
      'x-clutch-worker-secret',
        (select decrypted_secret from vault.decrypted_secrets where name = 'clutch_push_worker_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$cron$);
```

Pending sends and Expo receipts are processed independently of the app. The worker checks tickets, polls Expo receipts starting 15 minutes after acceptance, retries temporary errors with backoff, removes devices reported as unregistered, and expires installation registrations after 90 days without a refresh. Push transport is at least once. A retry after an ambiguous network error can repeat an alert. OS-visible push text is generic, and tapping fetches the signed-in player’s own notice before opening its destination.

### Build and verify on a physical device

- **Android.** In Firebase, register the Android package `com.kaderdemircan.clutch`. Download the Firebase client file `google-services.json`. In the existing Expo project, set `GOOGLE_SERVICES_JSON` as a **file** environment variable for the **preview** environment. Upload the separate Firebase **FCM v1 service-account credential** through `npx eas-cli@latest credentials --platform android` under push notifications. The service-account JSON belongs in Expo credentials. Run `npx eas-cli@latest build --platform android --profile preview` and install that new APK. The EAS project ID is `4e984f0c-c271-4664-aa4f-23b28edf118f`.
- **iOS.** Enable the Push Notifications capability for `com.kaderdemircan.clutch` in your Apple Developer account. Configure or generate its APNs push key with `npx eas-cli@latest credentials --platform ios`. Build with `npx eas-cli@latest build --platform ios --profile testflight`, then upload that build with `npx eas-cli@latest submit --platform ios --latest`. In App Store Connect, add the processed build to your TestFlight tester group and install it from TestFlight.
- **Device test.** Sign in on physical devices with separate sender and recipient accounts. On the recipient, open **Profile → Settings → Push Notifications** and allow the OS permission. Generate a team application, message, and tournament update. Verify the foreground banner, receipt while the app is backgrounded or closed, and the screen opened by tapping each alert. Confirm that the sender receives no copy. Repeat with a category disabled and after signing out. Check the scheduled function logs for send and receipt processing.

The native notification module requires a new app binary. Web and existing Android APKs continue to use the in-app inbox.

[Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) · [Android FCM credentials](https://docs.expo.dev/push-notifications/fcm-credentials/) · [Expo tickets and receipts](https://docs.expo.dev/push-notifications/sending-notifications/) · [Supabase scheduled Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)
