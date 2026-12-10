import { Platform } from 'react-native';

import type { DemoSession, PendingDriverRegistration } from '@/store/ride-store';

const ROLE_KEY = 'ridenest_portal_role';
const DRIVER_KEY = 'ridenest_pending_driver';
const DEMO_SESSION_KEY = 'ridenest_demo_session';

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
