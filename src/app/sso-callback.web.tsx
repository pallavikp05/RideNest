import { useAuth } from '@clerk/expo';
import { AuthenticateWithRedirectCallback } from '@clerk/react';
import { Redirect, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useRideStore } from '@/store/ride-store';
import { loadPortalRolePreference } from '@/utils/portal-storage';

export default function SSOCallbackWebScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { intendedPortalRole, userRole } = useRideStore();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    WebBrowser.maybeCompleteAuthSession();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 8000);
    return () => clearTimeout(timer);
  }, []);

  const target = (intendedPortalRole ?? loadPortalRolePreference() ?? userRole) === 'driver'
    ? '/(home)/driver'
    : '/(home)/home';

  if (isLoaded && isSignedIn) {
    return <Redirect href={target} />;
  }

  return (
    <View className="flex-1 items-center justify-center bg-slate-50 px-6">
      <ActivityIndicator size="large" color="#0286FF" />
      <Text className="mt-4 text-sm font-semibold text-slate-700">
        Completing Google sign-in…
      </Text>
      {timedOut ? (
        <Pressable
          onPress={() => router.replace('/(auth)/sign-in')}
          className="mt-4 rounded-xl bg-blue-600 px-4 py-2">
          <Text className="text-xs font-bold text-white">Back to Sign In</Text>
        </Pressable>
      ) : null}
      <AuthenticateWithRedirectCallback
        signInForceRedirectUrl={target === '/(home)/driver' ? '/driver' : '/home'}
        signUpForceRedirectUrl={target === '/(home)/driver' ? '/driver' : '/home'}
      />
    </View>
  );
}
