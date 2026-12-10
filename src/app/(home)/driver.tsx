import { useUser } from '@clerk/expo';
import { router, useFocusEffect } from 'expo-router';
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
    setUserRole,
    setLiveLocation,
    setPendingDriverRegistration,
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
        let resolvedArea = coords?.area;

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

        const [meRes, demandRes, nearbyRes, requestsRes, tasksRes] = await Promise.all([
          RideNestApi.getMe(token),
          RideNestApi.getDemandForecast(token, resolvedLat, resolvedLng, resolvedArea),
          RideNestApi.getNearbyDrivers(token, resolvedLat, resolvedLng, resolvedArea),
          RideNestApi.getDriverRequests(token, resolvedLat, resolvedLng),
          RideNestApi.getReturnTasks(token),
        ]);

        setUserRole(meRes.user.role);
        setForecasts(demandRes.forecasts);
        setAllDrivers(nearbyRes.drivers);
        setActiveDriver(requestsRes.driver);
        setRequests(requestsRes.requests);
        setReturnData(tasksRes);
        setPersistenceMode(requestsRes.persistenceMode);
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
      getToken,
      pendingDriverRegistration,
      setLiveLocation,
      setPendingDriverRegistration,
      setUserRole,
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
        await RideNestApi.updateDriverRideStatus(token, rideId, 'completed');
      }
      await loadDriverDashboard();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTaskAction = async (taskId: string, action: 'accept' | 'complete') => {
    setBusyId(taskId);
    setErrorMessage(null);
    try {
      const token = await getToken();
      if (action === 'accept') {
        await RideNestApi.acceptReturnTask(token, taskId);
      } else {
        await RideNestApi.completeReturnTask(token, taskId);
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
  const earnings = returnData?.earningsSummary;

  return (
    <SafeAreaView className="flex-1 bg-[#F5F7F2]">
      <ScrollView
        contentContainerClassName="mx-auto w-full max-w-xl px-5 pb-12 pt-3"
        showsVerticalScrollIndicator={false}>
        {/* Independent Driver Portal Header */}
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700">
              RideNest · Driver Portal
            </Text>
            <Text className="mt-0.5 text-xl font-extrabold text-emerald-950">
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
            {userRole === 'rider' ? (
              <Pressable
                onPress={() => void handleEnableAndRegisterDriver()}
                className="mt-2 self-start rounded-xl bg-emerald-700 px-3 py-2">
                <Text className="text-xs font-bold text-white">Enable Driver Access & Go Online</Text>
              </Pressable>
            ) : null}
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
                {topCluster?.name ?? 'Local Central Hub'}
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
                      <Text className="mt-1 text-[11px] font-bold uppercase text-slate-500">
                        Status: {ride.rideStatus.replace('_', ' ')} · Payment: {ride.paymentStatus}
                        {isSelected ? ' · SHOWN ON CLUSTER MAP' : ' · Tap to show on map'}
                      </Text>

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
                          <View className="flex-row items-center gap-2">
                            <TextInput
                              value={otpInputs[ride.id] ?? ''}
                              onChangeText={(txt) =>
                                setOtpInputs((prev) => ({
                                  ...prev,
                                  [ride.id]: txt.replace(/\D/g, '').slice(0, 4),
                                }))
                              }
                              placeholder="Enter Rider 4-digit Start OTP"
                              placeholderTextColor="#94A3B8"
                              keyboardType="number-pad"
                              maxLength={4}
                              className="flex-1 rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-sm font-extrabold tracking-widest text-slate-900"
                            />
                            <Pressable
                              disabled={busyId === ride.id}
                              onPress={() => void handleRideAction(ride.id, 'in_progress')}
                              className="items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5">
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
            <Text className="mt-6 text-lg font-extrabold text-emerald-950">
              Empty-Mile Profit Converter (Return Tasks)
            </Text>
            <Text className="mt-0.5 text-xs text-slate-600">
              After completing a drop-off, eligible parcel delivery and shared return rides appear along that ride&apos;s return path. Only completed tasks count as earned income.
            </Text>

            <View className="mt-2 gap-3">
              {(returnData?.tasks ?? []).length === 0 ? (
                <View className="rounded-2xl border border-emerald-100 bg-white p-4">
                  <Text className="text-xs text-slate-600">
                    Accept and complete a ride drop-off above to unlock eligible return-path tasks along that route.
                  </Text>
                </View>
              ) : (
                (returnData?.tasks ?? []).map((task) => (
                  <View
                    key={task.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-4">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-sm font-extrabold text-emerald-950">
                        {task.taskType === 'parcel_delivery'
                          ? 'Parcel Delivery'
                          : 'Shared Return Ride'}
                      </Text>
                      <Text className="text-sm font-extrabold text-emerald-700">
                        +₹{task.earningInr}
                      </Text>
                    </View>
                    <Text className="mt-1 text-xs text-slate-600">
                      {task.originLabel} → {task.destinationLabel} · {task.distanceKm.toFixed(1)} km (
                      {task.detourKm.toFixed(1)} km detour)
                    </Text>
                    <Text className="mt-1 text-xs text-emerald-800">{task.routeNote}</Text>

                    {task.status === 'completed' ? (
                      <Text className="mt-2 text-xs font-extrabold text-emerald-700">
                        Completed · ₹{task.earningInr} earned
                      </Text>
                    ) : task.status === 'accepted' ? (
                      <Pressable
                        disabled={busyId === task.id}
                        onPress={() => void handleTaskAction(task.id, 'complete')}
                        className="mt-3 items-center rounded-xl bg-emerald-700 py-2.5">
                        <Text className="text-xs font-extrabold text-white">
                          Mark Task Completed (+₹{task.earningInr})
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        disabled={busyId === task.id}
                        onPress={() => void handleTaskAction(task.id, 'accept')}
                        className="mt-3 items-center rounded-xl border border-emerald-700 py-2.5">
                        <Text className="text-xs font-extrabold text-emerald-800">
                          Accept Return Task
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))
              )}
            </View>

            {/* Driver Earnings */}
            <View className="mt-5 rounded-3xl border border-emerald-200 bg-white p-4">
              <Text className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Driver Return-Path Earnings Summary
              </Text>
              <View className="mt-3 flex-row gap-2">
                <View className="flex-1 rounded-2xl bg-emerald-50 p-3">
                  <Text className="text-[11px] font-semibold text-emerald-800">Earned (Completed)</Text>
                  <Text className="mt-1 text-lg font-extrabold text-emerald-950">
                    ₹{earnings?.earnedInr ?? 0}
                  </Text>
                </View>
                <View className="flex-1 rounded-2xl bg-slate-50 p-3">
                  <Text className="text-[11px] font-semibold text-slate-600">Accepted Pending</Text>
                  <Text className="mt-1 text-lg font-extrabold text-slate-900">
                    ₹{earnings?.pendingInr ?? 0}
                  </Text>
                </View>
                <View className="flex-1 rounded-2xl bg-blue-50 p-3">
                  <Text className="text-[11px] font-semibold text-blue-700">Empty km Converted</Text>
                  <Text className="mt-1 text-lg font-extrabold text-blue-900">
                    {earnings?.emptyKmConverted ?? 0} km
                  </Text>
                </View>
              </View>
              <Text className="mt-2.5 text-[11px] text-slate-500">{earnings?.note}</Text>
            </View>

            <Pressable
              onPress={() => router.push('/(home)/rural-demo')}
              className="mt-4 items-center rounded-2xl border border-emerald-200 bg-white py-3.5">
              <Text className="text-xs font-extrabold text-emerald-900">
                Compare Nearest vs Cluster Paid km/trip →
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
