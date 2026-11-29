import { CampDay, CampEvent } from '../types';

export const CAMP_DAYS: { id: CampDay; label: string; shortLabel: string; hint: string }[] = [
  { id: 'torsdag', label: 'Torsdag', shortLabel: 'Tor', hint: 'Oppstart & kveldsøkt' },
  { id: 'fredag', label: 'Fredag', shortLabel: 'Fre', hint: 'Heldag / ettermiddagsøkt' },
  { id: 'lørdag', label: 'Lørdag', shortLabel: 'Lør', hint: 'Hoveddag & festmiddag' },
  { id: 'søndag', label: 'Søndag', shortLabel: 'Søn', hint: 'Avslutning & gradering' },
];

export const ALL_CAMP_DAYS: CampDay[] = ['torsdag', 'fredag', 'lørdag', 'søndag'];

export const CAMP_EVENT_TYPES = [
  'Sommerleir',
  'Helgesamling',
  'Instruktørsamling',
  'Graderingssamling',
  'Ungdomsleir',
  'Annet arrangement',
];

export interface CampPriceBreakdown {
  dayCount: number;
  isFullCamp: boolean;
  perDayRate: number;
  regularDaysTotal: number;
  trainingPrice: number;
  discountAmount: number;
  dinnerCost: number;
  totalPrice: number;
}

export function sortCampDays(days: CampDay[]): CampDay[] {
  return ALL_CAMP_DAYS.filter((d) => days.includes(d));
}

export function calculateCampPrice(params: {
  days: CampDay[];
  isYouth: boolean;
  includeDinner: boolean;
  event: Pick<
    CampEvent,
    'pricePerDay' | 'youthPricePerDay' | 'fullCampDiscountPrice' | 'fullCampYouthPrice' | 'dinnerPrice'
  >;
}): CampPriceBreakdown {
  const uniqueDays = sortCampDays(Array.from(new Set(params.days)));
  const dayCount = uniqueDays.length;
  const isFullCamp = dayCount === ALL_CAMP_DAYS.length;

  const perDayRate = Math.max(
    0,
    Number(params.isYouth ? params.event.youthPricePerDay : params.event.pricePerDay) || 0
  );
  const regularDaysTotal = dayCount * perDayRate;

  const fullCampPrice = Math.max(
    0,
    Number(params.isYouth ? params.event.fullCampYouthPrice : params.event.fullCampDiscountPrice) || 0
  );

  const trainingPrice = isFullCamp ? Math.min(regularDaysTotal, fullCampPrice) : regularDaysTotal;
  const discountAmount = isFullCamp ? Math.max(0, regularDaysTotal - trainingPrice) : 0;
  const dinnerCost = params.includeDinner ? Math.max(0, Number(params.event.dinnerPrice) || 0) : 0;
  const totalPrice = trainingPrice + dinnerCost;

  return {
    dayCount,
    isFullCamp,
    perDayRate,
    regularDaysTotal,
    trainingPrice,
    discountAmount,
    dinnerCost,
    totalPrice,
  };
}
