import { useAuth } from '@clerk/expo';
import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useRideStore } from '@/store/ride-store';
import { loadDemoSession, loadPortalRolePreference } from '@/utils/portal-storage';

export default function AuthRoutesLayout() {
  const { isSignedIn, isLoaded } = useAuth();
  const theme = useTheme();
  const { demoSession, intendedPortalRole, userRole } = useRideStore();
  const activeDemo = demoSession ?? loadDemoSession();
  const isAuthenticated = Boolean(isSignedIn || activeDemo);

  if (!isLoaded && !activeDemo) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: theme.background,
        }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (isAuthenticated) {
    const preferred =
      intendedPortalRole ?? loadPortalRolePreference() ?? activeDemo?.role ?? userRole;
    return <Redirect href={preferred === 'driver' ? '/(home)/driver' : '/(home)/home'} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
