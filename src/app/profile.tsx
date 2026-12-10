import { useAuth, useClerk, useUser } from '@clerk/expo';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useClerkToken } from '@/hooks/use-clerk-token';
import type { UserRole } from '@/server/db';
import { RideNestApi } from '@/services/api';
import { DeviceLocation } from '@/services/location';
import { useRideStore } from '@/store/ride-store';
import {
  loadDemoSession,
  saveDemoSession,
  savePendingDriverDraft,
  savePortalRolePreference,
} from '@/utils/portal-storage';

export default function ProfileScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const getToken = useClerkToken();

  const {
    userRole,
    demoSession,
    setUserRole,
    setDemoSession,
    setLiveLocation,
    setIntendedPortalRole,
    setPendingDriverRegistration,
  } = useRideStore();
  const activeDemo = demoSession ?? loadDemoSession();
  const isAuthenticated = Boolean(isSignedIn || activeDemo);

  const [fullName, setFullName] = useState(user?.fullName || user?.firstName || '');
  const [phone, setPhone] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [address, setAddress] = useState('');
  const [locationLat, setLocationLat] = useState<number | null>(null);
  const [locationLng, setLocationLng] = useState<number | null>(null);

  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setIsLoadingProfile(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await RideNestApi.getMe(token);
      setUserRole(res.user.role);
      setFullName(res.user.fullName || user?.fullName || user?.firstName || '');
      setPhone(res.user.phone || '');
      setLocationLabel(res.user.locationLabel || '');
      setAddress(res.user.address || '');
      setLocationLat(res.user.locationLat ?? null);
      setLocationLng(res.user.locationLng ?? null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not load profile.');
    } finally {
      setIsLoadingProfile(false);
    }
  }, [getToken, setUserRole, user]);

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        void loadProfile();
      }
    }, [isAuthenticated, loadProfile])
  );

  if (!isLoaded && !activeDemo) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" color="#0286FF" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  const displayName =
    fullName.trim() || user?.fullName || user?.firstName || activeDemo?.fullName || 'RideNest User';
  const email = user?.primaryEmailAddress?.emailAddress || activeDemo?.email || 'Mobile OTP Account';

  const handleUseGpsLocation = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsDetectingGps(true);
    try {
      const perm = await DeviceLocation.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setErrorMessage('Location permission denied. Type your location manually below.');
        return;
      }
      const pos = await DeviceLocation.getCurrentPositionAsync({
        accuracy: DeviceLocation.Accuracy.Balanced,
      });
      const { latitude, longitude } = pos.coords;
      setLocationLat(latitude);
      setLocationLng(longitude);
      setLiveLocation({ lat: latitude, lng: longitude });

      const token = await getToken();
      if (token) {
        const geo = await RideNestApi.reverseGeocode(token, latitude, longitude);
        setLocationLabel(geo.label);
      } else {
        setLocationLabel(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      }
    } catch {
      setErrorMessage('Could not read GPS location. You can enter your location manually.');
    } finally {
      setIsDetectingGps(false);
    }
  };

  const handleSaveProfile = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!fullName.trim()) {
      setErrorMessage('Please enter your name.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const token = await getToken();
      const res = await RideNestApi.updateProfile(token, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        locationLabel: locationLabel.trim(),
        address: address.trim(),
        locationLat,
        locationLng,
      });

      setFullName(res.user.fullName);
      setPhone(res.user.phone);
      setLocationLabel(res.user.locationLabel);
      setAddress(res.user.address);

      if (locationLat !== null && locationLng !== null) {
        setLiveLocation({ lat: locationLat, lng: locationLng });
      }

      if (user) {
        const parts = fullName.trim().split(/\s+/);
        const firstName = parts[0] || '';
        const lastName = parts.slice(1).join(' ');
        await user.update({ firstName, lastName }).catch(() => undefined);
      }

      setStatusMessage('Profile details saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleRoleChange = async (role: UserRole) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsUpdatingRole(true);
    try {
      const token = await getToken();
      const res = await RideNestApi.setRole(token, role);
      setUserRole(res.user.role);
      if (role === 'rider' || role === 'driver') {
        setIntendedPortalRole(role);
        savePortalRolePreference(role);
      }
      setStatusMessage(`Switched portal mode to ${role.toUpperCase()}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setErrorMessage(null);
    try {
      setIntendedPortalRole(null);
      setPendingDriverRegistration(null);
      setDemoSession(null);
      savePendingDriverDraft(null);
      saveDemoSession(null);
      if (isSignedIn) {
        await signOut();
      }
      router.replace('/(auth)/sign-in');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not sign out.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const backTarget = userRole === 'driver' ? '/(home)/driver' : '/(home)/home';

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-xl px-5 pb-10 pt-3"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace(backTarget))}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white">
            <Text className="text-2xl font-bold text-slate-700">‹</Text>
          </Pressable>
          <Text className="text-base font-extrabold text-slate-900">Profile & Settings</Text>
          <View className="w-10" />
        </View>

        <View className="mt-4 items-center rounded-3xl border border-slate-200 bg-white p-5">
          <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-blue-50">
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} className="h-full w-full" />
            ) : (
              <Text className="text-2xl font-extrabold text-blue-600">
                {displayName.slice(0, 1).toUpperCase()}
              </Text>
            )}
          </View>
          <Text className="mt-2.5 text-lg font-extrabold text-slate-900">{displayName}</Text>
          <Text className="mt-0.5 text-xs text-slate-500">{email}</Text>
        </View>

        {statusMessage ? (
          <View className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
            <Text className="text-xs font-semibold text-emerald-800">{statusMessage}</Text>
          </View>
        ) : null}

        {errorMessage ? (
          <View className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3">
            <Text className="text-xs font-semibold text-rose-700">{errorMessage}</Text>
          </View>
        ) : null}

        {/* Editable Profile Form */}
        <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
          <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Edit Personal Details
          </Text>

          {isLoadingProfile ? (
            <View className="py-6">
              <ActivityIndicator color="#0286FF" />
            </View>
          ) : (
            <View className="mt-3 gap-3">
              <View>
                <Text className="mb-1 text-[11px] font-bold text-slate-600">Full Name</Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Enter your full name"
                  placeholderTextColor="#94A3B8"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
                />
              </View>

              <View>
                <Text className="mb-1 text-[11px] font-bold text-slate-600">Phone Number</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Enter 10-digit mobile number"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
                />
              </View>

              <View>
                <View className="mb-1 flex-row items-center justify-between">
                  <Text className="text-[11px] font-bold text-slate-600">Location (City / Town)</Text>
                  <Pressable onPress={() => void handleUseGpsLocation()} disabled={isDetectingGps}>
                    <Text className="text-[11px] font-bold text-blue-600">
                      {isDetectingGps ? 'Detecting…' : 'Use GPS'}
                    </Text>
                  </Pressable>
                </View>
                <TextInput
                  value={locationLabel}
                  onChangeText={setLocationLabel}
                  placeholder="Village, town, or area name"
                  placeholderTextColor="#94A3B8"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
                />
              </View>

              <View>
                <Text className="mb-1 text-[11px] font-bold text-slate-600">Address</Text>
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  placeholder="House / Street / Landmark / Pincode"
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={2}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
                />
              </View>

              <Pressable
                disabled={isSavingProfile}
                onPress={() => void handleSaveProfile()}
                className="mt-1 items-center rounded-2xl bg-blue-600 py-3">
                {isSavingProfile ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text className="text-sm font-extrabold text-white">Save Profile</Text>
                )}
              </Pressable>
            </View>
          )}
        </View>

        {/* Role Selector */}
        <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
          <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Account Portal Mode
          </Text>
          <View className="mt-2.5 flex-row gap-2">
            {(['rider', 'driver'] as const).map((role) => (
              <Pressable
                key={role}
                disabled={isUpdatingRole}
                onPress={() => void handleRoleChange(role)}
                className={`flex-1 items-center rounded-xl border py-2.5 ${
                  userRole === role
                    ? role === 'driver'
                      ? 'border-emerald-600 bg-emerald-50'
                      : 'border-blue-600 bg-blue-50'
                    : 'border-slate-200 bg-slate-50'
                }`}>
                <Text
                  className={`text-xs font-extrabold uppercase ${
                    userRole === role
                      ? role === 'driver'
                        ? 'text-emerald-700'
                        : 'text-blue-700'
                      : 'text-slate-600'
                  }`}>
                  {role}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Strictly Role-Separated Navigation */}
        <View className="mt-4 gap-2.5">
          {userRole === 'driver' ? (
            <>
              <Pressable
                onPress={() => router.replace('/(home)/driver')}
                className="flex-row items-center justify-between rounded-2xl border border-emerald-200 bg-white p-4">
                <Text className="text-sm font-bold text-emerald-800">Open Driver Dashboard</Text>
                <Text className="text-lg text-emerald-400">›</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(home)/rural-demo')}
                className="flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
                <Text className="text-sm font-bold text-slate-800">
                  Nearest vs Cluster Evaluation Demo
                </Text>
                <Text className="text-lg text-slate-400">›</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                onPress={() => router.replace('/(home)/home')}
                className="flex-row items-center justify-between rounded-2xl border border-blue-200 bg-white p-4">
                <Text className="text-sm font-bold text-blue-800">Open Rider Dashboard</Text>
                <Text className="text-lg text-blue-400">›</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/my-rides')}
                className="flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
                <Text className="text-sm font-bold text-slate-800">My Ride History</Text>
                <Text className="text-lg text-slate-400">›</Text>
              </Pressable>
            </>
          )}
        </View>

        <Pressable
          disabled={isSigningOut}
          onPress={() => void handleSignOut()}
          className="mt-6 items-center justify-center rounded-2xl border border-rose-200 bg-white py-3.5">
          <Text className="text-sm font-extrabold text-rose-600">
            {isSigningOut ? 'Signing out…' : 'Sign out'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
