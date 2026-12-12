import { Platform } from 'react-native';

import type { AppLanguage } from '@/constants/i18n';
import type { DemoSession, PendingDriverRegistration } from '@/store/ride-store';

const ROLE_KEY = 'ridenest_portal_role';
const DRIVER_KEY = 'ridenest_pending_driver';
const DEMO_SESSION_KEY = 'ridenest_demo_session';
const LANGUAGE_KEY = 'ridenest_language';
const DRIVER_EARNINGS_KEY = 'ridenest_driver_earnings';

export type PersistedDriverEarnings = {
  rideEarnings: number;
  parcelEarnings: number;
  sharedEarnings: number;
  totalEarnings: number;
  completedRideCount: number;
  completedParcelCount: number;
  completedSharedCount: number;
  completedRideIds: string[];
  completedParcelIds: string[];
  completedSharedIds: string[];
  skippedTaskIds: string[];
};

export function savePortalRolePreference(role: 'rider' | 'driver'): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ROLE_KEY, role);
    } catch {
      // Ignore storage access restrictions.
    }
  }
}

export function loadPortalRolePreference(): 'rider' | 'driver' | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const value = window.localStorage.getItem(ROLE_KEY);
      if (value === 'rider' || value === 'driver') return value;
    } catch {
      // Ignore storage access restrictions.
    }
  }
  return null;
}

export function savePendingDriverDraft(draft: PendingDriverRegistration | null): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (draft) {
        window.localStorage.setItem(DRIVER_KEY, JSON.stringify(draft));
      } else {
        window.localStorage.removeItem(DRIVER_KEY);
      }
    } catch {
      // Ignore storage access restrictions.
    }
  }
}

export function loadPendingDriverDraft(): PendingDriverRegistration | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(DRIVER_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as PendingDriverRegistration;
    } catch {
      return null;
    }
  }
  return null;
}

export function saveDemoSession(session: DemoSession | null): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      if (session) {
        window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(DEMO_SESSION_KEY);
      }
    } catch {
      // Ignore storage access restrictions.
    }
  }
}

export function loadDemoSession(): DemoSession | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as DemoSession;
    } catch {
      return null;
    }
  }
  return null;
}

export function saveLanguagePreference(language: AppLanguage): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // Ignore storage access restrictions.
    }
  }
}

export function loadLanguagePreference(): AppLanguage | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const value = window.localStorage.getItem(LANGUAGE_KEY);
      if (value === 'en' || value === 'kn') return value;
    } catch {
      // Ignore storage access restrictions.
    }
  }
  return null;
}

export function saveDriverEarnings(earnings: PersistedDriverEarnings): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DRIVER_EARNINGS_KEY, JSON.stringify(earnings));
    } catch {
      // Ignore storage access restrictions.
    }
  }
}

export function loadDriverEarnings(): PersistedDriverEarnings | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(DRIVER_EARNINGS_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as PersistedDriverEarnings;
    } catch {
      return null;
    }
  }
  return null;
}
