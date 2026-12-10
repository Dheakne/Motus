# AGENTS.md

## Project Overview

**Motus** is a mental wellness mobile application built with React Native and Expo, developed as a college project (never published to the stores). It offers guided audio sessions (meditation, sleep, focus) organized by category, weekly challenges/exercises with daily check-ins, a mascot onboarding (Tutus), and a premium subscription. The app is in Portuguese (pt-BR).

The repository has three parts:

- **App** (root, `src/`) - Expo / React Native mobile app
- **Backend** (`backend/`) - Express API on Render, using Supabase with the service role key
- **Admin panel** (`admin/`) - Vite + React + TypeScript web dashboard

## Tech Stack

### App
- **Framework**: Expo SDK 54 (React Native 0.81, React 19.1), new architecture enabled, React Compiler experiment on
- **Language**: JavaScript (some TypeScript config; `tsconfig.json` excludes `admin/`)
- **Navigation**: React Navigation native stack (`src/navigation/AppNavigator.js`). No Expo Router
- **Backend/Database**: Supabase (auth + PostgreSQL) accessed directly, plus the Motus backend API
- **Styling**: React Native `StyleSheet.create()`, `expo-linear-gradient`, `expo-blur`
- **Fonts**: Whyte (Regular, Bold, Medium), loaded with `useFonts` in `AppNavigator.js`
- **Audio**: `expo-av` (deprecated since SDK 54, removed in SDK 55; migration to `expo-audio` pending)
- **Animations**: React Native Reanimated v4, Gesture Handler
- **Other**: `react-native-chart-kit`, `react-native-svg`, `@react-native-community/slider`, `expo-web-browser` (Stripe checkout), AsyncStorage

### Backend (`backend/`)
- Express 4, Joi validation, helmet, express-rate-limit, pino logging, Stripe SDK
- Deployed on Render (free tier, sleeps when idle: the first request after a while can take 30-60s)

### Admin panel (`admin/`)
- Vite + React + TypeScript, deployed as a Static Site on Render

## Project Structure

