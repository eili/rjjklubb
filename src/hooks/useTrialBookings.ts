import { useState, useEffect, useCallback } from 'react';
import { TrialBooking } from '../types';
import {
  subscribeToTrialBookings,
  updateTrialBookingInFirestore,
  deleteTrialBookingFromFirestore,
} from '../lib/firebase';

export function useTrialBookings(enabled: boolean = false) {
  const [trialBookings, setTrialBookings] = useState<TrialBooking[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Only subscribe to trial bookings when authenticated as admin
  useEffect(() => {
    if (!enabled) {
      setTrialBookings([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const unsubscribe = subscribeToTrialBookings(
      (bookings) => {
        setIsLoading(false);
        setTrialBookings(bookings || []);
      },
      (err) => {
        setIsLoading(false);
        console.warn('Could not load trial bookings from Firestore:', err);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const updateStatus = useCallback(
    async (id: string, status: 'pending' | 'confirmed' | 'completed') => {
      if (!enabled) return;
      setTrialBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
      await updateTrialBookingInFirestore(id, { status });
    },
    [enabled]
  );

  const deleteBooking = useCallback(
    async (id: string) => {
      if (!enabled) return;
      setTrialBookings((prev) => prev.filter((b) => b.id !== id));
      await deleteTrialBookingFromFirestore(id);
    },
    [enabled]
  );

  const pendingCount = trialBookings.filter((b) => b.status === 'pending').length;

  return {
    trialBookings,
    isLoading,
    updateStatus,
    deleteBooking,
    pendingCount,
  };
}
