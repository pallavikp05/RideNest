import { useAuth } from '@clerk/expo';
import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingSlides } from '@/components/onboarding-slides';
import { useRideStore } from '@/store/ride-store';
import { loadDemoSession, loadPortalRolePreference } from '@/utils/portal-storage';

export default function IndexRoute() {
  const { isLoaded, isSignedIn } = useAuth();
  const { demoSession, intendedPortalRole, userRole } = useRideStore();
  const activeDemo = demoSession ?? loadDemoSession();
  const isAuthenticated = Boolean(isSignedIn || activeDemo);

  if (!isLoaded && !activeDemo) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color="#0286FF" />
      </SafeAreaView>
    );
  }

  if (isAuthenticated) {
    const preferred =
      intendedPortalRole ?? loadPortalRolePreference() ?? activeDemo?.role ?? userRole;
    return <Redirect href={preferred === 'driver' ? '/(home)/driver' : '/(home)/home'} />;
  }

  return <OnboardingSlides />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F9FC',
  },
});
