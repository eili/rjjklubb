import { useState, useEffect, useMemo, useCallback } from 'react';
import { CampEvent, CampRegistration, CampPaymentStatus, SummerCampInfo } from '../types';
import { initialCampEvent } from '../data/initialData';
import {
  subscribeToCampEvents,
  subscribeToCampRegistrations,
  ensureDefaultCampEventInFirestore,
  saveCampEventToFirestore,
  setCampEventStatusInFirestore,
  deleteCampEventFromFirestore,
  submitCampRegistrationToFirestore,
  updateCampRegistrationInFirestore,
  deleteCampRegistrationFromFirestore,
} from '../lib/firebase';

export function useCampEventsAndRegistrations(isAdmin: boolean, summerCamp: SummerCampInfo) {
  const [campEvents, setCampEvents] = useState<CampEvent[]>([]);
  const [campRegistrations, setCampRegistrations] = useState<CampRegistration[]>([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);

  // Public subscription to /campEvents so visitors always see the active event & pricing
  useEffect(() => {
    const unsub = subscribeToCampEvents(
      (events) => {
        setCampEvents(events);
        setEventsLoaded(true);
      },
      () => {
        setEventsLoaded(true);
      }
    );
    return () => unsub();
  }, []);

  // Ensure default 2026 event exists in Firestore when an admin logs in
  useEffect(() => {
    if (!isAdmin) return;
    ensureDefaultCampEventInFirestore();
  }, [isAdmin]);

  // Admin-only subscription to /campRegistrations (PII isolated)
  useEffect(() => {
    if (!isAdmin) {
      setCampRegistrations([]);
      return;
    }
    const unsub = subscribeToCampRegistrations((regs) => {
      setCampRegistrations(regs);
    });
    return () => unsub();
  }, [isAdmin]);

  // Active event exposed to public registration page (falls back cleanly to initialCampEvent synced with SummerCampInfo)
  const activeCampEvent = useMemo<CampEvent>(() => {
    const foundActive = campEvents.find((e) => e.status === 'active');
    if (foundActive) return foundActive;

    return {
      ...initialCampEvent,
      title: `Sommerleir ${summerCamp.year || 2026}`,
      dateRange: summerCamp.dates || initialCampEvent.dateRange,
      location: `${summerCamp.location || 'Risørhallen'}, ${summerCamp.city || 'Risør'}`,
      fullCampDiscountPrice: summerCamp.prices?.fullCampAdult ?? initialCampEvent.fullCampDiscountPrice,
      fullCampYouthPrice: summerCamp.prices?.fullCampYouth ?? initialCampEvent.fullCampYouthPrice,
      pricePerDay: summerCamp.prices?.singleDayAdult ?? initialCampEvent.pricePerDay,
      dinnerPrice: summerCamp.prices?.dinnerParty ?? initialCampEvent.dinnerPrice,
    };
  }, [campEvents, summerCamp]);

  // Ensure admin list always shows at least the default event if /campEvents hasn't been fetched yet
  const effectiveCampEvents = useMemo<CampEvent[]>(() => {
    if (campEvents.length > 0) return campEvents;
    return [activeCampEvent];
  }, [campEvents, activeCampEvent]);

  const saveCampEvent = useCallback(
    async (event: CampEvent, options?: { archiveOtherActive?: boolean }) => {
      return saveCampEventToFirestore(event, options);
    },
    []
  );

  const setCampEventStatus = useCallback(async (eventId: string, status: 'active' | 'archived') => {
    return setCampEventStatusInFirestore(eventId, status);
  }, []);

  const deleteCampEvent = useCallback(async (eventId: string) => {
    return deleteCampEventFromFirestore(eventId);
  }, []);

  const addRegistration = useCallback(
    async (
      reg: Omit<CampRegistration, 'id' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        createdAt?: string;
      }
    ) => {
      return submitCampRegistrationToFirestore(reg);
    },
    []
  );

  const updateRegistration = useCallback(async (reg: CampRegistration) => {
    return updateCampRegistrationInFirestore(reg);
  }, []);

  const updatePaymentStatus = useCallback(
    async (reg: CampRegistration, paymentStatus: CampPaymentStatus) => {
      return updateCampRegistrationInFirestore({ ...reg, paymentStatus });
    },
    []
  );

  const deleteRegistration = useCallback(async (id: string) => {
    return deleteCampRegistrationFromFirestore(id);
  }, []);

  return {
    campEvents: effectiveCampEvents,
    eventsLoaded,
    activeCampEvent,
    campRegistrations,
    saveCampEvent,
    setCampEventStatus,
    deleteCampEvent,
    addRegistration,
    updateRegistration,
    updatePaymentStatus,
    deleteRegistration,
  };
}
