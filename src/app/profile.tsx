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

import { SavedRideRow } from '@/components/saved-ride-row';
import { getTranslations } from '@/constants/i18n';
import { useClerkToken } from '@/hooks/use-clerk-token';
import { RideNestApi } from '@/services/api';
import { DeviceLocation } from '@/services/location';
import { useRideStore } from '@/store/ride-store';
import {
  saveDemoSession,
  savePendingDriverDraft,
} from '@/utils/portal-storage';

type ProfileTab = 'profile' | 'my_rides' | 'payments';

export default function ProfileScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const getToken = useClerkToken();

  const {
    hasHydratedClient,
    language,
    setLanguage,
    userRole,
    demoSession,
    rideHistory,
    paymentMethod,
    setPaymentMethod,
    setRideHistory,
    setUserRole,
    setDemoSession,
    setLiveLocation,
    setIntendedPortalRole,
    setPendingDriverRegistration,
  } = useRideStore();
  const t = getTranslations(language);
  const isAuthenticated = Boolean(hasHydratedClient && (isSignedIn || demoSession));

  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [fullName, setFullName] = useState(user?.fullName || user?.firstName || '');
  const [phone, setPhone] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [address, setAddress] = useState('');
  const [locationLat, setLocationLat] = useState<number | null>(null);
  const [locationLng, setLocationLng] = useState<number | null>(null);

  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isLoadingRides, setIsLoadingRides] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadProfileAndRides = useCallback(async () => {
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

      if (res.user.role !== 'driver') {
        setIsLoadingRides(true);
        const bookingsRes = await RideNestApi.getBookings(token).catch(() => null);
        if (bookingsRes?.rides) {
          setRideHistory(bookingsRes.rides);
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not load profile.');
    } finally {
      setIsLoadingProfile(false);
      setIsLoadingRides(false);
    }
  }, [getToken, setRideHistory, setUserRole, user]);

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        void loadProfileAndRides();
      }
    }, [isAuthenticated, loadProfileAndRides])
  );

  if (!hasHydratedClient || (!isLoaded && !demoSession)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F8F5' }}>
        <ActivityIndicator size="large" color="#0E7A5A" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  const displayName =
    fullName.trim() || user?.fullName || user?.firstName || demoSession?.fullName || 'RideNest User';
  const email = user?.primaryEmailAddress?.emailAddress || demoSession?.email || 'Mobile OTP Account';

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
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#F6F8F5' }}>
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-xl px-5 pb-10 pt-3"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace(backTarget))}
            className="h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white">
            <Text className="text-2xl font-bold text-[#111827]">‹</Text>
          </Pressable>
          <Text className="text-base font-extrabold text-[#111827]">{t.profileTitle}</Text>
          <View className="w-10" />
        </View>

        <View className="mt-4 items-center rounded-3xl border border-slate-200 bg-white p-5">
          <View
            className="h-16 w-16 items-center justify-center overflow-hidden rounded-full"
            style={{ backgroundColor: '#E6F2EE' }}>
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} className="h-full w-full" />
            ) : (
              <Text className="text-2xl font-extrabold" style={{ color: '#0E7A5A' }}>
                {displayName.slice(0, 1).toUpperCase()}
              </Text>
            )}
          </View>
          <Text className="mt-2.5 text-lg font-extrabold text-[#111827]">{displayName}</Text>
          <Text className="mt-0.5 text-xs text-slate-500">{email}</Text>
        </View>

        {/* 3-Tab Switcher: Profile | My Rides | Payments */}
        <View className="mt-4 flex-row gap-2 rounded-2xl border border-slate-200 bg-white p-1.5">
          {(
            [
              { id: 'profile', label: t.profileTab },
              { id: 'my_rides', label: t.myRidesTab },
              { id: 'payments', label: t.paymentsTab },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                className="flex-1 items-center rounded-xl py-2.5"
                style={{ backgroundColor: active ? '#0E7A5A' : 'transparent' }}>
                <Text
                  className="text-xs font-extrabold"
                  style={{ color: active ? '#FFFFFF' : '#111827' }}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {statusMessage ? (
          <View className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
            <Text className="text-xs font-semibold text-emerald-900">{statusMessage}</Text>
          </View>
        ) : null}

        {errorMessage ? (
          <View className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3">
            <Text className="text-xs font-semibold text-rose-700">{errorMessage}</Text>
          </View>
        ) : null}

        {activeTab === 'profile' ? (
          <>
            {/* Language Toggle: English / Kannada */}
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {t.languageLabel}
              </Text>
              <View className="mt-2.5 flex-row gap-2">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
                  ] as const
                ).map((item) => {
                  const active = language === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setLanguage(item.id)}
                      className="flex-1 items-center rounded-xl border py-2.5"
                      style={{
                        borderColor: active ? '#0E7A5A' : '#E2E8F0',
                        backgroundColor: active ? '#0E7A5A' : '#FFFFFF',
                      }}>
                      <Text
                        className="text-xs font-extrabold"
                        style={{ color: active ? '#FFFFFF' : '#111827' }}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Editable Profile Form */}
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Edit Personal Details
              </Text>

              {isLoadingProfile ? (
                <View className="py-6">
                  <ActivityIndicator color="#0E7A5A" />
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
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-[#111827]"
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
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-[#111827]"
                    />
                  </View>

                  <View>
                    <View className="mb-1 flex-row items-center justify-between">
                      <Text className="text-[11px] font-bold text-slate-600">Location (City / Town)</Text>
                      <Pressable onPress={() => void handleUseGpsLocation()} disabled={isDetectingGps}>
                        <Text className="text-[11px] font-bold" style={{ color: '#0E7A5A' }}>
                          {isDetectingGps ? 'Detecting…' : 'Use GPS'}
                        </Text>
                      </Pressable>
                    </View>
                    <TextInput
                      value={locationLabel}
                      onChangeText={setLocationLabel}
                      placeholder="Village, town, or area name"
                      placeholderTextColor="#94A3B8"
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-[#111827]"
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
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-[#111827]"
                    />
                  </View>

                  <Pressable
                    disabled={isSavingProfile}
                    onPress={() => void handleSaveProfile()}
                    className="mt-1 items-center rounded-xl py-3"
                    style={{ backgroundColor: '#0E7A5A' }}>
                    {isSavingProfile ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text className="text-sm font-extrabold text-white">{t.saveProfile}</Text>
                    )}
                  </Pressable>
                </View>
              )}
            </View>

            {/* Read-only Account Role Card */}
            <View className="mt-4 rounded-3xl border border-slate-200 bg-white p-4">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Verified Account Type
                </Text>
                <View className="rounded-full px-3 py-1" style={{ backgroundColor: '#E6F2EE' }}>
                  <Text className="text-xs font-extrabold uppercase" style={{ color: '#0E7A5A' }}>
                    {userRole === 'driver' ? 'Driver Account' : 'Rider Account'}
                  </Text>
                </View>
              </View>
              <Text className="mt-2 text-xs text-slate-500">
                Rider and Driver portals are strictly separated for passenger safety.
              </Text>
            </View>

            <Pressable
              onPress={() =>
                router.replace(userRole === 'driver' ? '/(home)/driver' : '/(home)/home')
              }
              className="mt-4 items-center justify-center rounded-xl py-3.5"
              style={{ backgroundColor: '#0E7A5A' }}>
              <Text className="text-sm font-extrabold text-white">
                {userRole === 'driver' ? 'Open Driver Dashboard' : 'Open Rider Home'}
              </Text>
            </Pressable>

            <Pressable
              disabled={isSigningOut}
              onPress={() => void handleSignOut()}
              className="mt-3 items-center justify-center rounded-xl border border-rose-200 bg-white py-3.5">
              <Text className="text-sm font-extrabold text-rose-600">
                {isSigningOut ? 'Signing out…' : t.signOut}
              </Text>
            </Pressable>
          </>
        ) : null}

        {activeTab === 'my_rides' ? (
          <View className="mt-4 rounded-3xl border border-slate-200 bg-white px-4 py-2">
            {userRole === 'driver' ? (
              <View className="py-5">
                <Text className="text-sm font-extrabold text-[#111827]">Driver Trips</Text>
                <Text className="mt-1 text-xs text-slate-500">
                  View and manage active rider requests from the Driver Dashboard.
                </Text>
                <Pressable
                  onPress={() => router.replace('/(home)/driver')}
                  className="mt-3 items-center rounded-xl py-3"
                  style={{ backgroundColor: '#0E7A5A' }}>
                  <Text className="text-xs font-extrabold text-white">Open Driver Dashboard</Text>
                </Pressable>
              </View>
            ) : isLoadingRides ? (
              <View className="py-6">
                <ActivityIndicator color="#0E7A5A" />
              </View>
            ) : rideHistory.length === 0 ? (
              <Text className="py-6 text-center text-xs text-slate-500">No rides recorded yet.</Text>
            ) : (
              rideHistory.map((ride) => <SavedRideRow key={ride.id} ride={ride} />)
            )}
          </View>
        ) : null}

        {activeTab === 'payments' ? (
          <View className="mt-4 gap-3">
            <View className="rounded-3xl border border-slate-200 bg-white p-4">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Default Payment Method
              </Text>
              <View className="mt-3 gap-2">
                <Pressable
                  onPress={() => setPaymentMethod('cash')}
                  className="flex-row items-center justify-between rounded-xl border p-3.5"
                  style={{
                    borderColor: paymentMethod === 'cash' ? '#0E7A5A' : '#E2E8F0',
                    backgroundColor: paymentMethod === 'cash' ? '#F0FDF9' : '#FFFFFF',
                  }}>
                  <View>
                    <Text className="text-sm font-extrabold text-[#111827]">Pay Driver (Cash)</Text>
                    <Text className="text-xs text-slate-500">
                      Default method · pay cash directly at pickup or drop-off
                    </Text>
                  </View>
                  <Text className="text-xs font-extrabold" style={{ color: '#0E7A5A' }}>
                    {paymentMethod === 'cash' ? 'ACTIVE' : 'Select'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setPaymentMethod('stripe')}
                  className="flex-row items-center justify-between rounded-xl border p-3.5"
                  style={{
                    borderColor: paymentMethod === 'stripe' ? '#0E7A5A' : '#E2E8F0',
                    backgroundColor: paymentMethod === 'stripe' ? '#F0FDF9' : '#FFFFFF',
                  }}>
                  <View>
                    <Text className="text-sm font-extrabold text-[#111827]">Stripe Online Checkout</Text>
                    <Text className="text-xs text-slate-500">
                      Card / UPI checkout when enabled on backend
                    </Text>
                  </View>
                  <Text className="text-xs font-extrabold text-slate-600">
                    {paymentMethod === 'stripe' ? 'ACTIVE' : 'Select'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="rounded-3xl border border-slate-200 bg-white p-4">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Recent Payment Receipts
              </Text>
              {rideHistory.length === 0 ? (
                <Text className="mt-3 text-xs text-slate-500">No payment receipts yet.</Text>
              ) : (
                <View className="mt-2">
                  {rideHistory.slice(0, 6).map((ride) => (
                    <View
                      key={`pay_${ride.id}`}
                      className="flex-row items-center justify-between border-b border-slate-100 py-3 last:border-b-0">
                      <View className="flex-1 pr-2">
                        <Text className="text-xs font-extrabold text-[#111827]">{ride.id}</Text>
                        <Text className="text-[11px] text-slate-500" numberOfLines={1}>
                          {ride.pickupLabel} → {ride.dropLabel}
                        </Text>
                      </View>
                      <View className="items-end">
                        <Text className="text-sm font-extrabold text-[#111827]">₹{ride.fareInr}</Text>
                        <Text className="text-[10px] font-bold uppercase text-[#0E7A5A]">
                          {ride.paymentMethod === 'cash' ? 'Pay Driver Cash' : 'Stripe'} ·{' '}
                          {ride.paymentStatus}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
