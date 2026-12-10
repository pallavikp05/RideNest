type LocationModule = {
  Accuracy: { Balanced: number };
  requestForegroundPermissionsAsync: () => Promise<{ granted: boolean }>;
  getCurrentPositionAsync: (options: { accuracy: number }) => Promise<{ coords: { latitude: number; longitude: number } }>;
};

declare const require: (id: string) => LocationModule;

// Keep Expo's native module behind this adapter so the app can still show the
// permission-denied fallback when optional native packages are not installed.
export const DeviceLocation = require('expo-location');
