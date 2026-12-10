# RideNest

A cross-platform Expo mobile and web application with [Clerk](https://clerk.com) authentication, Expo Router file-based navigation, and TypeScript.

## Features

- **Combined Sign-In & Sign-Up**: Email + password authentication with automatic sign-up handoff and email verification codes (`useSignIn` / `useSignUp`).
- **Password Reset**: Self-service forgot-password flow using email verification codes.
- **Google OAuth**: Browser-based Google sign-in via `useSSO()` (`expo-auth-session` + `expo-web-browser`).
- **Protected Routes**: Expo Router route groups (`(auth)` and `(home)`) guarded by Clerk session state (`useAuth`).
- **Persistent Sessions**: Encrypted native token caching backed by `expo-secure-store` (`@clerk/expo/token-cache`).
- **Cross-Platform**: Runs in **Expo Go**, **Web**, and **development builds** (iOS & Android), with automatic light/dark theme support.

## Tech Stack

- **Framework**: [Expo](https://expo.dev) (SDK 58) & [Expo Router](https://docs.expo.dev/router/introduction)
- **Authentication**: [Clerk](https://clerk.com/docs/expo/getting-started/quickstart) (`@clerk/expo`)
- **Language**: TypeScript (strict mode)
- **UI & Runtime**: React Native, React 19, `expo-secure-store`, `expo-image`, `expo-symbols`

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root (ignored by git) and add your Clerk Publishable Key from **Clerk Dashboard → API keys**:

```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
```

> Make sure **Native API** is enabled in your Clerk Dashboard under **Native applications** for mobile builds and Expo Go.

### 3. Run the app

```bash
npx expo start
```

From the Expo CLI menu you can open the app in:
- **Expo Go** (scan the QR code on Android/iOS)
- **Web** (`npx expo start --web` or press `w`)
- **Android / iOS emulator or development build** (`npx expo start --android` / `npx expo start --ios`)

## Scripts & Checks

```bash
npx tsc --noEmit   # TypeScript typecheck
npx expo lint      # ESLint check
```

## Project Structure

```text
src/
├── app/
│   ├── _layout.tsx          # Root ClerkProvider + tokenCache + ThemeProvider
│   ├── (auth)/
│   │   ├── _layout.tsx      # Redirects signed-in users to /
│   │   └── sign-in.tsx      # Combined email/password, reset, and Google SSO flow
│   └── (home)/
│       ├── _layout.tsx      # Auth guard + AppTabs navigator
│       ├── index.tsx        # Signed-in user profile & sign-out
│       └── explore.tsx      # Explore tab
├── components/              # Shared UI & navigation tab components
├── constants/               # Theme colors, typography, and spacing
└── hooks/                   # Color scheme & theme helpers
```
