import React, { useState, useMemo, useEffect } from 'react';
import {
  CampDay,
  CampEvent,
  CampPaymentStatus,
  CampRegistration,
} from '../types';
import { STANDARD_RANKS } from '../data/initialData';
import {
  CAMP_DAYS,
  CAMP_EVENT_TYPES,
  calculateCampPrice,
  sortCampDays,
} from '../lib/campPricing';
import {
  Users,
  Calendar,
  Plus,
  Search,
  Download,
  Copy,
  Check,
  Edit2,
  Trash2,
  Archive,
  RotateCcw,
  Award,
  Phone,
  Mail,
  Building2,
  CheckCircle2,
  Clock,
  Sparkles,
  X,
  AlertCircle,
  Printer,
  Utensils,
} from 'lucide-react';

interface CampRegistrationsManagerProps {
  events: CampEvent[];
  registrations: CampRegistration[];
  onSaveEvent: (
    event: CampEvent,
    options?: { archiveOtherActive?: boolean }
  ) => Promise<{ success: boolean; error?: string }>;
  onSetEventStatus: (
    eventId: string,
    status: 'active' | 'archived'
  ) => Promise<{ success: boolean; error?: string }>;
  onDeleteEvent: (eventId: string) => Promise<boolean>;
  onAddRegistration: (
    reg: Omit<CampRegistration, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<{ success: boolean; registration?: CampRegistration; error?: string }>;
  onUpdateRegistration: (
    reg: CampRegistration
  ) => Promise<{ success: boolean; error?: string }>;
  onUpdatePaymentStatus: (
    reg: CampRegistration,
    status: CampPaymentStatus
  ) => Promise<{ success: boolean; error?: string }>;
  onDeleteRegistration: (id: string) => Promise<boolean>;
}

const ALL_RANKS = [
  ...STANDARD_RANKS,
  '5. dan Sort belte (Godan)',
  '6. dan Sort belte (Rokudan)',
  'Annen grad / Nybegynner',
];

function getRankBadgeClass(rank: string): string {
  const r = rank.toLowerCase();
  if (r.includes('dan') || r.includes('sort')) {
    return 'bg-stone-900 text-amber-300 border-amber-500/40';
  }
  if (r.includes('brun')) {
    return 'bg-amber-950 text-amber-100 border-amber-800';
  }
  if (r.includes('blå')) {
    return 'bg-blue-100 text-blue-900 border-blue-300';
  }
  if (r.includes('grønn')) {
    return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  }
  if (r.includes('oransje')) {
    return 'bg-orange-100 text-orange-900 border-orange-300';
  }
  if (r.includes('gul')) {
    return 'bg-yellow-100 text-yellow-900 border-yellow-300';
  }
  return 'bg-stone-100 text-stone-800 border-stone-300';
}

export const CampRegistrationsManager: React.FC<CampRegistrationsManagerProps> = ({
  events,
  registrations,
  onSaveEvent,
  onSetEventStatus,
  onDeleteEvent,
  onAddRegistration,
  onUpdateRegistration,
  onUpdatePaymentStatus,
  onDeleteRegistration,
}) => {
  // Selected event defaults to the active event
  const [selectedEventId, setSelectedEventId] = useState<string>('');

  useEffect(() => {
    if (events.length === 0) return;
    const stillExists = events.some((e) => e.id === selectedEventId);
    if (!stillExists) {
      const active = events.find((e) => e.status === 'active') || events[0];
      setSelectedEventId(active.id);
    }
  }, [events, selectedEventId]);

  const selectedEvent = useMemo<CampEvent | undefined>(
    () => events.find((e) => e.id === selectedEventId) || events[0],
    [events, selectedEventId]
  );

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [dayFilter, setDayFilter] = useState<'alle' | 'full' | CampDay>('alle');
  const [onlyInstructors, setOnlyInstructors] = useState(false);
  const [paymentFilter, setPaymentFilter] = useState<'alle' | CampPaymentStatus>('alle');

  // Toast & errors
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedEmails, setCopiedEmails] = useState(false);

  // Create / Edit Event Modal
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CampEvent | null>(null);
  const [archivePreviousOnSave, setArchivePreviousOnSave] = useState(true);
  const [isSavingEvent, setIsSavingEvent] = useState(false);

  // Create / Edit Registration Modal
  const [showRegModal, setShowRegModal] = useState(false);
  const [editingReg, setEditingReg] = useState<CampRegistration | null>(null);
  const [isSavingReg, setIsSavingReg] = useState(false);

