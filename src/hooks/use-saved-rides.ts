import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getSavedRides, type SavedRide } from '@/storage/ride-storage';

export function useSavedRides(userId: string | undefined) {
  const [rides, setRides] = useState<SavedRide[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        setRides([]);
        setError(null);
        setIsLoading(false);
        return;
      }

      let isFocused = true;
      setIsLoading(true);
      setError(null);

      void getSavedRides(userId)
        .then((savedRides) => {
          if (isFocused) setRides(savedRides);
        })
        .catch((loadError: unknown) => {
          if (isFocused) {
            setError(
              loadError instanceof Error ? loadError.message : 'Could not load saved rides.'
            );
          }
        })
        .finally(() => {
          if (isFocused) setIsLoading(false);
        });

      return () => {
        isFocused = false;
      };
    }, [userId])
  );

  return { rides, isLoading, error };
}
