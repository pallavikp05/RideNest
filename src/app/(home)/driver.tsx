import { useUser } from '@clerk/expo';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RideMap } from '@/components/ride-map';
import { RIDE_OPTIONS, type RideTierId } from '@/constants/rides';
import type { ClusterDemandForecast, DriverProfile } from '@/constants/rural';
import { useClerkToken } from '@/hooks/use-clerk-token';
import {
  RideNestApi,
  type DriverBoardRide,
  type ReturnTasksResponse,
} from '@/services/api';
import { DeviceLocation } from '@/services/location';
import { useRideStore } from '@/store/ride-store';
import { loadPendingDriverDraft, savePendingDriverDraft } from '@/utils/portal-storage';

export default function DriverScreen() {
  const { user } = useUser();
  const getToken = useClerkToken();

  const {
    userRole,
    liveLocation,
    pendingDriverRegistration,
    rideEarnings,
    parcelEarnings,
    sharedEarnings,
    totalEarnings,
    completedRideCount,
    completedParcelCount,
    completedSharedCount,
    skippedTaskIds,
    setUserRole,
    setLiveLocation,
    setPendingDriverRegistration,
    onCompleteRide,
    onCompleteParcel,
    onCompleteSharedReturn,
    onSkipReturnTask,
    syncDriverEarningsFromServer,
  } = useRideStore();

  const [driverLocationLabel, setDriverLocationLabel] = useState('Detecting location…');
  const [driverLat, setDriverLat] = useState<number | undefined>(liveLocation?.lat);
  const [driverLng, setDriverLng] = useState<number | undefined>(liveLocation?.lng);
  const [forecasts, setForecasts] = useState<ClusterDemandForecast[]>([]);
  const [requests, setRequests] = useState<DriverBoardRide[]>([]);
  const [selectedRideId, setSelectedRideId] = useState<string | null>(null);
  const [activeDriver, setActiveDriver] = useState<DriverProfile | null>(null);
  const [allDrivers, setAllDrivers] = useState<DriverProfile[]>([]);
  const [returnData, setReturnData] = useState<ReturnTasksResponse | null>(null);
  const [persistenceMode, setPersistenceMode] = useState<string>('loading');
  const [isLoading, setIsLoading] = useState(true);
  const [isRegisteringDriver, setIsRegisteringDriver] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [showAdminEval, setShowAdminEval] = useState(false);

  const [vehicleType, setVehicleType] = useState<RideTierId>(
    pendingDriverRegistration?.vehicleType ?? 'auto'
  );
  const [vehicleNumber, setVehicleNumber] = useState(
    pendingDriverRegistration?.vehicleNumber ?? 'KA 13 RN 4821'
  );
  const [driverPhone, setDriverPhone] = useState(
    pendingDriverRegistration?.phone ?? '+91 98450 11223'
  );

  const loadDriverDashboard = useCallback(
    async (coords?: { lat: number; lng: number; area?: string }) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const token = await getToken();
        let resolvedLat = coords?.lat ?? driverLat;
        let resolvedLng = coords?.lng ?? driverLng;
        let resolvedArea =
          coords?.area ??
          (driverLocationLabel &&
          !driverLocationLabel.startsWith('Detecting') &&
          !driverLocationLabel.startsWith('Location denied') &&
          !driverLocationLabel.startsWith('GPS unavailable')
            ? driverLocationLabel
            : undefined);

        if (resolvedLat === undefined || resolvedLng === undefined) {
          try {
            const perm = await DeviceLocation.requestForegroundPermissionsAsync();
            if (perm.granted) {
              const pos = await DeviceLocation.getCurrentPositionAsync({
                accuracy: DeviceLocation.Accuracy.Balanced,
              });
              resolvedLat = pos.coords.latitude;
              resolvedLng = pos.coords.longitude;
              setDriverLat(resolvedLat);
              setDriverLng(resolvedLng);
              setLiveLocation({ lat: resolvedLat, lng: resolvedLng });
              if (token) {
                try {
                  const geo = await RideNestApi.reverseGeocode(token, resolvedLat, resolvedLng);
                  resolvedArea = geo.label;
                  setDriverLocationLabel(geo.label);
                } catch {
                  setDriverLocationLabel(
                    `${resolvedLat.toFixed(4)}, ${resolvedLng.toFixed(4)}`
                  );
                }
              }
            } else {
              setDriverLocationLabel('Location denied — tap Register / Sync Below');
            }
          } catch {
            setDriverLocationLabel('GPS unavailable — tap Register / Sync Below');
          }
        }

        if (!token) {
          setErrorMessage('Sign in required to load Driver Dashboard.');
          return;
        }

        // Complete pending driver registration from Sign-Up if present
        const draft = pendingDriverRegistration ?? loadPendingDriverDraft();
        if (draft) {
          await RideNestApi.registerDriverProfile(token, {
            name: draft.name || user?.fullName || 'RideNest Driver',
            phone: draft.phone,
            vehicleType: draft.vehicleType,
            vehicleNumber: draft.vehicleNumber,
            lat: resolvedLat,
            lng: resolvedLng,
            area: resolvedArea,
            isAvailable: true,
          });
          setPendingDriverRegistration(null);
          savePendingDriverDraft(null);
        }

        const meRes = await RideNestApi.getMe(token);
        setUserRole(meRes.user.role);
        if (meRes.user.role !== 'driver') {
          setErrorMessage(
            'For safety, only verified Driver accounts can access the Driver Dashboard.'
          );
          return;
        }

        const [demandRes, nearbyRes, requestsRes, tasksRes] = await Promise.all([
          RideNestApi.getDemandForecast(token, resolvedLat, resolvedLng, resolvedArea),
          RideNestApi.getNearbyDrivers(token, resolvedLat, resolvedLng, resolvedArea),
          RideNestApi.getDriverRequests(token, resolvedLat, resolvedLng),
          RideNestApi.getReturnTasks(token),
        ]);
        setForecasts(demandRes.forecasts);
        setAllDrivers(nearbyRes.drivers);
        setActiveDriver(requestsRes.driver);
        setRequests(requestsRes.requests);
        setReturnData(tasksRes);
        setPersistenceMode(requestsRes.persistenceMode);
        syncDriverEarningsFromServer(requestsRes.requests, tasksRes.tasks);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not load driver dashboard.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [
      driverLat,
      driverLng,
      driverLocationLabel,
      getToken,
      pendingDriverRegistration,
      setLiveLocation,
      setPendingDriverRegistration,
      setUserRole,
      syncDriverEarningsFromServer,
      user,
    ]
  );

  useFocusEffect(
    useCallback(() => {
      void loadDriverDashboard();
    }, [loadDriverDashboard])
  );

  const handleEnableAndRegisterDriver = async () => {
    setErrorMessage(null);
    setStatusNote(null);
    setIsRegisteringDriver(true);
    try {
      const token = await getToken();
      let lat = driverLat;
      let lng = driverLng;
      let area = driverLocationLabel;

      if (lat === undefined || lng === undefined) {
        try {
          const perm = await DeviceLocation.requestForegroundPermissionsAsync();
          if (perm.granted) {
            const pos = await DeviceLocation.getCurrentPositionAsync({
              accuracy: DeviceLocation.Accuracy.Balanced,
            });
            lat = pos.coords.latitude;
            lng = pos.coords.longitude;
            setDriverLat(lat);
            setDriverLng(lng);
            setLiveLocation({ lat, lng });
            const geo = await RideNestApi.reverseGeocode(token, lat, lng);
            area = geo.label;
            setDriverLocationLabel(geo.label);
          }
        } catch {
          // Keep existing fallback coordinates on server.
        }
      }

      const res = await RideNestApi.registerDriverProfile(token, {
        name: user?.fullName || user?.firstName || 'RideNest Driver',
        phone: driverPhone.trim(),
        vehicleType,
        vehicleNumber: vehicleNumber.trim() || 'KA 13 RN 4821',
        lat,
        lng,
        area,
        isAvailable: true,
      });

      if (res.user) setUserRole(res.user.role);
      setActiveDriver(res.driver);
      setStatusNote(
        `You are Online as ${res.driver.name} (${res.driver.vehicleNumber}) in ${res.clusters[0]?.name ?? 'your local cluster'}.`
      );
      await loadDriverDashboard(lat !== undefined && lng !== undefined ? { lat, lng, area } : undefined);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not activate driver profile.');
    } finally {
      setIsRegisteringDriver(false);
    }
  };

  const handleRideAction = async (
    rideId: string,
    action: 'accept' | 'in_progress' | 'completed'
  ) => {
    setBusyId(rideId);
    setErrorMessage(null);
    try {
      const token = await getToken();
      if (action === 'accept') {
        await RideNestApi.acceptDriverRide(token, rideId);
      } else if (action === 'in_progress') {
        const otp = (otpInputs[rideId] ?? '').trim();
        if (!/^\d{4}$/.test(otp)) {
          setErrorMessage('Enter the 4-digit Trip Start OTP from the rider before starting the trip.');
          setBusyId(null);
          return;
        }
        await RideNestApi.updateDriverRideStatus(token, rideId, 'in_progress', otp);
      } else {
        const targetRide = requests.find((r) => r.id === rideId);
        await RideNestApi.updateDriverRideStatus(token, rideId, 'completed');
        if (targetRide) {
          onCompleteRide(targetRide.fareInr, rideId);
        }
      }
      await loadDriverDashboard();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTaskAction = async (
    taskId: string,
    action: 'accept' | 'complete' | 'skip'
  ) => {
    setBusyId(taskId);
    setErrorMessage(null);
    try {
      const token = await getToken();
      if (action === 'accept') {
        await RideNestApi.acceptReturnTask(token, taskId);
      } else if (action === 'skip') {
        onSkipReturnTask(taskId);
        await RideNestApi.skipReturnTask(token, taskId).catch(() => undefined);
      } else {
        const targetTask = returnData?.tasks.find((t) => t.id === taskId);
        await RideNestApi.completeReturnTask(token, taskId);
        if (targetTask) {
          if (targetTask.taskType === 'parcel_delivery') {
            onCompleteParcel(targetTask.earningInr, taskId);
          } else {
            onCompleteSharedReturn(targetTask.earningInr, taskId);
          }
        }
      }
      await loadDriverDashboard();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Task update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const selectedRide = useMemo(
    () => requests.find((r) => r.id === selectedRideId) ?? requests[0] ?? null,
    [requests, selectedRideId]
  );

  const clusterZones = useMemo(
    () =>
      forecasts.map((c) => ({
        id: c.id,
        name: c.name,
        lat: c.centerLat,
        lng: c.centerLng,
        demandLabel: c.label,
      })),
    [forecasts]
  );

  const driverMarkers = useMemo(
    () =>
      allDrivers.map((d) => ({
        id: d.id,
        label: d.name,
        lat: d.currentLat,
        lng: d.currentLng,
        vehicleType: d.vehicleType,
      })),
    [allDrivers]
  );

  const selectedRideLine = useMemo(() => {
    if (!selectedRide) return [];
    return [
      { latitude: selectedRide.pickupLat, longitude: selectedRide.pickupLng },
      { latitude: selectedRide.dropLat, longitude: selectedRide.dropLng },
    ];
  }, [selectedRide]);

  const topCluster = forecasts[0];
  const allReturnTasks = useMemo(() => returnData?.tasks ?? [], [returnData?.tasks]);
  const nonSkippedTasks = useMemo(
    () =>
      allReturnTasks.filter(
        (t) => t.status !== 'skipped' && !skippedTaskIds.includes(t.id)
      ),
    [allReturnTasks, skippedTaskIds]
  );
  const returnPathEarnedInr = parcelEarnings + sharedEarnings;
  const acceptedPendingInr = useMemo(
    () =>
      nonSkippedTasks
        .filter(
          (t) =>
            t.status === 'accepted' ||
            (t.taskType === 'shared_return_ride' && t.status === 'available')
        )
        .reduce((sum, t) => sum + t.earningInr, 0),
    [nonSkippedTasks]
  );
  const emptyKmConverted = useMemo(
    () =>
      Number(
        nonSkippedTasks
          .filter((t) => t.status === 'completed')
          .reduce((sum, t) => sum + t.distanceKm, 0)
          .toFixed(1)
      ),
    [nonSkippedTasks]
  );

  if (userRole === 'rider') {
    return <Redirect href="/(home)/home" />;
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#F6F8F5' }}>
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-xl px-5 pb-12 pt-3"
        showsVerticalScrollIndicator={false}>
        {/* Independent Driver Portal Header */}
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-[11px] font-extrabold uppercase tracking-widest text-[#0E7A5A]">
              RideNest · Driver Portal
            </Text>
            <Text className="mt-0.5 text-xl font-extrabold text-[#111827]">
              Cluster Map & Ride Dispatch
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => void loadDriverDashboard()}
              className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5">
              <Text className="text-xs font-bold text-emerald-800">Refresh</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/profile')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5">
              <Text className="text-xs font-bold text-slate-800">Profile</Text>
            </Pressable>
          </View>
        </View>

        <View className="mt-2 flex-row items-center justify-between rounded-2xl bg-white px-3.5 py-2">
          <Text className="text-[11px] font-bold text-slate-600" numberOfLines={1}>
            Location: {driverLocationLabel}
          </Text>
          <Text className="text-[11px] font-bold text-emerald-800">
            {persistenceMode === 'neon_postgres' ? 'Neon DB' : 'Dev Store'} · Role: {userRole}
          </Text>
        </View>

        {statusNote ? (
          <View className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
            <Text className="text-xs font-semibold text-emerald-900">{statusNote}</Text>
          </View>
        ) : null}

        {errorMessage ? (
          <View className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
            <Text className="text-xs font-semibold text-rose-700">{errorMessage}</Text>
          </View>
        ) : null}

        {/* Driver Vehicle & Availability Card (Same Location Sync) */}
        <View className="mt-4 rounded-3xl border border-emerald-200 bg-white p-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
              {activeDriver ? `Active Driver: ${activeDriver.name}` : 'Create / Sync Driver at My Location'}
            </Text>
            <View className="rounded-full bg-emerald-100 px-2.5 py-0.5">
              <Text className="text-[10px] font-extrabold text-emerald-800">
                {activeDriver?.isAvailable ? 'AVAILABLE NOW' : 'SETUP'}
              </Text>
            </View>
          </View>

          <View className="mt-2.5 flex-row flex-wrap gap-2">
            {RIDE_OPTIONS.map((opt) => {
              const selected = vehicleType === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setVehicleType(opt.id)}
                  className={`rounded-xl border px-3 py-1.5 ${
                    selected ? 'border-emerald-700 bg-emerald-700' : 'border-slate-200 bg-slate-50'
                  }`}>
                  <Text
                    className={`text-xs font-bold ${selected ? 'text-white' : 'text-slate-700'}`}>
                    {opt.icon} {opt.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="mt-2.5 flex-row gap-2">
            <TextInput
              value={vehicleNumber}
              onChangeText={setVehicleNumber}
              placeholder="Vehicle No."
              placeholderTextColor="#94A3B8"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
            />
            <TextInput
              value={driverPhone}
              onChangeText={setDriverPhone}
              placeholder="Mobile No."
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
            />
          </View>

          <Pressable
            disabled={isRegisteringDriver}
            onPress={() => void handleEnableAndRegisterDriver()}
            className="mt-3 items-center rounded-xl bg-emerald-700 py-2.5">
            {isRegisteringDriver ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text className="text-xs font-extrabold text-white">
                {activeDriver ? 'Update Driver Location & Go Online Here' : 'Create Driver & Go Available Now'}
              </Text>
            )}
          </Pressable>
        </View>

        {isLoading ? (
          <View className="mt-8 items-center">
            <ActivityIndicator size="large" color="#15803D" />
          </View>
        ) : (
          <>
            {/* Driver OpenStreetMap Cluster Map */}
            <View className="mt-5">
              <View className="mb-2 flex-row items-center justify-between">
                <Text className="text-base font-extrabold text-emerald-950">
                  Driver Cluster Map (Your Location)
                </Text>
                <Text className="text-[11px] font-bold text-emerald-700">
                  {clusterZones.length} Clusters · {driverMarkers.length} Drivers
                </Text>
              </View>
              <RideMap
                liveLat={driverLat}
                liveLng={driverLng}
                driverMarkers={driverMarkers}
                clusterZones={clusterZones}
                pickupLat={selectedRide?.pickupLat}
                pickupLng={selectedRide?.pickupLng}
                pickupLabel={selectedRide?.pickupLabel}
                dropLat={selectedRide?.dropLat}
                dropLng={selectedRide?.dropLng}
                dropLabel={selectedRide?.dropLabel}
                routeCoordinates={selectedRideLine}
                distanceKm={selectedRide?.distanceKm}
                durationMin={selectedRide?.durationMin}
                clusterName={topCluster?.name}
              />
            </View>

            {/* 10-20 Min Cluster Forecast */}
            <View className="mt-5 rounded-3xl bg-emerald-950 p-5">
              <Text className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-300">
                Reposition Suggestion · Next 10–20 Min
              </Text>
              <Text className="mt-2 text-xl font-extrabold text-white">
                {topCluster?.name ?? 'Hoskote Central Hub'}
              </Text>
              <Text className="mt-1 text-xs text-emerald-100">
                {topCluster?.recommendation}
              </Text>
            </View>

            <View className="mt-3 gap-2">
              {forecasts.map((cluster) => (
                <View
                  key={cluster.id}
                  className="flex-row items-center justify-between rounded-2xl border border-emerald-100 bg-white p-3.5">
                  <View className="flex-1 pr-3">
                    <Text className="text-sm font-extrabold text-emerald-950">{cluster.name}</Text>
                    <Text className="mt-0.5 text-[11px] text-slate-500">
                      {cluster.villages.join(' · ')} · Score {cluster.demandScore}
                    </Text>
                  </View>
                  <View className="rounded-xl bg-emerald-50 px-3 py-1.5">
                    <Text className="text-[11px] font-extrabold text-emerald-800">
                      {cluster.label}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Ride Requests */}
            <Text className="mt-6 text-lg font-extrabold text-emerald-950">
              Ride Requests (From Rider Dashboard)
            </Text>
            {requests.length === 0 ? (
              <View className="mt-2 rounded-2xl border border-emerald-100 bg-white p-4">
                <Text className="text-xs font-semibold text-slate-600">
                  No rider bookings yet. When a rider books a ride on the Rider Dashboard, it appears here for selection and pickup.
                </Text>
              </View>
            ) : (
              <View className="mt-2 gap-3">
                {requests.map((ride) => {
                  const isSelected = selectedRide?.id === ride.id;
                  return (
                    <Pressable
                      key={ride.id}
                      onPress={() => setSelectedRideId(ride.id)}
                      className={`rounded-2xl border p-4 ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/40'
                          : 'border-emerald-100 bg-white'
                      }`}>
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="flex-1 text-sm font-extrabold text-emerald-950">
                          {ride.pickupLabel} → {ride.dropLabel}
                        </Text>
                        <View className="rounded-xl bg-emerald-50 px-2.5 py-1">
                          <Text className="text-xs font-extrabold text-emerald-800">
                            Score {ride.clusterScore}
                          </Text>
                        </View>
                      </View>

                      <Text className="mt-1 text-xs text-slate-600">
                        {ride.rideTier.toUpperCase()} · {ride.distanceKm.toFixed(1)} km ·{' '}
                        {ride.seatsRequested} seat(s) · ₹{ride.fareInr} ·{' '}
                        {ride.bookingType === 'advance'
                          ? `Advance (${ride.hoursAhead ?? 2}h)`
                          : 'Instant'}
                      </Text>
                      <Text className="mt-1.5 text-xs font-semibold text-emerald-800">
                        Match factors: {ride.scoreExplanation}
                      </Text>

                      {/* Ride Status + Payment Status Badge */}
                      <View className="mt-2 flex-row flex-wrap items-center justify-between gap-2">
                        {ride.rideStatus === 'completed' ? (
                          <View className="flex-row items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1">
                            <View className="h-2 w-2 rounded-full bg-[#0E7A5A]" />
                            <Text className="text-[11px] font-extrabold uppercase text-[#0E7A5A]">
                              STATUS: COMPLETED · PAYMENT: RECEIVED ₹{ride.fareInr}
                            </Text>
                          </View>
                        ) : (
                          <View className="flex-row items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1">
                            <View className="h-2 w-2 rounded-full bg-amber-500" />
                            <Text className="text-[11px] font-extrabold uppercase text-amber-800">
                              STATUS:{' '}
                              {ride.rideStatus === 'in_progress' || ride.rideStatus === 'accepted'
                                ? 'ONGOING'
                                : ride.rideStatus.replace('_', ' ')}
                              {' · '}PAYMENT:{' '}
                              {ride.paymentStatus === 'paid'
                                ? `RECEIVED ₹${ride.fareInr}`
                                : 'PENDING'}
                            </Text>
                          </View>
                        )}
                        <Text className="text-[10px] font-bold uppercase text-slate-400">
                          {isSelected ? 'SHOWN ON MAP' : 'Tap to preview'}
                        </Text>
                      </View>

                      {ride.rideStatus === 'requested' || ride.rideStatus === 'pooled' ? (
                        <Pressable
                          disabled={busyId === ride.id}
                          onPress={() => void handleRideAction(ride.id, 'accept')}
                          className="mt-3 items-center rounded-xl bg-emerald-700 py-2.5">
                          <Text className="text-xs font-extrabold text-white">
                            {busyId === ride.id ? 'Updating…' : 'Select & Accept Ride'}
                          </Text>
                        </Pressable>
                      ) : ride.rideStatus === 'accepted' ? (
                        <View className="mt-3 gap-2">
                          {ride.startOtp ? (
                            <View className="flex-row items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
                              <Text className="text-[11px] font-bold text-[#0E7A5A]">
                                Driver Trip Start OTP (Driver Screen Only)
                              </Text>
                              <Text className="text-sm font-extrabold tracking-widest text-[#111827]">
                                {ride.startOtp}
                              </Text>
                            </View>
                          ) : null}
                          <View className="flex-row items-center gap-2">
                            <TextInput
                              value={otpInputs[ride.id] ?? ''}
                              onChangeText={(txt) =>
                                setOtpInputs((prev) => ({
                                  ...prev,
                                  [ride.id]: txt.replace(/\D/g, '').slice(0, 4),
                                }))
                              }
                              placeholder="Enter 4-digit Start OTP"
                              placeholderTextColor="#94A3B8"
                              keyboardType="number-pad"
                              maxLength={4}
                              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-extrabold tracking-widest text-[#111827]"
                            />
                            <Pressable
                              disabled={busyId === ride.id}
                              onPress={() => void handleRideAction(ride.id, 'in_progress')}
                              className="items-center justify-center rounded-xl px-4 py-2.5"
                              style={{ backgroundColor: '#0E7A5A' }}>
                              <Text className="text-xs font-extrabold text-white">
                                {busyId === ride.id ? 'Verifying…' : 'Verify OTP & Start'}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : ride.rideStatus === 'in_progress' ? (
                        <Pressable
                          disabled={busyId === ride.id}
                          onPress={() => void handleRideAction(ride.id, 'completed')}
                          className="mt-3 items-center rounded-xl bg-emerald-700 py-2.5">
                          <Text className="text-xs font-extrabold text-white">
                            {busyId === ride.id ? 'Updating…' : 'Complete Drop-Off'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Empty-mile Profit Converter */}
            <Text className="mt-6 text-lg font-extrabold text-[#111827]">
              Empty-Mile Profit Converter (Return Tasks)
            </Text>
            <Text className="mt-0.5 text-xs text-slate-600">
              After completing a drop-off, eligible parcel delivery and shared return rides appear along that ride&apos;s return path as extra earnings on top of your ride fare.
            </Text>

            <View className="mt-2 gap-3">
              {allReturnTasks.length === 0 ? (
                <View className="rounded-2xl border border-emerald-100 bg-white p-4">
                  <Text className="text-xs text-slate-600">
                    Accept and complete a ride drop-off above to unlock eligible return-path tasks along that route.
                  </Text>
                </View>
              ) : (
                allReturnTasks.map((task) => {
                  const isSkipped =
                    task.status === 'skipped' || skippedTaskIds.includes(task.id);
                  const isParcel = task.taskType === 'parcel_delivery';
                  return (
                    <View
                      key={task.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-sm font-extrabold text-[#111827]">
                          {isParcel ? 'Parcel Delivery' : 'Shared Return Ride'}
                        </Text>
                        <Text className="text-sm font-extrabold text-[#0E7A5A]">
                          +₹{task.earningInr}
                        </Text>
                      </View>
                      <Text className="mt-1 text-xs text-slate-600">
                        {task.originLabel} → {task.destinationLabel} · {task.distanceKm.toFixed(1)} km (
                        {task.detourKm.toFixed(1)} km detour)
                      </Text>
                      <Text className="mt-1 text-xs text-[#0E7A5A]">{task.routeNote}</Text>

                      {isSkipped ? (
                        <View className="mt-2.5 self-start rounded-full bg-slate-100 px-3 py-1">
                          <Text className="text-[11px] font-bold text-slate-500">
                            Skipped · Extra task declined
                          </Text>
                        </View>
                      ) : task.status === 'completed' ? (
                        <View className="mt-2.5 flex-row items-center justify-between">
                          <Text className="text-xs font-extrabold text-[#0E7A5A]">
                            Completed · ₹{task.earningInr} earned
                          </Text>
                          <View className="rounded-full bg-emerald-100 px-2.5 py-0.5">
                            <Text className="text-[10px] font-extrabold uppercase text-[#0E7A5A]">
                              RECEIVED
                            </Text>
                          </View>
                        </View>
                      ) : task.status === 'accepted' ? (
                        <View className="mt-2.5 gap-2">
                          <View className="self-start rounded-full bg-amber-100 px-2.5 py-0.5">
                            <Text className="text-[10px] font-extrabold uppercase text-amber-800">
                              Pending · Payment Pending
                            </Text>
                          </View>
                          <View className="flex-row gap-2">
                            <Pressable
                              disabled={busyId === task.id}
                              onPress={() => void handleTaskAction(task.id, 'complete')}
                              className="flex-1 items-center rounded-xl py-2.5"
                              style={{ backgroundColor: '#0E7A5A' }}>
                              <Text className="text-xs font-extrabold text-white">
                                Mark Task Completed (+₹{task.earningInr})
                              </Text>
                            </Pressable>
                            <Pressable
                              disabled={busyId === task.id}
                              onPress={() => void handleTaskAction(task.id, 'skip')}
                              className="items-center rounded-xl border border-slate-200 px-3.5 py-2.5">
                              <Text className="text-xs font-bold text-slate-600">Skip</Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : (
                        <View className="mt-3 flex-row gap-2">
                          <Pressable
                            disabled={busyId === task.id}
                            onPress={() => void handleTaskAction(task.id, 'accept')}
                            className="flex-1 items-center rounded-xl border border-[#0E7A5A] py-2.5">
                            <Text className="text-xs font-extrabold text-[#0E7A5A]">
                              Accept Return Task
                            </Text>
                          </Pressable>
                          <Pressable
                            disabled={busyId === task.id}
                            onPress={() => void handleTaskAction(task.id, 'skip')}
                            className="items-center rounded-xl border border-slate-200 px-4 py-2.5">
                            <Text className="text-xs font-bold text-slate-600">Skip</Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>

            {/* CARD 1: TOTAL EARNINGS TODAY */}
            <View className="mt-5 rounded-2xl border border-emerald-200 bg-white p-4">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-[#0E7A5A]">
                Total Earnings Today
              </Text>
              <Text className="mt-1 text-3xl font-extrabold text-[#111827]">
                ₹{totalEarnings}
              </Text>
              <View className="mt-3 flex-row gap-2">
                <View className="flex-1 rounded-xl bg-emerald-50 p-3">
                  <Text className="text-[11px] font-semibold text-emerald-900">From Rides</Text>
                  <Text className="mt-1 text-base font-extrabold text-[#111827]">
                    ₹{rideEarnings}
                  </Text>
                  <Text className="text-[10px] font-semibold text-slate-500">
                    {completedRideCount} {completedRideCount === 1 ? 'ride' : 'rides'}
                  </Text>
                </View>
                <View className="flex-1 rounded-xl bg-slate-50 p-3">
                  <Text className="text-[11px] font-semibold text-slate-700">From Parcel</Text>
                  <Text className="mt-1 text-base font-extrabold text-[#111827]">
                    ₹{parcelEarnings}
                  </Text>
                  <Text className="text-[10px] font-semibold text-slate-500">
                    {completedParcelCount} {completedParcelCount === 1 ? 'task' : 'tasks'}
                  </Text>
                </View>
                <View className="flex-1 rounded-xl bg-slate-50 p-3">
                  <Text className="text-[11px] font-semibold text-slate-700">From Shared Return</Text>
                  <Text className="mt-1 text-base font-extrabold text-[#111827]">
                    ₹{sharedEarnings}
                  </Text>
                  <Text className="text-[10px] font-semibold text-slate-500">
                    {completedSharedCount} {completedSharedCount === 1 ? 'task' : 'tasks'}
                  </Text>
                </View>
              </View>
            </View>

            {/* CARD 2: RETURN-PATH EXTRA EARNINGS */}
            <View className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Return-Path Extra Earnings
              </Text>
              <View className="mt-3 flex-row gap-2">
                <View className="flex-1 rounded-xl bg-emerald-50 p-3">
                  <Text className="text-[11px] font-semibold text-emerald-900">
                    Earned (Completed)
                  </Text>
                  <Text className="mt-1 text-lg font-extrabold text-[#111827]">
                    ₹{returnPathEarnedInr}
                  </Text>
                </View>
                <View className="flex-1 rounded-xl bg-amber-50 p-3">
                  <Text className="text-[11px] font-semibold text-amber-800">
                    Accepted Pending
                  </Text>
                  <Text className="mt-1 text-lg font-extrabold text-[#111827]">
                    ₹{acceptedPendingInr}
                  </Text>
                </View>
                <View className="flex-1 rounded-xl bg-slate-50 p-3">
                  <Text className="text-[11px] font-semibold text-slate-700">
                    Empty km Converted
                  </Text>
                  <Text className="mt-1 text-lg font-extrabold text-[#111827]">
                    {emptyKmConverted} km
                  </Text>
                </View>
              </View>
              <Text className="mt-2.5 text-[11px] leading-4 text-slate-600">
                Return-path tasks are extra earnings on top of your ride fare. Your ride fare is already added to Total Earnings above.
              </Text>
            </View>

            {/* Demo / Admin Evaluation Mode Only (Hidden by default from normal UI) */}
            <Pressable
              onPress={() => setShowAdminEval((prev) => !prev)}
              className="mt-4 items-center py-2">
              <Text className="text-[11px] font-bold text-slate-500">
                {showAdminEval ? 'Hide Demo/Admin Evaluation ▲' : 'Demo/Admin Mode Options ▼'}
              </Text>
            </Pressable>
            {showAdminEval ? (
              <Pressable
                onPress={() => router.push('/(home)/rural-demo')}
                className="mt-1 items-center rounded-xl border border-emerald-200 bg-white py-3">
                <Text className="text-xs font-extrabold text-[#0E7A5A]">
                  Demo/Admin: Nearest vs Cluster Evaluation →
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