  const [regForm, setRegForm] = useState<{
    name: string;
    phone: string;
    email: string;
    club: string;
    rank: string;
    wantsToInstruct: boolean;
    instructorNote: string;
    days: CampDay[];
    isYouth: boolean;
    includeDinner: boolean;
    paymentStatus: CampPaymentStatus;
    notes: string;
  }>({
    name: '',
    phone: '',
    email: '',
    club: 'Risør Ju Jutsu Klubb',
    rank: STANDARD_RANKS[1],
    wantsToInstruct: false,
    instructorNote: '',
    days: ['torsdag', 'fredag', 'lørdag', 'søndag'],
    isYouth: false,
    includeDinner: true,
    paymentStatus: 'unpaid',
    notes: '',
  });

  const showSuccess = (msg: string) => {
    setErrorMsg('');
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 3500);
  };

  // Registrations belonging to the currently selected event
  const eventRegistrations = useMemo(() => {
    if (!selectedEvent) return [];
    return registrations.filter((r) => r.eventId === selectedEvent.id);
  }, [registrations, selectedEvent]);

  // Count registrations per event for selector labels
  const countsByEvent = useMemo(() => {
    const map: Record<string, number> = {};
    registrations.forEach((r) => {
      map[r.eventId] = (map[r.eventId] || 0) + 1;
    });
    return map;
  }, [registrations]);

  // KPI stats for selected event
  const stats = useMemo(() => {
    const total = eventRegistrations.length;
    const fullCampCount = eventRegistrations.filter((r) => r.isFullCamp).length;
    const instructorCount = eventRegistrations.filter((r) => r.wantsToInstruct).length;
    const dinnerCount = eventRegistrations.filter((r) => r.includeDinner).length;

    const dayCounts: Record<CampDay, number> = {
      torsdag: 0,
      fredag: 0,
      lørdag: 0,
      søndag: 0,
    };
    let expectedTotal = 0;
    let paidTotal = 0;

    eventRegistrations.forEach((r) => {
      (r.days || []).forEach((d) => {
        if (dayCounts[d] !== undefined) dayCounts[d]++;
      });
      if (r.paymentStatus !== 'exempt') {
        expectedTotal += r.calculatedPrice || 0;
      }
      if (r.paymentStatus === 'paid') {
        paidTotal += r.calculatedPrice || 0;
      }
    });

    return {
      total,
      fullCampCount,
      instructorCount,
      dinnerCount,
      dayCounts,
      expectedTotal,
      paidTotal,
    };
  }, [eventRegistrations]);

  // Filtered registrations
  const filteredRegistrations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return eventRegistrations.filter((r) => {
      if (q) {
        const hay = `${r.name} ${r.club} ${r.rank} ${r.phone} ${r.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dayFilter === 'full' && !r.isFullCamp) return false;
      if (
        dayFilter !== 'alle' &&
        dayFilter !== 'full' &&
        !(r.days || []).includes(dayFilter)
      ) {
        return false;
      }
      if (onlyInstructors && !r.wantsToInstruct) return false;
      if (paymentFilter !== 'alle' && r.paymentStatus !== paymentFilter) return false;
      return true;
    });
  }, [eventRegistrations, searchTerm, dayFilter, onlyInstructors, paymentFilter]);

  const activeEvents = events.filter((e) => e.status === 'active');
  const archivedEvents = events.filter((e) => e.status === 'archived');

  // Event modal handlers
  const handleOpenNewEvent = () => {
    const nextYear = new Date().getFullYear() + 1;
    setEditingEvent({
      id: `evt_${Date.now()}`,
      title: `Sommerleir ${nextYear}`,
      eventType: 'Sommerleir',
      dateRange: `Torsdag – Søndag juni ${nextYear}`,
      startDate: '',
      endDate: '',
      location: selectedEvent?.location || 'Risørhallen, Risør',
      status: 'active',
      pricePerDay: selectedEvent?.pricePerDay ?? 650,
      youthPricePerDay: selectedEvent?.youthPricePerDay ?? 450,
      fullCampDiscountPrice: selectedEvent?.fullCampDiscountPrice ?? 1850,
      fullCampYouthPrice: selectedEvent?.fullCampYouthPrice ?? 1200,
      dinnerPrice: selectedEvent?.dinnerPrice ?? 350,
      description: '',
      createdAt: new Date().toISOString(),
    });
    setArchivePreviousOnSave(true);
    setShowEventModal(true);
  };

  const handleOpenEditEvent = () => {
    if (!selectedEvent) return;
    setEditingEvent({ ...selectedEvent });
    setArchivePreviousOnSave(false);
    setShowEventModal(true);
  };

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editingEvent.title.trim() || !editingEvent.dateRange.trim()) return;
    setIsSavingEvent(true);
    setErrorMsg('');

    const isCreatingNew = !events.some((ev) => ev.id === editingEvent.id);
    const res = await onSaveEvent(editingEvent, {
      archiveOtherActive: isCreatingNew && archivePreviousOnSave && editingEvent.status === 'active',
    });

    setIsSavingEvent(false);
    if (res.success) {
      setSelectedEventId(editingEvent.id);
      setShowEventModal(false);
      setEditingEvent(null);
      showSuccess(
        isCreatingNew
          ? 'Nytt arrangement opprettet og satt klart for påmeldinger!'
          : 'Arrangement oppdatert!'
      );
    } else {
      setErrorMsg(res.error || 'Kunne ikke lagre arrangementet.');
    }
  };

  const handleToggleEventArchive = async () => {
    if (!selectedEvent) return;
    const nextStatus = selectedEvent.status === 'active' ? 'archived' : 'active';
    const confirmText =
      nextStatus === 'archived'
        ? `Arkivere "${selectedEvent.title}"? Listen og alle deltakere blir bevart i historikken.`
        : `Aktivere "${selectedEvent.title}" på nytt? Dette blir da det aktive arrangementet for nye påmeldinger.`;
    if (!confirm(confirmText)) return;

    const res = await onSetEventStatus(selectedEvent.id, nextStatus);
    if (res.success) {
      showSuccess(
        nextStatus === 'archived'
          ? `"${selectedEvent.title}" ble arkivert i historikken.`
          : `"${selectedEvent.title}" er nå aktivt arrangement.`
      );
    } else {
      setErrorMsg(res.error || 'Kunne ikke endre status på arrangementet.');
    }
  };

  const handleDeleteCurrentEvent = async () => {
    if (!selectedEvent) return;
    const count = eventRegistrations.length;
    if (count > 0) {
      alert(
        `Arrangementet har ${count} påmeldte deltakere og bør arkiveres for historikk i stedet for å slettes.`
      );
      return;
    }
    if (!confirm(`Slette det tomme arrangementet "${selectedEvent.title}"?`)) return;
    const ok = await onDeleteEvent(selectedEvent.id);
    if (ok) {
      showSuccess(`Arrangementet "${selectedEvent.title}" ble slettet.`);
    }
  };

  // Manual Registration modal handlers
  const handleOpenAddParticipant = () => {
    setEditingReg(null);
    setRegForm({
      name: '',
      phone: '',
      email: '',
      club: 'Risør Ju Jutsu Klubb',
      rank: STANDARD_RANKS[1],
      wantsToInstruct: false,
      instructorNote: '',
      days: ['torsdag', 'fredag', 'lørdag', 'søndag'],
      isYouth: false,
      includeDinner: true,
      paymentStatus: 'unpaid',
      notes: '',
    });
    setShowRegModal(true);
  };

  const handleOpenEditParticipant = (reg: CampRegistration) => {
    setEditingReg(reg);
    setRegForm({
      name: reg.name,
      phone: reg.phone,
      email: reg.email,
      club: reg.club,
      rank: reg.rank,
      wantsToInstruct: reg.wantsToInstruct,
      instructorNote: reg.instructorNote || '',
      days: sortCampDays(reg.days || ['torsdag', 'fredag', 'lørdag', 'søndag']),
      isYouth: reg.isYouth,
      includeDinner: reg.includeDinner,
      paymentStatus: reg.paymentStatus,
      notes: reg.notes || '',
    });
    setShowRegModal(true);
  };

  const toggleFormDay = (day: CampDay) => {
    setRegForm((prev) => {
      const exists = prev.days.includes(day);
      const next = exists ? prev.days.filter((d) => d !== day) : [...prev.days, day];
      return { ...prev, days: sortCampDays(next) };
    });
  };

  const formPriceBreakdown = useMemo(() => {
    if (!selectedEvent) return null;
    return calculateCampPrice({
      days: regForm.days,
      isYouth: regForm.isYouth,
      includeDinner: regForm.includeDinner,
      event: selectedEvent,
    });
  }, [regForm.days, regForm.isYouth, regForm.includeDinner, selectedEvent]);

  const handleSubmitParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent || !formPriceBreakdown) return;
    if (!regForm.name.trim() || !regForm.phone.trim() || !regForm.email.trim()) return;
    if (regForm.days.length === 0) {
      setErrorMsg('Velg minst én treningsdag (torsdag–søndag).');
      return;
    }

    setIsSavingReg(true);
    setErrorMsg('');

    if (editingReg) {
      const res = await onUpdateRegistration({
        ...editingReg,
        name: regForm.name.trim(),
        phone: regForm.phone.trim(),
        email: regForm.email.trim(),
        club: regForm.club.trim() || 'Risør Ju Jutsu Klubb',
        rank: regForm.rank,
        wantsToInstruct: regForm.wantsToInstruct,
        instructorNote: regForm.instructorNote.trim() || undefined,
        days: sortCampDays(regForm.days),
        isFullCamp: formPriceBreakdown.isFullCamp,
        isYouth: regForm.isYouth,
        includeDinner: regForm.includeDinner,
        basePrice: formPriceBreakdown.regularDaysTotal,
        discountAmount: formPriceBreakdown.discountAmount,
        calculatedPrice:
          regForm.paymentStatus === 'exempt' ? 0 : formPriceBreakdown.totalPrice,
        paymentStatus: regForm.paymentStatus,
        notes: regForm.notes.trim() || undefined,
      });
      setIsSavingReg(false);
      if (res.success) {
        setShowRegModal(false);
        showSuccess(`Oppdaterte påmelding for ${regForm.name}.`);
      } else {
        setErrorMsg(res.error || 'Kunne ikke oppdatere påmelding.');
      }
    } else {
      const res = await onAddRegistration({
        eventId: selectedEvent.id,
        eventTitle: selectedEvent.title,
        eventDateRange: selectedEvent.dateRange,
        name: regForm.name.trim(),
        phone: regForm.phone.trim(),
        email: regForm.email.trim(),
        club: regForm.club.trim() || 'Risør Ju Jutsu Klubb',
        rank: regForm.rank,
        wantsToInstruct: regForm.wantsToInstruct,
        instructorNote: regForm.instructorNote.trim() || undefined,
        days: sortCampDays(regForm.days),
        isFullCamp: formPriceBreakdown.isFullCamp,
        isYouth: regForm.isYouth,
        includeDinner: regForm.includeDinner,
        basePrice: formPriceBreakdown.regularDaysTotal,
        discountAmount: formPriceBreakdown.discountAmount,
        calculatedPrice:
          regForm.paymentStatus === 'exempt' ? 0 : formPriceBreakdown.totalPrice,
        paymentStatus: regForm.paymentStatus,
        notes: regForm.notes.trim() || undefined,
      });
      setIsSavingReg(false);
      if (res.success) {
        setShowRegModal(false);
        showSuccess(`La til ${regForm.name} i påmeldingslisten.`);
      } else {
        setErrorMsg(res.error || 'Kunne ikke lagre påmelding.');
      }
    }
  };

  const handleCyclePayment = async (reg: CampRegistration) => {
    const order: CampPaymentStatus[] = ['unpaid', 'paid', 'exempt'];
    const idx = order.indexOf(reg.paymentStatus);
    const next = order[(idx + 1) % order.length];
    const res = await onUpdatePaymentStatus(reg, next);
    if (!res.success) {
      setErrorMsg(res.error || 'Kunne ikke oppdatere betalingsstatus.');
    }
  };

  const handleDeleteReg = async (reg: CampRegistration) => {
    if (!confirm(`Fjerne påmeldingen til ${reg.name} fra "${selectedEvent?.title}"?`)) return;
    const ok = await onDeleteRegistration(reg.id);
    if (ok) {
      showSuccess(`Fjernet ${reg.name} fra listen.`);
    }
  };

  const handleCopyEmails = () => {
    const emails = Array.from(
      new Set(
        filteredRegistrations
          .map((r) => r.email?.trim())
          .filter((e): e is string => Boolean(e))
      )
    );
    navigator.clipboard.writeText(emails.join(', '));
    setCopiedEmails(true);
    setTimeout(() => setCopiedEmails(false), 2500);
  };

  const handleExportCsv = () => {
    if (!selectedEvent) return;
    const escapeCsv = (val: string | number | boolean | undefined) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Arrangement',
      'Type',
      'Tidsangivelse',
      'Navn',
      'Mobilnr',
      'E-post',
      'Klubb',
      'Grad',
      'Vil instruere',
      'Instruktør-notat',
      'Torsdag',
      'Fredag',
      'Lørdag',
      'Søndag',
      'Hele leiren',
      'Kategori',
      'Festmiddag',
      'Ordinær pris (kr)',
      'Helleir-rabatt (kr)',
      'Totalt (kr)',
      'Betalingsstatus',
      'Kommentar',
      'Påmeldt dato',
    ];

    const rows = filteredRegistrations.map((r) => [
      selectedEvent.title,
      selectedEvent.eventType,
      selectedEvent.dateRange,
      r.name,
      r.phone,
      r.email,
      r.club,
      r.rank,
      r.wantsToInstruct ? 'Ja' : 'Nei',
      r.instructorNote || '',
      r.days.includes('torsdag') ? 'Ja' : 'Nei',
      r.days.includes('fredag') ? 'Ja' : 'Nei',
      r.days.includes('lørdag') ? 'Ja' : 'Nei',
      r.days.includes('søndag') ? 'Ja' : 'Nei',
      r.isFullCamp ? 'Ja' : 'Nei',
      r.isYouth ? 'Ungdom (t.o.m. 17 år)' : 'Voksen',
      r.includeDinner ? 'Ja' : 'Nei',
      r.basePrice,
      r.discountAmount,
      r.calculatedPrice,
      r.paymentStatus === 'paid'
        ? 'Betalt'
        : r.paymentStatus === 'exempt'
        ? 'Fritatt'
        : 'Ubetalt',
      r.notes || '',
      r.createdAt ? new Date(r.createdAt).toLocaleDateString('nb-NO') : '',
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsv).join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = selectedEvent.title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    a.download = `pamelding_${slug}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintList = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Top Feedback Banners */}
      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Event Switcher & Archive History Header */}
      <div className="bg-stone-900 text-white rounded-2xl p-5 border border-stone-800 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-amber-400 font-bold">
                Påmeldingsliste & Historikk
              </span>
              {selectedEvent && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    selectedEvent.status === 'active'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-stone-700 text-stone-300 border border-stone-600'
                  }`}
                >
                  {selectedEvent.status === 'active' ? 'Aktivt arrangement' : 'Arkivert historikk'}
                </span>
              )}
            </div>
            <h3 className="font-heading text-xl font-bold text-white flex flex-wrap items-center gap-2">
              <span>{selectedEvent?.title || 'Ingen arrangementer'}</span>
              {selectedEvent?.eventType && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {selectedEvent.eventType}
                </span>
              )}
            </h3>
            {selectedEvent && (
              <p className="text-xs text-stone-300 flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <strong className="text-white">{selectedEvent.dateRange}</strong>
                </span>
                <span>• {selectedEvent.location}</span>
                <span>
                  • Dagspris: <strong className="text-amber-300">{selectedEvent.pricePerDay} kr</strong> | Hele leiren (Tor–Søn):{' '}
                  <strong className="text-emerald-300">{selectedEvent.fullCampDiscountPrice} kr</strong>
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenNewEvent}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Plus className="w-4 h-4" />
              <span>Nytt arrangement</span>
            </button>
            {selectedEvent && (
              <>
                <button
                  type="button"
                  onClick={handleOpenEditEvent}
                  className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs flex items-center gap-1.5 border border-stone-700 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Rediger</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleEventArchive}
                  className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs flex items-center gap-1.5 border border-stone-700 cursor-pointer"
                  title={
                    selectedEvent.status === 'active'
                      ? 'Arkiver denne listen for historikk'
                      : 'Gjør denne listen aktiv igjen'
                  }
                >
                  {selectedEvent.status === 'active' ? (
                    <>
                      <Archive className="w-3.5 h-3.5 text-stone-300" />
                      <span>Arkiver</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Sett som aktiv</span>
                    </>
                  )}
                </button>
                {eventRegistrations.length === 0 && events.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDeleteCurrentEvent}
                    className="p-2 rounded-xl bg-stone-800 hover:bg-red-900/60 text-stone-400 hover:text-red-300 border border-stone-700 cursor-pointer"
                    title="Slett tomt arrangement"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Event Selector Dropdown (Active + Historical Archives) */}
        <div className="pt-3 border-t border-stone-800 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 shrink-0">
            Velg liste (aktiv eller historikk):
          </label>
          <select
            value={selectedEvent?.id || ''}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl bg-stone-950 border border-stone-700 text-white text-xs font-medium focus:border-amber-500"
          >
            {activeEvents.length > 0 && (
              <optgroup label="Aktivt arrangement">
                {activeEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    [AKTIV] {ev.title} ({ev.eventType}) — {ev.dateRange} ({countsByEvent[ev.id] || 0} påmeldte)
                  </option>
                ))}
              </optgroup>
            )}
            {archivedEvents.length > 0 && (
              <optgroup label="Arkiverte lister (Historikk)">
                {archivedEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    [ARKIV] {ev.title} ({ev.eventType}) — {ev.dateRange} ({countsByEvent[ev.id] || 0} påmeldte)
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      </div>

      {/* KPI Cards & Day Attendance Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Påmeldte i listen</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1">{stats.total}</div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            {stats.fullCampCount} hele leiren • {stats.total - stats.fullCampCount} enkeltdager
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Vil fungere som instruktør</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{stats.instructorCount}</div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            Tilgjengelige instruktører på matten
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Deltakelse pr. dag</span>
            <Calendar className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {CAMP_DAYS.map((d) => (
              <div
                key={d.id}
                className="bg-stone-50 border border-stone-200 rounded-lg py-1 text-center"
              >
                <span className="block text-[9px] font-bold uppercase text-stone-500">
                  {d.shortLabel}
                </span>
                <span className="text-sm font-extrabold text-stone-900">
                  {stats.dayCounts[d.id]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
          <div className="text-[11px] font-bold uppercase text-stone-500 flex items-center justify-between">
            <span>Betaling & Middag</span>
            <Utensils className="w-4 h-4 text-stone-600" />
          </div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">
            {stats.paidTotal.toLocaleString('nb-NO')} kr
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            av {stats.expectedTotal.toLocaleString('nb-NO')} kr • {stats.dinnerCount} festmiddag
          </div>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Søk navn, klubb, grad, mobil eller e-post..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>

            <select
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 bg-white"
            >
              <option value="alle">Alle dager</option>
              <option value="full">Hele leiren (Tor–Søn)</option>
              <option value="torsdag">Kun Torsdag</option>
              <option value="fredag">Kun Fredag</option>
              <option value="lørdag">Kun Lørdag</option>
              <option value="søndag">Kun Søndag</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 bg-white"
            >
              <option value="alle">Alle betalinger</option>
              <option value="paid">Betalt</option>
              <option value="unpaid">Ubetalt</option>
              <option value="exempt">Fritatt</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 bg-stone-50 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyInstructors}
                onChange={(e) => setOnlyInstructors(e.target.checked)}
                className="rounded text-amber-500"
              />
              <span>Kun instruktører</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenAddParticipant}
              className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>Legg til deltaker</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRegistrations.length === 0}
              className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-40 text-stone-800 font-bold text-xs flex items-center gap-1.5 border border-stone-300 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleCopyEmails}
              disabled={filteredRegistrations.length === 0}
              className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-40 text-stone-800 font-bold text-xs flex items-center gap-1.5 border border-stone-300 cursor-pointer"
            >
              {copiedEmails ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedEmails ? 'Kopiert!' : 'E-poster'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintList}
              className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs flex items-center gap-1.5 border border-stone-300 cursor-pointer"
              title="Skriv ut deltakerlisten"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Skriv ut</span>
            </button>
          </div>
        </div>
      </div>

      {/* Participant List */}
      {filteredRegistrations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-stone-300 mx-auto" />
          <p className="font-heading font-bold text-stone-800 text-sm">
            {eventRegistrations.length === 0
              ? `Ingen påmeldte i "${selectedEvent?.title || 'dette arrangementet'}" ennå`
              : 'Ingen påmeldte passer med gjeldende filtre'}
          </p>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Når deltakere melder seg på via nettsiden, eller når du legger til deltakere manuelt, vises de her med dager (torsdag–søndag), klubb, grad og beregnet pris.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Deltaker & Rolle</th>
                  <th className="py-3 px-4">Kontaktinfo</th>
                  <th className="py-3 px-4">Klubb & Grad</th>
                  <th className="py-3 px-4">Deltakelse (Tor–Søn)</th>
                  <th className="py-3 px-4">Pris & Betaling</th>
                  <th className="py-3 px-4 text-right">Handling</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {filteredRegistrations.map((reg) => (
                  <tr key={reg.id} className="hover:bg-stone-50/80 transition-colors">
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-bold text-stone-900 flex flex-wrap items-center gap-1.5">
                        <span>{reg.name}</span>
                        {reg.isYouth && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                            Ungdom
                          </span>
                        )}
                      </div>
                      {reg.wantsToInstruct && (
                        <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                          <Award className="w-3 h-3 text-amber-700" />
                          <span>Kan fungere som instruktør</span>
                        </div>
                      )}
                      {reg.instructorNote && (
                        <p className="text-[11px] text-amber-800 mt-1 italic">
                          «{reg.instructorNote}»
                        </p>
                      )}
                      {reg.notes && (
                        <p className="text-[11px] text-stone-500 mt-1">
                          Notat: {reg.notes}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top space-y-1">
                      <a
                        href={`tel:${reg.phone.replace(/\s+/g, '')}`}
                        className="flex items-center gap-1.5 text-stone-700 hover:text-amber-700 font-mono text-[11px]"
                      >
                        <Phone className="w-3 h-3 text-stone-400" />
                        <span>{reg.phone}</span>
                      </a>
                      <a
                        href={`mailto:${reg.email}`}
                        className="flex items-center gap-1.5 text-stone-600 hover:text-amber-700 text-[11px] break-all"
                      >
                        <Mail className="w-3 h-3 text-stone-400 shrink-0" />
                        <span>{reg.email}</span>
                      </a>
                    </td>

                    <td className="py-3.5 px-4 align-top space-y-1.5">
                      <div className="flex items-center gap-1.5 text-stone-800 font-medium">
                        <Building2 className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span>{reg.club}</span>
                      </div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${getRankBadgeClass(
                          reg.rank
                        )}`}
                      >
                        {reg.rank}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 align-top space-y-1.5">
                      <div className="flex items-center gap-1">
                        {CAMP_DAYS.map((d) => {
                          const active = (reg.days || []).includes(d.id);
                          return (
                            <span
                              key={d.id}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                active
                                  ? 'bg-stone-900 text-amber-400'
                                  : 'bg-stone-100 text-stone-400 line-through'
                              }`}
                            >
                              {d.shortLabel}
                            </span>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {reg.isFullCamp ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Hele leiren ({reg.days.length} dager)
                          </span>
                        ) : (
                          <span className="text-[10px] text-stone-500 font-medium">
                            {reg.days.length} {reg.days.length === 1 ? 'dag' : 'dager'}
                          </span>
                        )}
                        {reg.includeDinner && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                            + Festmiddag
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top space-y-1.5">
                      <div className="font-extrabold text-stone-900 text-sm">
                        {reg.calculatedPrice} kr
                      </div>
                      {reg.discountAmount > 0 && (
                        <div className="text-[10px] font-bold text-emerald-700">
                          Helleir-rabatt: −{reg.discountAmount} kr
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCyclePayment(reg)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors ${
                          reg.paymentStatus === 'paid'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : reg.paymentStatus === 'exempt'
                            ? 'bg-stone-200 text-stone-700 border border-stone-300'
                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}
                        title="Klikk for å endre betalingsstatus"
                      >
                        {reg.paymentStatus === 'paid' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Betalt</span>
                          </>
                        ) : reg.paymentStatus === 'exempt' ? (
                          <span>Fritatt</span>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>Ubetalt</span>
                          </>
                        )}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditParticipant(reg)}
                          className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                          title="Rediger deltaker"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReg(reg)}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                          title="Slett påmelding"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: Create / Edit Event */}
      {showEventModal && editingEvent && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowEventModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h4 className="font-heading font-bold text-base text-stone-900">
                  {events.some((e) => e.id === editingEvent.id)
                    ? 'Rediger arrangement'
                    : 'Opprett nytt arrangement & påmeldingsliste'}
                </h4>
                <p className="text-[11px] text-stone-500">
                  Gamle lister arkiveres trygt for historikk når du starter et nytt arrangement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEventModal(false)}
                className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitEvent} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Tittel på listen / arrangementet *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="f.eks. Sommerleir 2027"
                    value={editingEvent.title}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, title: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Type arrangement *
                  </label>
                  <select
                    value={editingEvent.eventType}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, eventType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                  >
                    {CAMP_EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Tidsangivelse (Torsdag–Søndag) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="f.eks. Torsdag 17. – Søndag 20. juni 2027"
                    value={editingEvent.dateRange}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, dateRange: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Sted *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingEvent.location}
                    onChange={(e) =>
                      setEditingEvent({ ...editingEvent, location: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>

              <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-stone-700">
                    Priser & Helleir-rabatt (NOK)
                  </span>
                  <span className="text-[10px] font-semibold text-emerald-700">
                    Voksen sparer{' '}
                    {Math.max(
                      0,
                      editingEvent.pricePerDay * 4 - editingEvent.fullCampDiscountPrice
                    )}{' '}
                    kr ved hele leiren
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">
                      Pr. dag (Voksen)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editingEvent.pricePerDay}
                      onChange={(e) =>
                        setEditingEvent({
                          ...editingEvent,
                          pricePerDay: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">
                      Hele leiren (Voksen, rabatt)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editingEvent.fullCampDiscountPrice}
                      onChange={(e) =>
                        setEditingEvent({
                          ...editingEvent,
                          fullCampDiscountPrice: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">
                      Festmiddag lørdag
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editingEvent.dinnerPrice}
                      onChange={(e) =>
                        setEditingEvent({
                          ...editingEvent,
                          dinnerPrice: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">
                      Pr. dag (Ungdom)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editingEvent.youthPricePerDay}
                      onChange={(e) =>
                        setEditingEvent({
                          ...editingEvent,
                          youthPricePerDay: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">
                      Hele leiren (Ungdom, rabatt)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editingEvent.fullCampYouthPrice}
                      onChange={(e) =>
                        setEditingEvent({
                          ...editingEvent,
                          fullCampYouthPrice: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold text-emerald-700"
                    />
                  </div>
                </div>
              </div>

              {!events.some((e) => e.id === editingEvent.id) && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={archivePreviousOnSave}
                    onChange={(e) => setArchivePreviousOnSave(e.target.checked)}
                    className="mt-0.5 rounded text-amber-600"
                  />
                  <div>
                    <span className="font-bold text-amber-950 block">
                      Arkiver forrige aktive arrangement for historikk
                    </span>
                    <span className="text-[11px] text-amber-800">
                      Forrige liste og alle dens påmeldte bevares i arkivet, mens dette arrangementet blir aktivt på nettsiden.
                    </span>
                  </div>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Avbryt
                </button>
                <button
                  type="submit"
                  disabled={isSavingEvent}
                  className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
                >
                  {isSavingEvent ? 'Lagrer...' : 'Lagre arrangement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Participant */}
      {showRegModal && selectedEvent && formPriceBreakdown && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowRegModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h4 className="font-heading font-bold text-base text-stone-900">
                  {editingReg ? `Rediger ${editingReg.name}` : 'Registrer ny deltaker'}
                </h4>
                <p className="text-[11px] text-stone-500">
                  {selectedEvent.title} • {selectedEvent.dateRange}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRegModal(false)}
                className="p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitParticipant} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Fullt navn *
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.name}
                    onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Mobilnummer *
                  </label>
                  <input
                    type="tel"
                    required
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    E-postadresse *
                  </label>
                  <input
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Klubb *
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.club}
                    onChange={(e) => setRegForm({ ...regForm, club: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Grad / Beltegrad *
                  </label>
                  <select
                    value={regForm.rank}
                    onChange={(e) => setRegForm({ ...regForm, rank: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                  >
                    {ALL_RANKS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Betalingsstatus
                  </label>
                  <select
                    value={regForm.paymentStatus}
                    onChange={(e) =>
                      setRegForm({
                        ...regForm,
                        paymentStatus: e.target.value as CampPaymentStatus,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                  >
                    <option value="unpaid">Ubetalt</option>
                    <option value="paid">Betalt</option>
                    <option value="exempt">Fritatt (f.eks. instruktør)</option>
                  </select>
                </div>
              </div>

              {/* Instructor toggle */}
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regForm.wantsToInstruct}
                    onChange={(e) =>
                      setRegForm({ ...regForm, wantsToInstruct: e.target.checked })
                    }
                    className="rounded text-amber-600"
                  />
                  <span>Vil fungere som instruktør på leiren</span>
                </label>
                {regForm.wantsToInstruct && (
                  <input
                    type="text"
                    placeholder="Notat (f.eks. dager/tema de kan instruere)"
                    value={regForm.instructorNote}
                    onChange={(e) =>
                      setRegForm({ ...regForm, instructorNote: e.target.value })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                  />
                )}
              </div>

              {/* Participation days Thursday - Sunday */}
              <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-stone-700">
                    Omfang av deltakelse (Torsdag–Søndag)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRegForm({
                        ...regForm,
                        days: ['torsdag', 'fredag', 'lørdag', 'søndag'],
                      })
                    }
                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Velg hele leiren (rabatt)
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {CAMP_DAYS.map((d) => {
                    const checked = regForm.days.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleFormDay(d.id)}
                        className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          checked
                            ? 'bg-stone-900 text-amber-400 border-stone-900'
                            : 'bg-white text-stone-600 border-stone-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regForm.isYouth}
                      onChange={(e) =>
                        setRegForm({ ...regForm, isYouth: e.target.checked })
                      }
                      className="rounded text-amber-600"
                    />
                    <span>Ungdom (t.o.m. 17 år)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regForm.includeDinner}
                      onChange={(e) =>
                        setRegForm({ ...regForm, includeDinner: e.target.checked })
                      }
                      className="rounded text-amber-600"
                    />
                    <span>Festmiddag lørdag (+{selectedEvent.dinnerPrice} kr)</span>
                  </label>
                </div>

                <div className="pt-2 border-t border-stone-200 flex items-center justify-between text-xs">
                  <span className="text-stone-600">
                    {formPriceBreakdown.isFullCamp
                      ? `Hele leiren (rabatt −${formPriceBreakdown.discountAmount} kr)`
                      : `${formPriceBreakdown.dayCount} dager × ${formPriceBreakdown.perDayRate} kr`}
                  </span>
                  <span className="font-extrabold text-stone-900 text-sm">
                    {regForm.paymentStatus === 'exempt'
                      ? '0 kr (Fritatt)'
                      : `${formPriceBreakdown.totalPrice} kr`}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                  Kommentar / allergier / overnatting
                </label>
                <input
                  type="text"
                  value={regForm.notes}
                  onChange={(e) => setRegForm({ ...regForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRegModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Avbryt
                </button>
                <button
                  type="submit"
                  disabled={isSavingReg}
                  className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
                >
                  {isSavingReg ? 'Lagrer...' : editingReg ? 'Lagre endringer' : 'Legg til deltaker'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
