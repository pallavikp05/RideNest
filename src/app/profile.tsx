import { useAuth, useClerk, useUser } from '@clerk/expo';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ProfilePanel = 'payments' | 'help' | null;

export default function ProfileScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [activePanel, setActivePanel] = useState<ProfilePanel>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  if (!isLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#0286FF" />
      </View>
    );
  }

  if (!isSignedIn) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  const displayName = user?.fullName || user?.firstName || 'Pallavi';
  const email = user?.primaryEmailAddress?.emailAddress || 'No email added';
  const phone = user?.primaryPhoneNumber?.phoneNumber || 'No phone number added';

  const handleSignOut = async () => {
    setSignOutError(null);
    setIsSigningOut(true);
    try {
      await signOut();
      router.replace('/sign-in');
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const togglePanel = (panel: Exclude<ProfilePanel, null>) => {
    setActivePanel((current) => (current === panel ? null : panel));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={styles.backButton}>
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.identityCard}>
          <View style={styles.avatar}>
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarInitial}>{displayName.slice(0, 1).toUpperCase()}</Text>
            )}
          </View>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{email}</Text>
          <View style={styles.phonePill}>
            <Text style={styles.phoneText}>{phone}</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>YOUR ACCOUNT</Text>
        <View style={styles.menuCard}>
          <MenuRow
            icon="R"
            title="My Rides"
            detail="Your ride history"
            onPress={() => router.push('/my-rides')}
          />
          <View style={styles.divider} />
          <MenuRow
            icon="P"
            title="Payment Methods"
            detail="Cards and cash"
            onPress={() => togglePanel('payments')}
            expanded={activePanel === 'payments'}
          />
          {activePanel === 'payments' ? (
            <Text style={styles.panelText}>Card and cash are available at checkout.</Text>
          ) : null}
          <View style={styles.divider} />
          <MenuRow
            icon="?"
            title="Help"
            detail="Support and ride help"
            onPress={() => togglePanel('help')}
            expanded={activePanel === 'help'}
          />
          {activePanel === 'help' ? (
            <Text style={styles.panelText}>For help with a ride, check the trip details after booking.</Text>
          ) : null}
        </View>

        {signOutError ? <Text style={styles.errorText}>{signOutError}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={isSigningOut}
          onPress={handleSignOut}
          style={({ pressed }) => [styles.signOutButton, pressed && styles.pressed]}>
          <Text style={styles.signOutText}>{isSigningOut ? 'Signing out…' : 'Sign out'}</Text>
        </Pressable>
        <Text style={styles.version}>RIDENEST · YOUR NEXT RIDE, MADE EASY</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function MenuRow({
  icon,
  title,
  detail,
  onPress,
  expanded = false,
}: {
  icon: string;
  title: string;
  detail: string;
  onPress: () => void;
  expanded?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.rowPressed]}>
      <View style={styles.menuIcon}>
        <Text style={styles.menuIconText}>{icon}</Text>
      </View>
      <View style={styles.menuCopy}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuDetail}>{detail}</Text>
      </View>
      <Text style={styles.menuArrow}>{expanded ? '⌄' : '›'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F9FC',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F9FC',
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingBottom: 28,
  },
  header: {
    minHeight: 57,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  backArrow: {
    marginTop: -4,
    color: '#263C52',
    fontSize: 30,
    lineHeight: 34,
  },
  headerTitle: {
    color: '#172B40',
    fontSize: 16,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 38,
  },
  identityCard: {
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 24,
    paddingHorizontal: 18,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
  },
  avatar: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 44,
    backgroundColor: '#E6F3FF',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: {
    color: '#0286FF',
    fontSize: 33,
    fontWeight: '800',
  },
  name: {
    marginTop: 14,
    color: '#172B40',
    fontSize: 20,
    fontWeight: '800',
  },
  email: {
    marginTop: 5,
    color: '#8190A1',
    fontSize: 12,
  },
  phonePill: {
    marginTop: 10,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#F2F6FA',
  },
  phoneText: {
    color: '#738194',
    fontSize: 10,
    fontWeight: '600',
  },
  sectionLabel: {
    marginTop: 25,
    marginBottom: 9,
    color: '#99A5B3',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  menuCard: {
    paddingHorizontal: 13,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  menuRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#EEF6FF',
  },
  menuIconText: {
    color: '#0286FF',
    fontSize: 14,
    fontWeight: '800',
  },
  menuCopy: {
    flex: 1,
    marginLeft: 11,
  },
  menuTitle: {
    color: '#26394D',
    fontSize: 12,
    fontWeight: '700',
  },
  menuDetail: {
    marginTop: 3,
    color: '#97A3B1',
    fontSize: 10,
  },
  menuArrow: {
    paddingHorizontal: 5,
    color: '#A0ACBA',
    fontSize: 23,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 49,
    backgroundColor: '#EDF1F5',
  },
  panelText: {
    paddingHorizontal: 49,
    paddingBottom: 13,
    color: '#718094',
    fontSize: 11,
    lineHeight: 17,
  },
  errorText: {
    marginTop: 13,
    color: '#C43C3C',
    fontSize: 12,
  },
  signOutButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 23,
    borderWidth: 1,
    borderColor: '#F0D8D8',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  signOutText: {
    color: '#D74B4B',
    fontSize: 13,
    fontWeight: '800',
  },
  version: {
    marginTop: 22,
    color: '#ABB5C1',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  rowPressed: {
    opacity: 0.72,
  },
});