- **src/App.js** - Entry point (`package.json` `main`); registers `NavigationContainer` + `AppNavigator`
- **src/navigation/AppNavigator.js** - Single native stack with all screens; initial route is `Splash` (or `ResetPassword` on a recovery link, or `Home` when `EXPO_PUBLIC_SKIP_AUTH=true`)
- **src/screens/** - Splash, Login, SignUp, ForgotPassword, ResetPassword, Home, Category, AudioPlayer, Challenges, ExerciseList, Mascot, Plans, EditProfile, ReportProblem, Privacy, Terms
- **src/components/** - DrawerMenu, Icons, SpaceBackground, WeeklyProgressCard
- **src/hooks/** - `usePremium` (premium gating), `useWeeklyChallenge` (weekly challenge progress)
- **src/api/** - Backend client: `api.js` (fetch wrapper using `EXPO_PUBLIC_API_URL`), `authApi`, `billingApi`, `exerciseApi`, `sessionApi`
- **src/services/supabase.js** - Supabase client
- **src/utils/** - Pure helpers (audio time format, dates, week start, day columns, password-recovery detection)
- **__tests__/** - Jest tests for `src/utils`
- **assets/** - Fonts and images (icon, splash, Android adaptive icons)
- **backend/** - `server.js`, `src/{config,controllers,middleware,routes,services,utils,validators}`, `migrations/`, `scripts/`, `tests/`
- **admin/** - Admin panel (see `admin/README.md`)

## Key Architecture Decisions

### Data Flow & State Management

- **No Redux/Zustand/Context** - local `useState` per screen; shared logic lives in custom hooks (`usePremium`, `useWeeklyChallenge`)
- **Two data paths in the app**:
  1. **Supabase directly** (`supabase.from(...)`) for reads/writes protected by RLS (profiles, categories, sessions list, challenge progress, reports)
  2. **Backend API** (`src/api/*`) for anything that needs the service role or secrets: auth, premium status, Stripe billing, premium audio URLs, marking today's challenge check-in (`/api/exercises/progress/mark-today`)
- Backend access token is stored in AsyncStorage (`access_token`, `user_profile`) by `authApi.js`
- Some screens refetch on focus with `useFocusEffect` (Home, Plans, `usePremium`) where data can change elsewhere

### Authentication

1. `SplashScreen` → `LoginScreen`
2. Login/sign-up go through the backend (`/api/auth`), which returns Supabase tokens; the app stores them and sets the Supabase session
3. Password recovery: `ForgotPasswordScreen` calls `supabase.auth.resetPasswordForEmail`; the recovery link opens `ResetPasswordScreen` (detected by `src/utils/recoveryDetect.js`)
4. Profile data in `user_profiles`, including LGPD consent columns

### Premium & Payments

- **Stripe in test mode** (college project, never published to the stores — no real charges, no App Store/Play in-app purchase)
- Plans: monthly R$ 13,00 and annual R$ 104,90; created in Stripe by `backend/scripts/stripe-setup.js` (`npm run stripe:setup`), looked up by `lookup_key`
- **Only the backend writes `user_profiles.is_premium`** (`premiumService.syncUserPremium`); it is derived from `premium_subscriptions` (premium = any row with status `active`, source `stripe` or `admin`). A DB trigger (migration 007) rejects app-side changes to `is_premium`
- App: `PlansScreen` (checkout via expo-web-browser), `usePremium` hook for gating, `src/api/billingApi.js`
- Gating: weekly challenges with `is_free = false` (also enforced by a DB trigger) and sessions with `is_premium = true` (audio URL fetched through `GET /api/sessions/:id`)
- Full details, setup and admin-panel contract: PLANO_PREMIUM.md

### Reminders (local notifications)

- `expo-notifications`, local only (no push). Works in Expo Go and in the APK
- Settings live in the account (`user_reminders`); `src/services/reminders.js` schedules them on the device as weekly triggers (one per day of the week)
- `RemindersScreen` (drawer → "Lembretes"): up to 5 reminders, permission asked only when the user saves an active reminder (RNE-014)
- `HomeScreen` reschedules on mount (login on a new device) and opens the reminder's screen when a notification is tapped; signing out cancels all scheduled reminders
- Pure rules (texts, days, validation, tap target) in `src/utils/reminders.js`, covered by tests

### Admin Panel

- Never touches the database directly: uses Supabase only for login (anon key) and for uploading audio through a signed URL issued by the backend. All data comes from `/api/admin/*`
- Access controlled by the `admin_users` table (roles `admin` / `superadmin`); every change is recorded in `admin_audit_log`
- Deactivating a session or challenge (`is_active = false`) hides it from the app without deleting history, so app queries for content must filter `is_active = true`
- Details: `admin/README.md`, `PLANO_ADMIN.md`, deploy steps in `DEPLOY_ADMIN.md`

### Backend API Routes

Mounted in `backend/server.js`: `/api/auth`, `/api/exercises`, `/api/sessions`, `/api/premium`, `/api/billing`, `/api/webhooks` (Stripe), `/api/admin` (admin panel).

## Environment Variables

`.env` files are gitignored; never commit them.

- **App** (root `.env`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`, optional `EXPO_PUBLIC_SKIP_AUTH`. `EXPO_PUBLIC_*` values are bundled into the app, so only public values go there
- **Backend**: see `backend/.env.example` (service role key, JWT secret, storage bucket, CORS origins) and `backend/src/config/env.js` (also reads `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, missing from the example)
- **Admin**: see `admin/.env.example` (`VITE_*`, anon key only)

## Development Commands

```bash
# App (root)
npm install
npm start                 # Expo dev server (QR code for Expo Go)
npm run android | ios | web
npm run lint              # ESLint (ignores admin/)
npm test                  # Jest (__tests__/)

# Backend
cd backend && npm install
npm run dev               # nodemon on port 3000
npm test

# Admin panel
cd admin && npm install
npm run dev               # http://localhost:5173
npm run build
```

## Supabase Data Model

Main tables:

- **user_profiles** - User metadata, `is_premium`, LGPD consent
- **categories** - Content categories shown on Home
- **sessions** - Audio sessions (`is_premium`, `is_active`, `category_id`)
- **user_sessions** - Completed audio sessions per user (migration 009)
- **weekly_challenges** - Weekly challenges/exercises (`is_free`)
- **user_challenge_progress** - Per-user weekly check-ins
- **reports** - Bug reports and suggestions sent from the app (`status`: open / in_progress / resolved)
- **user_reminders** - User-configured reminders (RF-008): kind (`category` + `category_id`, or `exercise`), hour, minute, days (0 = Sunday), enabled. Max 5 per user (DB trigger); migration 012
- **premium_subscriptions** - Premium history (Stripe and admin grants); source of `user_profiles.is_premium`
- **admin_users**, **admin_audit_log** - Admin panel access and audit trail (RLS with no policies: backend only)

Schema changes live in `backend/migrations/` and are run manually, in order, in the Supabase SQL Editor (see `backend/migrations/README.md`).

## Common Code Patterns

### Screen Template

```javascript
export default function ScreenName({ route, navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const { data, error } = await supabase
        .from("tableName")
        .select("*")
        .eq("user_id", userId);
      if (data) setData(data);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <ActivityIndicator />;
  // Render UI with data
}
```

### Styling

All components use `StyleSheet.create()` at the bottom of the file.

### Navigation

- **Push screen**: `navigation.navigate("ScreenName", { params })`
- **Reset stack** (logout): `navigation.reset({ index: 0, routes: [{ name: "Login" }] })`
- **Pass data**: via `route.params`

### Comments

Code comments are written in Portuguese (pt-BR).
