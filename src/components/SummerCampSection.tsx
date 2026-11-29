import React, { useState, useMemo } from 'react';
import {
  SummerCampInfo,
  ClubConfig,
  VippsProduct,
  CampPhoto,
  CampEvent,
  CampDay,
  CampRegistration,
} from '../types';
import { initialCampEvent, STANDARD_RANKS } from '../data/initialData';
import { CAMP_DAYS, calculateCampPrice, sortCampDays } from '../lib/campPricing';
import { 
  Sun, 
  Calendar, 
  MapPin, 
  Check, 
  QrCode, 
  Award, 
  Clock, 
  ChevronRight,
  ChevronLeft,
  Edit3,
  CheckCircle2,
  Camera,
  X,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface SummerCampSectionProps {
  camp: SummerCampInfo;
  clubConfig: ClubConfig;
  activeEvent?: CampEvent;
  onSubmitRegistration: (
    reg: Omit<CampRegistration, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<{ success: boolean; registration?: CampRegistration; error?: string }>;
  onOpenAdmin: () => void;
  onPayVipps: (product: VippsProduct) => void;
}

const RANK_OPTIONS = [
  ...STANDARD_RANKS,
  '5. dan Sort belte (Godan)',
  '6. dan Sort belte (Rokudan)',
  'Annen grad / Nybegynner',
];

export const SummerCampSection: React.FC<SummerCampSectionProps> = ({
  camp,
  clubConfig,
  activeEvent,
  onSubmitRegistration,
  onOpenAdmin,
  onPayVipps,
}) => {
  const currentEvent: CampEvent = activeEvent || {
    ...initialCampEvent,
    title: `Sommerleir ${camp.year}`,
    dateRange: camp.dates,
    location: `${camp.location}, ${camp.city}`,
    pricePerDay: camp.prices.singleDayAdult,
    fullCampDiscountPrice: camp.prices.fullCampAdult,
    fullCampYouthPrice: camp.prices.fullCampYouth,
    dinnerPrice: camp.prices.dinnerParty,
  };

  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('alle');
  const [selectedPhotoCategory, setSelectedPhotoCategory] = useState<string>('alle');
  const [activePhoto, setActivePhoto] = useState<CampPhoto | null>(null);

  // Registration state (Thursday - Sunday + instructor + club + dynamic discount)
  const [selectedDays, setSelectedDays] = useState<CampDay[]>([
    'torsdag',
    'fredag',
    'lørdag',
    'søndag',
  ]);
  const [isYouth, setIsYouth] = useState(false);
  const [includeDinner, setIncludeDinner] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [registeredRecord, setRegisteredRecord] = useState<CampRegistration | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    club: clubConfig.clubName || 'Risør Ju Jutsu Klubb',
    rank: RANK_OPTIONS[1],
    wantsToInstruct: false,
    instructorNote: '',
    notes: '',
  });

  const priceBreakdown = useMemo(
    () =>
      calculateCampPrice({
        days: selectedDays,
        isYouth,
        includeDinner,
        event: currentEvent,
      }),
    [selectedDays, isYouth, includeDinner, currentEvent]
  );

  const maxFullCampDiscountAdult = Math.max(
    0,
    currentEvent.pricePerDay * 4 - currentEvent.fullCampDiscountPrice
  );
  const maxFullCampDiscountYouth = Math.max(
    0,
    currentEvent.youthPricePerDay * 4 - currentEvent.fullCampYouthPrice
  );
  const activeMaxSavings = isYouth ? maxFullCampDiscountYouth : maxFullCampDiscountAdult;

  const toggleDay = (day: CampDay) => {
    setSubmitError('');
    setSelectedDays((prev) => {
      const exists = prev.includes(day);
      if (exists && prev.length === 1) {
        return prev; // Keep at least 1 day selected
      }
      const next = exists ? prev.filter((d) => d !== day) : [...prev, day];
      return sortCampDays(next);
    });
  };

  const selectFullCamp = () => {
    setSubmitError('');
    setSelectedDays(['torsdag', 'fredag', 'lørdag', 'søndag']);
  };

  const getPackagePrice = () => priceBreakdown.totalPrice;

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!formData.name.trim() || !formData.phone.trim() || !formData.email.trim() || !formData.club.trim()) {
      setSubmitError('Vennligst fyll ut navn, mobilnummer, e-post og klubb.');
      return;
    }

    if (selectedDays.length === 0) {
      setSubmitError('Velg minst én treningsdag (torsdag–søndag).');
      return;
    }

    setIsSubmitting(true);
    const res = await onSubmitRegistration({
      eventId: currentEvent.id,
      eventTitle: currentEvent.title,
      eventDateRange: currentEvent.dateRange,
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      club: formData.club.trim(),
      rank: formData.rank,
      wantsToInstruct: formData.wantsToInstruct,
      instructorNote: formData.wantsToInstruct ? formData.instructorNote.trim() || undefined : undefined,
      days: sortCampDays(selectedDays),
      isFullCamp: priceBreakdown.isFullCamp,
      isYouth,
      includeDinner,
      basePrice: priceBreakdown.regularDaysTotal,
      discountAmount: priceBreakdown.discountAmount,
      calculatedPrice: priceBreakdown.totalPrice,
      paymentStatus: 'unpaid',
      notes: formData.notes.trim() || undefined,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setSubmitError(
        res.error || 'Kunne ikke lagre påmeldingen akkurat nå. Vennligst prøv igjen.'
      );
      return;
    }

    try {
      confetti({
        particleCount: 90,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#ff5b24', '#f59e0b', '#10b981'],
      });
    } catch {
      // ignore
    }

    setRegisteredRecord(res.registration || null);
  };

  const handleResetFormForAnother = () => {
    setRegisteredRecord(null);
    setFormData({
      name: '',
      phone: '',
      email: '',
      club: clubConfig.clubName || 'Risør Ju Jutsu Klubb',
      rank: RANK_OPTIONS[1],
      wantsToInstruct: false,
      instructorNote: '',
      notes: '',
    });
  };

  const handleStartVippsForCamp = () => {
    const amountToPay = registeredRecord ? registeredRecord.calculatedPrice : getPackagePrice();
    const attendeeName = registeredRecord ? registeredRecord.name : formData.name || 'utøver';
    const daySummary = registeredRecord
      ? registeredRecord.isFullCamp
        ? 'Hele leiren (Tor–Søn)'
        : `${registeredRecord.days.length} dager`
      : priceBreakdown.isFullCamp
      ? 'Hele leiren (Tor–Søn)'
      : `${priceBreakdown.dayCount} dager`;

    const product: VippsProduct = {
      id: `camp-${currentEvent.id}-${priceBreakdown.isFullCamp ? 'full' : priceBreakdown.dayCount}`,
      title: `${currentEvent.title} (${daySummary})`,
      category: 'leir',
      amount: amountToPay,
      description: `Påmelding for ${attendeeName}. Middag: ${includeDinner ? 'Ja' : 'Nei'}.`,
    };
    onPayVipps(product);
  };

  // Schedule filtering
  const filteredSchedule = camp.schedule.filter(
    (item) => selectedDayFilter === 'alle' || item.day === selectedDayFilter
  );

  // Gallery filtering
  const filteredGallery = (camp.gallery || []).filter(
    (photo) => selectedPhotoCategory === 'alle' || photo.category === selectedPhotoCategory
  );

  const activePhotoIndex = (camp.gallery || []).findIndex((p) => p.id === activePhoto?.id);

  const handleNextPhoto = () => {
    if (!camp.gallery || camp.gallery.length === 0) return;
    if (activePhotoIndex >= 0 && activePhotoIndex < camp.gallery.length - 1) {
      setActivePhoto(camp.gallery[activePhotoIndex + 1]);
    } else {
      setActivePhoto(camp.gallery[0]);
    }
  };

  const handlePrevPhoto = () => {
    if (!camp.gallery || camp.gallery.length === 0) return;
    if (activePhotoIndex > 0) {
      setActivePhoto(camp.gallery[activePhotoIndex - 1]);
    } else {
      setActivePhoto(camp.gallery[camp.gallery.length - 1]);
    }
  };

  return (
    <div className="bg-stone-50 text-stone-900 min-h-screen">
      {/* Hero Banner */}
      <section className="bg-stone-900 text-stone-100 py-16 border-b border-stone-800 relative overflow-hidden">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <img
            src="https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=1800&q=80"
            alt="Sommerleir Ju Jitsu"
            className="w-full h-full object-cover grayscale"
          />
        </div>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-wrap items-center gap-4 mb-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-semibold uppercase tracking-wider border border-amber-500/30">
              <Sun className="w-3.5 h-3.5" />
              <span>{currentEvent.eventType} • {currentEvent.title}</span>
            </div>
            
            <button
              onClick={onOpenAdmin}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs transition-colors border border-stone-700 cursor-pointer"
              title="Vedlikehold sommerleir, påmeldinger og instruktørdetaljer"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-400" />
              <span>Admin: Påmeldinger & Info</span>
            </button>
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-3">
            {currentEvent.title}
          </h1>
          <p className="text-amber-400 text-lg sm:text-xl font-medium mb-4">
            Tema: {camp.theme}
          </p>

          <div className="flex flex-wrap items-center gap-6 text-xs text-stone-300">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-white text-sm">{currentEvent.dateRange || camp.dates}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400" />
              <span>{currentEvent.location || `${camp.location}, ${camp.city}`}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-emerald-400 font-bold">{camp.status}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Guest Instructor Highlight: Soke Yamaue */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white rounded-3xl border-2 border-amber-500/40 p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 bg-amber-500 text-stone-950 text-[10px] font-extrabold uppercase px-4 py-1 rounded-bl-2xl tracking-wider">
            Æresgjest & Hovedlærer
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl bg-stone-900 border-2 border-amber-500/50 overflow-hidden shrink-0 shadow-md">
              <img
                src="https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=400&q=80"
                alt={camp.specialGuest}
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="space-y-1.5 text-center sm:text-left flex-1">
              <div className="text-xs font-mono font-bold text-amber-700 uppercase tracking-widest">
                Stilartsoverhode fra Hombu Dojo København
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-stone-900">
                {camp.specialGuest}
              </h2>
              <p className="text-xs text-stone-500 font-medium">
                {camp.specialGuestRole}
              </p>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed pt-1 max-w-2xl">
                Soke Yamaue tar nok en gang turen fra København til Risør for å lede den årlige 
                sommerleiren i Risørhallen. Leiren starter på torsdag og varer helt til og med søndag – med rabatt for deg som deltar hele leiren.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: Schedule of Activities */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Aktivitetsplan</span>
              <h3 className="font-heading text-2xl font-bold text-stone-900">
                Timeplan & Aktiviteter Dag for Dag
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Fire innholdsrike dager fra torsdag til og med søndag
              </p>
            </div>

            {/* Day filters */}
            <div className="flex flex-wrap gap-1.5">
              {['alle', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'].map((d) => (
                <button
                  key={d}
                  onClick={() => setSelectedDayFilter(d)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedDayFilter === d
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {d === 'alle' ? 'Hele leiren' : d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3.5">
            {filteredSchedule.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80 hover:border-amber-400/60 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-[200px]">
                  <span className="px-2.5 py-1 rounded-lg bg-stone-900 text-amber-400 font-bold text-xs uppercase font-mono">
                    {item.day}
                  </span>
                  <span className="text-xs font-mono font-bold text-stone-700 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    {item.time}
                  </span>
                </div>

                <div className="flex-1 space-y-0.5">
                  <h4 className="font-heading font-bold text-stone-900 text-sm">
                    {item.title}
                  </h4>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="text-xs text-stone-500 sm:text-right shrink-0">
                  <span className="text-[10px] text-stone-400 block uppercase">Instruktør</span>
                  <span className="font-semibold text-stone-800">{item.instructor}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION: Gallery of Photos from Previous Camps */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-amber-700 text-xs font-bold uppercase tracking-wider">
                <Camera className="w-4 h-4" />
                <span>Bildegalleri</span>
              </div>
              <h3 className="font-heading text-2xl font-bold text-stone-900">
                Glimt fra Tidligere Sommerleirer
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Bilder fra fellesøktene med Soke Yamaue, graderinger og den sosiale stemningen i Risør
              </p>
            </div>

            {/* Gallery Category filter */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'alle', label: 'Alle bilder' },
                { id: 'soke', label: 'Soke Yamaue' },
                { id: 'trening', label: 'Trening' },
                { id: 'gradering', label: 'Gradering' },
                { id: 'sosialt', label: 'Sosialt' },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedPhotoCategory(c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedPhotoCategory === c.id
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Photos Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGallery.map((photo) => (
              <div
                key={photo.id}
                onClick={() => setActivePhoto(photo)}
                className="group relative h-64 rounded-2xl overflow-hidden cursor-pointer border border-stone-200 shadow-sm hover:shadow-lg transition-all"
              >
                <img
                  src={photo.url}
                  alt={photo.title}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/20 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />
                
                {/* Year tag */}
                <div className="absolute top-3 left-3 bg-stone-900/80 backdrop-blur-md text-amber-400 font-mono text-[10px] font-bold px-2.5 py-1 rounded-lg border border-stone-700">
                  {photo.year}
                </div>

                {/* Bottom Title & Caption */}
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <h4 className="font-heading font-bold text-sm leading-snug group-hover:text-amber-400 transition-colors">
                    {photo.title}
                  </h4>
                  <p className="text-[11px] text-stone-300 line-clamp-1 mt-0.5">
                    {photo.caption}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox Modal for Photo Gallery */}
      {activePhoto && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-950/90 backdrop-blur-md overflow-y-auto animate-in fade-in"
          onClick={() => setActivePhoto(null)}
          role="dialog"
          aria-modal="true"
        >
          <div 
            className="bg-stone-900 text-white rounded-3xl max-w-3xl w-full border border-stone-800 shadow-2xl overflow-hidden relative flex flex-col my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Toolbar */}
            <div className="p-4 flex items-center justify-between border-b border-stone-800">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono text-xs font-bold">
                  {activePhoto.year}
                </span>
                <span className="text-xs text-stone-400">Sommerleir Fotoarkiv</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevPhoto}
                  className="p-1.5 rounded-lg bg-stone-800 text-stone-300 hover:text-white"
                  title="Forrige bilde"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={handleNextPhoto}
                  className="p-1.5 rounded-lg bg-stone-800 text-stone-300 hover:text-white"
                  title="Neste bilde"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActivePhoto(null)}
                  className="p-1.5 rounded-lg bg-stone-800 text-stone-300 hover:text-white ml-2"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Photo */}
            <div className="relative bg-black flex items-center justify-center max-h-[60vh] overflow-hidden">
              <img
                src={activePhoto.url}
                alt={activePhoto.title}
                className="max-h-[60vh] w-auto object-contain"
              />
            </div>

            {/* Bottom Caption */}
            <div className="p-5 bg-stone-900 border-t border-stone-800 space-y-1">
              <h4 className="font-heading font-bold text-base text-white">
                {activePhoto.title}
              </h4>
              <p className="text-xs text-stone-300 leading-relaxed">
                {activePhoto.caption}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: Registration & Vipps Payment */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-stone-900 text-white rounded-3xl p-6 sm:p-10 border border-stone-800 shadow-xl">
          <div className="flex flex-col lg:flex-row gap-10">
            {/* Left: Registration Form */}
            <div className="flex-1 space-y-6">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold uppercase mb-2 border border-amber-500/30">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{currentEvent.eventType} • {currentEvent.dateRange}</span>
                </div>
                <h3 className="font-heading text-2xl font-bold text-white">
                  Påmelding: {currentEvent.title}
                </h3>
                <p className="text-stone-400 text-xs mt-1">
                  Leiren går fra torsdag til og med søndag. Prisen beregnes etter antall dager – med helleir-rabatt når du velger alle fire dagene.
                </p>
              </div>

              {registeredRecord ? (
                <div className="bg-stone-800/90 border border-emerald-500/40 p-6 rounded-2xl text-center space-y-4">
                  <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-heading text-lg font-bold text-white">
                    Takk for påmeldingen, {registeredRecord.name}!
                  </h4>
                  <p className="text-xs text-stone-300 max-w-md mx-auto leading-relaxed">
                    Du er nå registrert på <strong>{registeredRecord.eventTitle}</strong> ({registeredRecord.club}, {registeredRecord.rank}).
                    Valgte dager:{' '}
                    <strong className="text-amber-300">
                      {registeredRecord.days
                        .map((d) => d.charAt(0).toUpperCase() + d.slice(1))
                        .join(', ')}
                    </strong>
                    {registeredRecord.wantsToInstruct && (
                      <span className="block mt-1 text-amber-300 font-semibold">
                        ✓ Registrert som interessert i å fungere som instruktør
                      </span>
                    )}
                  </p>
                  <div className="inline-block px-4 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs">
                    Totalt å betale via Vipps til <strong>#{clubConfig.vippsNumber}</strong>:{' '}
                    <strong className="text-amber-400 text-sm">{registeredRecord.calculatedPrice} kr</strong>
                    {registeredRecord.discountAmount > 0 && (
                      <span className="ml-2 text-emerald-400 font-semibold">
                        (Helleir-rabatt −{registeredRecord.discountAmount} kr inkludert)
                      </span>
                    )}
                  </div>

                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleStartVippsForCamp}
                      className="px-5 py-2.5 rounded-xl bg-[#ff5b24] text-white font-bold text-xs flex items-center gap-2 hover:bg-[#e04814] transition-colors cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                      Åpne Vipps QR-betaling nå
                    </button>
                    <button
                      type="button"
                      onClick={handleResetFormForAnother}
                      className="px-4 py-2.5 rounded-xl bg-stone-700 text-stone-300 text-xs font-semibold hover:bg-stone-600 cursor-pointer"
                    >
                      Meld på en deltaker til
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitRegistration} className="space-y-5">
                  {submitError && (
                    <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  {/* Step 1: Age category & Thursday-Sunday day selection */}
                  <div className="space-y-3 bg-stone-950/60 p-4 rounded-2xl border border-stone-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-stone-200">
                        1. Velg dager (Torsdag – Søndag):
                      </label>
                      <button
                        type="button"
                        onClick={selectFullCamp}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          priceBreakdown.isFullCamp
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {priceBreakdown.isFullCamp
                            ? `Hele leiren valgt (spar ${activeMaxSavings} kr!)`
                            : `Velg hele leiren (Tors–Søn) – spar ${activeMaxSavings} kr`}
                        </span>
                      </button>
                    </div>

                    {/* Age category toggle */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setIsYouth(false)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          !isYouth
                            ? 'bg-amber-500/20 border-amber-500 text-white'
                            : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-700'
                        }`}
                      >
                        Voksen ({currentEvent.pricePerDay} kr/dag • {currentEvent.fullCampDiscountPrice} kr hele)
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsYouth(true)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          isYouth
                            ? 'bg-amber-500/20 border-amber-500 text-white'
                            : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-700'
                        }`}
                      >
                        Barn / Ungdom t.o.m. 17 år ({currentEvent.youthPricePerDay} kr/dag • {currentEvent.fullCampYouthPrice} kr hele)
                      </button>
                    </div>

                    {/* Thursday to Sunday checkboxes */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {CAMP_DAYS.map((d) => {
                        const checked = selectedDays.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => toggleDay(d.id)}
                            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer relative ${
                              checked
                                ? 'bg-amber-500/20 border-amber-500 text-white shadow-sm'
                                : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-700'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-white">{d.label}</span>
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center border ${
                                  checked
                                    ? 'bg-amber-500 border-amber-500 text-stone-950'
                                    : 'border-stone-600'
                                }`}
                              >
                                {checked && <Check className="w-3 h-3 stroke-[3]" />}
                              </span>
                            </div>
                            <span className="block text-[10px] text-stone-400 mt-1">
                              {d.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Dinner party checkbox */}
                    <label className="flex items-center gap-3 p-3 bg-stone-900 rounded-2xl border border-stone-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeDinner}
                        onChange={(e) => setIncludeDinner(e.target.checked)}
                        className="w-4 h-4 rounded text-amber-500 focus:ring-0 cursor-pointer"
                      />
                      <div className="text-xs text-stone-300">
                        <span className="font-bold text-white">
                          Inkluder festmiddag lørdag kveld
                        </span>{' '}
                        (+{currentEvent.dinnerPrice} kr)
                        <span className="block text-[11px] text-stone-400">
                          Felles middag og sosial hygge på tvers av klubbene
                        </span>
                      </div>
                    </label>

                    {/* Live Price Breakdown */}
                    <div className="p-3.5 rounded-2xl bg-stone-900 border border-stone-800 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-stone-300">
                        <span>
                          Trening ({priceBreakdown.dayCount}{' '}
                          {priceBreakdown.dayCount === 1 ? 'dag' : 'dager'} ×{' '}
                          {priceBreakdown.perDayRate} kr)
                        </span>
                        <span className="font-mono">{priceBreakdown.regularDaysTotal} kr</span>
                      </div>
                      {priceBreakdown.discountAmount > 0 && (
                        <div className="flex items-center justify-between text-emerald-400 font-bold">
                          <span>Helleir-rabatt (alle 4 dager Torsdag–Søndag)</span>
                          <span className="font-mono">−{priceBreakdown.discountAmount} kr</span>
                        </div>
                      )}
                      {priceBreakdown.dinnerCost > 0 && (
                        <div className="flex items-center justify-between text-stone-300">
                          <span>Festmiddag lørdag</span>
                          <span className="font-mono">+{priceBreakdown.dinnerCost} kr</span>
                        </div>
                      )}
                      <div className="pt-2 border-t border-stone-800 flex items-center justify-between">
                        <span className="font-bold text-white">Totalt å betale</span>
                        <span className="font-extrabold text-amber-400 text-base">
                          {priceBreakdown.totalPrice} kr
                        </span>
                      </div>
                      {selectedDays.length === 3 && activeMaxSavings > 0 && (
                        <p className="text-[11px] text-amber-300 pt-1">
                          Tips: Du har valgt 3 dager ({priceBreakdown.regularDaysTotal} kr). Velger du alle 4 dagene (Torsdag–Søndag) får du helleir-rabatt og betaler kun{' '}
                          <strong>
                            {isYouth
                              ? currentEvent.fullCampYouthPrice
                              : currentEvent.fullCampDiscountPrice}{' '}
                            kr
                          </strong>{' '}
                          for treningen!
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Step 2: Participant info */}
                  <div className="space-y-3">
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-200">
                      2. Deltakeropplysninger:
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1 font-medium">
                          Fullt navn *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ditt navn"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white text-xs focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1 font-medium">
                          Mobilnummer *
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="+47 000 00 000"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white text-xs focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1 font-medium">
                          E-postadresse *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="din.epost@example.no"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white text-xs focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1 font-medium">
                          Klubb *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="F.eks. Risør Ju Jutsu Klubb"
                          value={formData.club}
                          onChange={(e) => setFormData({ ...formData, club: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white text-xs focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1 font-medium">
                          Nåværende grad / beltegrad *
                        </label>
                        <select
                          value={formData.rank}
                          onChange={(e) => setFormData({ ...formData, rank: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white text-xs focus:outline-none focus:border-amber-500"
                        >
                          {RANK_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-stone-400 mb-1 font-medium">
                          Kommentar / allergier / overnatting
                        </label>
                        <input
                          type="text"
                          placeholder="F.eks. overnatter i dojo, allergi..."
                          value={formData.notes}
                          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white text-xs focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    {/* Instructor volunteer checkbox */}
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                      <label className="flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.wantsToInstruct}
                          onChange={(e) =>
                            setFormData({ ...formData, wantsToInstruct: e.target.checked })
                          }
                          className="mt-0.5 w-4 h-4 rounded text-amber-500 focus:ring-0 cursor-pointer"
                        />
                        <div className="text-xs">
                          <span className="font-bold text-amber-300 flex items-center gap-1.5">
                            <Award className="w-3.5 h-3.5" />
                            <span>Jeg ønsker / kan fungere som instruktør på leiren</span>
                          </span>
                          <span className="block text-[11px] text-stone-300 mt-0.5">
                            Huk av hvis du har instruktørerfaring og vil bidra med en økt eller som hjelpeinstruktør.
                          </span>
                        </div>
                      </label>

                      {formData.wantsToInstruct && (
                        <input
                          type="text"
                          placeholder="Hvilke dager eller tema kan du eventuelt instruere i?"
                          value={formData.instructorNote}
                          onChange={(e) =>
                            setFormData({ ...formData, instructorNote: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-amber-500/40 text-white text-xs focus:outline-none focus:border-amber-400"
                        />
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 font-bold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>
                      {isSubmitting
                        ? 'Registrerer påmelding...'
                        : `Bekreft påmelding (${getPackagePrice()} kr)`}
                    </span>
                    <ChevronRight className="w-4 h-4 text-stone-900" />
                  </button>
                </form>
              )}
            </div>

            {/* Right: Quick Vipps Card */}
            <div className="lg:w-72 bg-stone-950 p-6 rounded-3xl border border-stone-800 flex flex-col justify-between text-center space-y-4">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#ff5b24]/20 text-[#ff5b24] flex items-center justify-center mx-auto mb-3 font-bold">
                  v:
                </div>
                <h4 className="font-heading font-bold text-base text-white">Betal med Vipps</h4>
                <p className="text-xs text-stone-400 mt-1">
                  Klubbens Vippsnummer:
                </p>
                <div className="mt-2 py-2 px-3 bg-stone-900 rounded-xl border border-stone-800 font-mono font-extrabold text-[#ff5b24] text-lg">
                  #{clubConfig.vippsNumber}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-stone-900/60 border border-stone-800 text-xs text-stone-400 text-left space-y-1">
                <p className="text-stone-300 font-medium">Slik vippser du leiren:</p>
                <p>1. Åpne Vipps-appen på mobilen</p>
                <p>2. Tast <strong>#{clubConfig.vippsNumber}</strong></p>
                <p>
                  3. Skriv inn beløpet:{' '}
                  <strong>
                    {registeredRecord ? registeredRecord.calculatedPrice : getPackagePrice()} kr
                  </strong>
                </p>
                <p>
                  4. Skriv «{currentEvent.title} -{' '}
                  {registeredRecord?.name || formData.name || 'Ditt navn'}» i meldingen
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartVippsForCamp}
                className="w-full py-2.5 rounded-xl bg-[#ff5b24] hover:bg-[#e04814] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow"
              >
                <QrCode className="w-4 h-4" />
                <span>Vis Vipps QR-kode</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
