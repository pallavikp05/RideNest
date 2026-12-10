import { useAuth } from '@clerk/expo';
import { useCallback, useEffect, useRef } from 'react';

import { useRideStore } from '@/store/ride-store';
import { loadDemoSession } from '@/utils/portal-storage';

/**
 * Returns a stable async callback to fetch the latest Clerk session token,
 * falling back to an authenticated server-issued demo session token (used for
 * Mobile-OTP / short-password demo mode).
 */
export function useClerkToken() {
  const { getToken } = useAuth();
  const ref = useRef(getToken);

  useEffect(() => {
    ref.current = getToken;
  }, [getToken]);

  return useCallback(async () => {
    const clerkToken = await ref.current();
    if (clerkToken) return clerkToken;
    return useRideStore.getState().demoSession?.token ?? loadDemoSession()?.token ?? null;
  }, []);
}
