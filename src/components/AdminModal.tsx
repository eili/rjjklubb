import React, { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  ClubConfig,
  Instructor,
  SummerCampInfo,
  TrainingClass,
  SiteContent,
  CampPhoto,
  MediaItem,
  Member,
  TrialBooking,
  AdminUser,
  AdminInvite,
  CampEvent,
  CampRegistration,
  CampPaymentStatus,
} from '../types';
import { initialSiteContent, initialMediaLibrary } from '../data/initialData';
import { ImageInput } from './ImageInput';
import { MediaGallery } from './MediaGallery';
import { MemberList } from './MemberList';
import { CampRegistrationsManager } from './CampRegistrationsManager';
import {
  saveClubDataToFirestore,
  saveClubDataWithResult,
  saveCampPhotoToFirestore,
  deleteCampPhotoFromFirestore,
  fetchCurrentCloudData,
  FullClubData,
  subscribeToAdmins,
  subscribeToAdminInvites,
  createAdminInvite,
  deleteAdminInvite,
  revokeAdminUser,
  changeCurrentPassword,
  sendAdminPasswordReset,
  BOOTSTRAPPED_ADMIN_EMAIL,
} from '../lib/firebase';
import {
  X,
  Settings,
  Users,
  Sun,
  Save,
  Plus,
  Trash2,
  QrCode,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Lock,
  Copy,
  LogOut,
  RefreshCw,
  Mail,
  FileText,
  Edit2,
  Image as ImageIcon,
  Check,
  ChevronDown,
  Sparkles,
  Compass,
  Download,
  UploadCloud,
  Database,
  ExternalLink,
  UserCheck,
  UserPlus,
} from 'lucide-react';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  clubConfig: ClubConfig;
  onUpdateClubConfig: (cfg: ClubConfig) => void;
  summerCamp: SummerCampInfo;
  onUpdateSummerCamp: (camp: SummerCampInfo) => void;
  instructors: Instructor[];
  onUpdateInstructors: (insts: Instructor[]) => void;
  classes?: TrainingClass[];
  onUpdateClasses?: (classes: TrainingClass[]) => void;
  onResetDefaults: () => void;
  onLogout: () => void;
  currentUser?: User | null;
  adminRole?: string | null;
  siteContent?: SiteContent;
  onUpdateSiteContent?: (content: SiteContent) => void;
  mediaLibrary?: MediaItem[];
  onUpdateMediaLibrary?: (items: MediaItem[]) => void;
  members?: Member[];
  onAddMember?: (member: Member) => void;
  onUpdateMember?: (member: Member) => void;
  onDeleteMember?: (id: string) => void;
  onToggleFee?: (member: Member) => void;
  trialBookings?: TrialBooking[];
  onUpdateTrialBookingStatus?: (id: string, status: 'pending' | 'confirmed' | 'completed') => void;
  onDeleteTrialBooking?: (id: string) => void;
  campEvents?: CampEvent[];
  campRegistrations?: CampRegistration[];
  onSaveCampEvent?: (
    event: CampEvent,
    options?: { archiveOtherActive?: boolean }
  ) => Promise<{ success: boolean; error?: string }>;
  onSetCampEventStatus?: (
    eventId: string,
    status: 'active' | 'archived'
  ) => Promise<{ success: boolean; error?: string }>;
  onDeleteCampEvent?: (eventId: string) => Promise<boolean>;
  onAddCampRegistration?: (
    reg: Omit<CampRegistration, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<{ success: boolean; registration?: CampRegistration; error?: string }>;
  onUpdateCampRegistration?: (
    reg: CampRegistration
  ) => Promise<{ success: boolean; error?: string }>;
  onUpdateCampPaymentStatus?: (
    reg: CampRegistration,
    status: CampPaymentStatus
  ) => Promise<{ success: boolean; error?: string }>;
  onDeleteCampRegistration?: (id: string) => Promise<boolean>;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  clubConfig,
  onUpdateClubConfig,
  summerCamp,
  onUpdateSummerCamp,
  instructors,
  onUpdateInstructors,
  classes = [],
  onUpdateClasses,
  onResetDefaults,
  onLogout,
  currentUser,
  adminRole,
  siteContent = initialSiteContent,
  onUpdateSiteContent,
  mediaLibrary = initialMediaLibrary,
  onUpdateMediaLibrary,
  members = [],
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onToggleFee,
  trialBookings = [],
  onUpdateTrialBookingStatus,
  onDeleteTrialBooking,
  campEvents = [],
  campRegistrations = [],
  onSaveCampEvent,
  onSetCampEventStatus,
  onDeleteCampEvent,
  onAddCampRegistration,
  onUpdateCampRegistration,
  onUpdateCampPaymentStatus,
  onDeleteCampRegistration,
}) => {
  const [activeTab, setActiveTab] = useState<'innhold' | 'galleri' | 'medlemmer' | 'instruktorer' | 'leir' | 'klubb' | 'database' | 'sikkerhet'>('innhold');
  const [contentSubTab, setContentSubTab] = useState<'forside' | 'om-jujutsu' | 'soke-yamaue'>('forside');
  const [leirSubTab, setLeirSubTab] = useState<'pamelding' | 'info'>('pamelding');
  const [saveToast, setSaveToast] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [isSavingAll, setIsSavingAll] = useState(false);

  const pendingTrialCount = trialBookings.filter((b) => b.status === 'pending').length;
  const activeCampEvent = campEvents.find((e) => e.status === 'active') || campEvents[0];
  const activeCampRegCount = activeCampEvent
    ? campRegistrations.filter((r) => r.eventId === activeCampEvent.id).length
    : campRegistrations.length;

  // Cloud database inspector state
  const [cloudDocData, setCloudDocData] = useState<FullClubData | null>(null);
  const [cloudDocTime, setCloudDocTime] = useState<string>('');
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(false);
  const [cloudFetchError, setCloudFetchError] = useState<string>('');
  const [cloudSyncToast, setCloudSyncToast] = useState<string>('');
  const [copiedCloudJson, setCopiedCloudJson] = useState<boolean>(false);
  const [showRawJson, setShowRawJson] = useState<boolean>(false);

  // Local state copies
  const [tempConfig, setTempConfig] = useState<ClubConfig>(clubConfig);
  const [tempCamp, setTempCamp] = useState<SummerCampInfo>(summerCamp);
  const [tempInstructors, setTempInstructors] = useState<Instructor[]>(instructors);
  const [tempSiteContent, setTempSiteContent] = useState<SiteContent>(siteContent || initialSiteContent);
  const [tempMediaLibrary, setTempMediaLibrary] = useState<MediaItem[]>(mediaLibrary || initialMediaLibrary);

  // Instructor editing state
  const [editingInstId, setEditingInstId] = useState<string | null>(null);
  const [editingInstData, setEditingInstData] = useState<Instructor | null>(null);

  // New instructor form state
  const [showAddInst, setShowAddInst] = useState(false);
  const [newInst, setNewInst] = useState<Partial<Instructor>>({
    name: '',
    title: 'Sensei',
    rank: '1. Dan',
    experienceYears: 8,
    role: 'Hjelpeinstruktør',
    bio: '',
    image: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80',
    specialties: ['Kast', 'Fallteknikk'],
  });

  // Camp photo gallery management
  const [showAddPhoto, setShowAddPhoto] = useState(false);
  const [campPhotoError, setCampPhotoError] = useState('');
  const [isSavingCampPhoto, setIsSavingCampPhoto] = useState(false);
  const [newPhoto, setNewPhoto] = useState<Partial<CampPhoto>>({
    url: '',
    title: '',
    caption: '',
    year: 2026,
    category: 'trening',
  });

  // Firebase Admin users, invites & password change state
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Klubbleder / Instruktør');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteStatusMsg, setInviteStatusMsg] = useState('');
  const [inviteErrorMsg, setInviteErrorMsg] = useState('');
  const [lastInvitedInfo, setLastInvitedInfo] = useState<{ name: string; email: string } | null>(null);
  const [copiedInviteGuide, setCopiedInviteGuide] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordToast, setPasswordToast] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Sync / Export / Import state
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [copiedSync, setCopiedSync] = useState(false);
  const [importJsonInput, setImportJsonInput] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [importErrorMessage, setImportErrorMessage] = useState('');

  // Synchronize local state only when modal transitions from closed -> open (prevents background snapshots from wiping edits)
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTempConfig(clubConfig);
      setTempCamp(summerCamp);
      setTempInstructors(instructors);
      setTempSiteContent(siteContent || initialSiteContent);
      setTempMediaLibrary(mediaLibrary || initialMediaLibrary);
      setEditingInstId(null);
      setEditingInstData(null);
      setSaveError('');
      setCampPhotoError('');
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, clubConfig, summerCamp, instructors, siteContent, mediaLibrary]);

  // Subscribe to Firebase admins & invites while AdminModal is open
  useEffect(() => {
    if (!isOpen) return;
    const unsubAdmins = subscribeToAdmins((list) => setAdmins(list));
    const unsubInvites = subscribeToAdminInvites((list) => setAdminInvites(list));
    return () => {
      unsubAdmins();
      unsubInvites();
    };
  }, [isOpen]);

  // Keyboard shortcut (Escape) & prevent body scroll
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  // Guard against closed modal AFTER all hooks have executed unconditionally
  if (!isOpen) return null;

  const triggerSaveToast = () => {
    setSaveError('');
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 3000);
  };

  const handleSaveAll = async () => {
    setSaveError('');
    setIsSavingAll(true);
    onUpdateClubConfig(tempConfig);
    onUpdateSummerCamp(tempCamp);
    onUpdateInstructors(tempInstructors);
    if (onUpdateSiteContent) {
      onUpdateSiteContent(tempSiteContent);
    }
    if (onUpdateMediaLibrary) {
      onUpdateMediaLibrary(tempMediaLibrary);
    }
    try {
      const res = await saveClubDataWithResult({
        clubConfig: tempConfig,
        siteContent: tempSiteContent,
        instructors: tempInstructors,
        summerCamp: tempCamp,
        classes: classes,
        mediaLibrary: tempMediaLibrary,
      });
      if (res.success) {
        triggerSaveToast();
      } else {
        setSaveError(res.error || 'Kunne ikke lagre endringene til skyen. Sjekk tilkobling og tilgang.');
      }
    } finally {
      setIsSavingAll(false);
    }
  };

  // Instructor Edit Handlers
  const handleStartEditInstructor = (inst: Instructor) => {
    setEditingInstId(inst.id);
    setEditingInstData({ ...inst });
  };

  const handleSaveEditedInstructor = async () => {
    if (!editingInstData) return;
    setSaveError('');
    const updated = tempInstructors.map((i) => (i.id === editingInstData.id ? editingInstData : i));
    setTempInstructors(updated);
    onUpdateInstructors(updated);
    const res = await saveClubDataWithResult({
      clubConfig: tempConfig,
      siteContent: tempSiteContent,
      instructors: updated,
      summerCamp: tempCamp,
      classes: classes,
      mediaLibrary: tempMediaLibrary,
    });
    if (res.success) {
      setEditingInstId(null);
      setEditingInstData(null);
      triggerSaveToast();
    } else {
      setSaveError(res.error || 'Kunne ikke lagre instruktørendringen til skyen.');
    }
  };

  const handleCancelEditInstructor = () => {
    setEditingInstId(null);
    setEditingInstData(null);
  };

  // Sync and Export logic
  const getExportData = () => ({
    version: '1.0',
    exportedAt: new Date().toISOString(),
    clubConfig: tempConfig,
    siteContent: tempSiteContent,
    instructors: tempInstructors,
    summerCamp: tempCamp,
    classes: classes,
    mediaLibrary: tempMediaLibrary,
  });

  const handleCopySyncData = () => {
    const json = JSON.stringify(getExportData(), null, 2);
    navigator.clipboard.writeText(json);
    setCopiedSync(true);
    setTimeout(() => setCopiedSync(false), 3000);
  };

  const handleFetchCloudData = async () => {
    setIsLoadingCloud(true);
    setCloudFetchError('');
    try {
      const res = await fetchCurrentCloudData();
      if (res.exists && res.data) {
        setCloudDocData(res.data);
        setCloudDocTime(res.data.updatedAt || res.fetchedAt);
      } else if (res.error) {
        setCloudFetchError(res.error);
      } else {
        setCloudFetchError('Dokumentet /clubData/main finnes ikke i Firestore enda.');
      }
    } catch (e: any) {
      setCloudFetchError(e?.message || 'Kunne ikke hente fra skyen');
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const handleForcePushToCloud = async () => {
    setIsLoadingCloud(true);
    setCloudFetchError('');
    const success = await saveClubDataToFirestore({
      clubConfig: tempConfig,
      siteContent: tempSiteContent,
      instructors: tempInstructors,
      summerCamp: tempCamp,
      classes: classes,
      mediaLibrary: tempMediaLibrary,
    });
    if (success) {
      setCloudSyncToast('Dataene ble lagret direkte i Firestore!');
      await handleFetchCloudData();
      setTimeout(() => setCloudSyncToast(''), 3000);
    } else {
      setCloudFetchError('Kunne ikke lagre til Firestore.');
    }
    setIsLoadingCloud(false);
  };

  const handleDownloadBackup = () => {
    const json = JSON.stringify(getExportData(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `risor_jujutsu_innhold_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleApplyImport = () => {
    setImportErrorMessage('');
    if (!importJsonInput.trim()) {
      setImportErrorMessage('Lim inn JSON-data i tekstfeltet først.');
      setImportStatus('error');
      return;
    }
    try {
      const data = JSON.parse(importJsonInput);
      if (data.clubConfig) {
        setTempConfig(data.clubConfig);
        onUpdateClubConfig(data.clubConfig);
      }
      if (data.siteContent) {
        setTempSiteContent(data.siteContent);
        if (onUpdateSiteContent) onUpdateSiteContent(data.siteContent);
      }
      if (data.instructors) {
        setTempInstructors(data.instructors);
        onUpdateInstructors(data.instructors);
      }
      if (data.summerCamp) {
        setTempCamp(data.summerCamp);
        onUpdateSummerCamp(data.summerCamp);
      }
      if (data.mediaLibrary) {
        setTempMediaLibrary(data.mediaLibrary);
        if (onUpdateMediaLibrary) onUpdateMediaLibrary(data.mediaLibrary);
      }
      if (data.classes && onUpdateClasses) {
        onUpdateClasses(data.classes);
      }
      setImportStatus('success');
      triggerSaveToast();
    } catch {
      setImportStatus('error');
      setImportErrorMessage('Kunne ikke lese JSON. Vennligst sjekk at teksten er gyldig JSON.');
    }
  };

  const handleAddInstructor = async () => {
    if (!newInst.name) return;
    setSaveError('');
    const created: Instructor = {
      id: 'inst-' + Date.now(),
      name: newInst.name,
      title: newInst.title || 'Sensei',
      rank: newInst.rank || '1. Dan',
      experienceYears: Number(newInst.experienceYears) || 5,
      role: newInst.role || 'Instruktør',
      bio: newInst.bio || 'Engasjert instruktør med fokus på trygg progresjon og Budo-tradisjon.',
      image: newInst.image || 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80',
      specialties: newInst.specialties || ['Selvforsvar'],
    };
    const updated = [...tempInstructors, created];
    setTempInstructors(updated);
    onUpdateInstructors(updated);
    setShowAddInst(false);
    setNewInst({ name: '', title: 'Sensei', rank: '1. Dan', experienceYears: 8, role: 'Instruktør', bio: '', specialties: ['Kast'] });
    const res = await saveClubDataWithResult({
      clubConfig: tempConfig,
      siteContent: tempSiteContent,
      instructors: updated,
      summerCamp: tempCamp,
      classes: classes,
      mediaLibrary: tempMediaLibrary,
    });
    if (res.success) {
      triggerSaveToast();
    } else {
      setSaveError(res.error || 'Kunne ikke lagre ny instruktør til skyen.');
    }
  };

  const handleDeleteInstructor = async (id: string) => {
    if (confirm('Er du sikker på at du vil fjerne denne instruktøren?')) {
      setSaveError('');
      const updated = tempInstructors.filter((i) => i.id !== id);
      setTempInstructors(updated);
      onUpdateInstructors(updated);
      const res = await saveClubDataWithResult({
        clubConfig: tempConfig,
        siteContent: tempSiteContent,
        instructors: updated,
        summerCamp: tempCamp,
        classes: classes,
        mediaLibrary: tempMediaLibrary,
      });
      if (res.success) {
        triggerSaveToast();
      } else {
        setSaveError(res.error || 'Kunne ikke oppdatere instruktørlisten i skyen.');
      }
    }
  };

  // Camp Photos Handlers (saved immediately as individual Firestore docs in /campPhotos)
  const handleAddCampPhoto = async () => {
    setCampPhotoError('');
    if (!newPhoto.url) {
      setCampPhotoError('Last opp et bilde eller lim inn en bilde-URL først.');
      return;
    }

    const year = Math.min(2100, Math.max(1990, Math.round(Number(newPhoto.year) || 2026)));
    const title = (newPhoto.title || '').trim() || `Sommerleir ${year}`;
    const photo: CampPhoto = {
      id: 'photo_' + Date.now(),
      url: newPhoto.url,
      title,
      caption: (newPhoto.caption || '').trim(),
      year,
      category: newPhoto.category || 'trening',
    };

    setIsSavingCampPhoto(true);
    try {
      const res = await saveCampPhotoToFirestore(photo);
      if (!res.success) {
        setCampPhotoError(res.error || 'Kunne ikke lagre bildet til databasen. Prøv igjen.');
        return;
      }

      const updatedGallery = [photo, ...(tempCamp.gallery || []).filter((p) => p.id !== photo.id)];
      const updatedCamp = { ...tempCamp, gallery: updatedGallery };
      setTempCamp(updatedCamp);
      onUpdateSummerCamp(updatedCamp);
      setShowAddPhoto(false);
      setNewPhoto({ url: '', title: '', caption: '', year: 2026, category: 'trening' });
      triggerSaveToast();
    } finally {
      setIsSavingCampPhoto(false);
    }
  };

  const handleDeleteCampPhoto = async (id: string) => {
    if (confirm('Fjerne dette bildet fra leirgalleriet?')) {
      const updatedGallery = (tempCamp.gallery || []).filter((p) => p.id !== id);
      const updatedCamp = { ...tempCamp, gallery: updatedGallery };
      setTempCamp(updatedCamp);
      onUpdateSummerCamp(updatedCamp);

      await deleteCampPhotoFromFirestore(id);
      await saveClubDataWithResult({
        clubConfig: tempConfig,
        siteContent: tempSiteContent,
        instructors: tempInstructors,
        summerCamp: updatedCamp,
        classes: classes,
        mediaLibrary: tempMediaLibrary,
      });
      triggerSaveToast();
    }
  };

  // Firebase Admin & Invite Handlers
  const isPasswordProvider = currentUser?.providerData?.some((p) => p.providerId === 'password') ?? false;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordToast('');
    setPasswordError('');
    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Passordet må være minst 6 tegn langt.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passordene matcher ikke.');
      return;
    }
    setIsChangingPassword(true);
    try {
      await changeCurrentPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordToast('Ditt personlige passord er nå oppdatert!');
      setTimeout(() => setPasswordToast(''), 4000);
    } catch (err: any) {
      if (err?.code === 'auth/requires-recent-login') {
        setPasswordError(
          'Av sikkerhetshensyn må du logge ut og inn igjen før du kan endre passord.'
        );
      } else {
        setPasswordError(err?.message || 'Kunne ikke oppdatere passord.');
      }
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSendPasswordResetSelf = async () => {
    if (!currentUser?.email) return;
    setPasswordError('');
    setPasswordToast('');
    try {
      await sendAdminPasswordReset(currentUser.email);
      setPasswordToast(`E-post med lenke for å sette nytt passord er sendt til ${currentUser.email}.`);
    } catch (err: any) {
      setPasswordError(err?.message || 'Kunne ikke sende e-post for tilbakestilling av passord.');
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteErrorMsg('');
    setInviteStatusMsg('');
    const normalizedEmail = inviteEmail.trim().toLowerCase();
    if (!inviteName.trim() || !normalizedEmail || !normalizedEmail.includes('@')) {
      setInviteErrorMsg('Fyll inn både navn og en gyldig e-postadresse.');
      return;
    }

    setInviteBusy(true);
    try {
      const res = await createAdminInvite({
        name: inviteName.trim(),
        email: normalizedEmail,
        role: inviteRole.trim() || 'Klubbadmin',
      });
      if (res.success) {
        setLastInvitedInfo({ name: inviteName.trim(), email: normalizedEmail });
        setInviteStatusMsg(`Invitasjon opprettet for ${normalizedEmail}!`);
        setInviteName('');
        setInviteEmail('');
      } else {
        setInviteErrorMsg(res.error || 'Kunne ikke opprette invitasjon.');
      }
    } finally {
      setInviteBusy(false);
    }
  };

  const handleCopyInviteGuide = (targetName: string, targetEmail: string) => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const message = [
      `Hei ${targetName}!`,
      ``,
      `Du har nå fått administratortilgang til nettsiden og medlemslisten for ${tempConfig.clubName}.`,
      ``,
      `Slik aktiverer du tilgangen (krever ikke Google-konto):`,
      `1. Gå til ${appUrl} og klikk «Admin» øverst til høyre.`,
      `2. Velg fanen «Aktiver invitasjon».`,
      `3. Skriv inn navnet ditt, e-postadressen ${targetEmail}, og velg ditt eget passord (minst 6 tegn).`,
      `4. Klikk på bekreftelseslenken du får på e-post fra Firebase, og trykk deretter «Jeg har bekreftet e-posten – fortsett».`,
      ``,
      `Deretter logger du alltid inn med ${targetEmail} og ditt eget passord.`,
    ].join('\n');

    navigator.clipboard.writeText(message);
    setCopiedInviteGuide(true);
    setTimeout(() => setCopiedInviteGuide(false), 3000);
  };

  const handleDeleteInvite = async (inviteId: string) => {
    if (confirm('Slette denne invitasjonen?')) {
      await deleteAdminInvite(inviteId);
    }
  };

  const handleRevokeAdmin = async (admin: AdminUser) => {
    if (admin.email === BOOTSTRAPPED_ADMIN_EMAIL || admin.uid === currentUser?.uid) return;
    if (confirm(`Fjerne administratortilgangen for ${admin.name} (${admin.email})?`)) {
      await revokeAdminUser(admin.uid);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-stone-950/80 backdrop-blur-sm overflow-y-auto animate-in fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col border border-stone-200 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="bg-stone-900 text-white px-5 sm:px-6 py-4 flex items-center justify-between border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-sm sm:text-base text-white">
                Klubbadministrasjon & CMS
              </h3>
              <p className="text-[11px] text-stone-400">
                Rediger tekster, bilder, instruktører, sommerleir og Vipps
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('database');
                handleFetchCloudData();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/60 text-[11px] text-emerald-300 font-semibold cursor-pointer shadow transition-all hover:scale-105 active:scale-95"
              title="Klikk her for å se database-innholdet i Firebase"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Firebase Sky: Tilkoblet (Klikk for å se database)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white transition-all border border-stone-700 text-xs font-semibold cursor-pointer shadow-sm active:scale-95"
              aria-label="Lukk administrasjonsvindu"
            >
              <span>Lukk</span>
              <X className="w-4 h-4 text-stone-300" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-stone-100 border-b border-stone-200 px-3 sm:px-6 pt-2 flex items-center gap-1.5 shrink-0 overflow-x-auto scrollbar-thin">
          <button
            onClick={() => setActiveTab('innhold')}
            className={`px-3 py-2 rounded-t-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'innhold'
                ? 'bg-white text-stone-900 border-t-2 border-amber-500 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-amber-600" />
            <span>Tekst (CMS)</span>
          </button>

          <button
            onClick={() => setActiveTab('galleri')}
            className={`px-3 py-2 rounded-t-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'galleri'
                ? 'bg-white text-stone-900 border-t-2 border-amber-500 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-amber-500" />
            <span>Galleri</span>
          </button>

          <button
            onClick={() => setActiveTab('medlemmer')}
            className={`px-3 py-2 rounded-t-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'medlemmer'
                ? 'bg-white text-stone-900 border-t-2 border-amber-500 shadow-sm font-extrabold'
                : 'text-stone-700 hover:text-stone-900 bg-stone-200/60'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>Medlemsliste ({members?.length || 0})</span>
            {pendingTrialCount > 0 ? (
              <span className="text-[9px] bg-amber-500 text-stone-950 font-black px-1.5 py-0.5 rounded-full ml-0.5 animate-pulse">
                {pendingTrialCount} nye prøvetimer
              </span>
            ) : (
              <span className="text-[9px] bg-stone-900 text-amber-400 font-bold px-1.5 py-0.5 rounded-full ml-0.5">LUKKET</span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('instruktorer')}
            className={`px-3 py-2 rounded-t-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'instruktorer'
                ? 'bg-white text-stone-900 border-t-2 border-amber-500 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-amber-500" />
            <span>Instruktører ({tempInstructors.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('leir')}
            className={`px-3 py-2 rounded-t-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'leir'
                ? 'bg-white text-stone-900 border-t-2 border-amber-500 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            <span>Sommerleir</span>
            <span className="text-[9px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded-full">
              {activeCampRegCount} påmeldt
            </span>
          </button>

          <button
            onClick={() => setActiveTab('klubb')}
            className={`px-3 py-2 rounded-t-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'klubb'
                ? 'bg-white text-stone-900 border-t-2 border-amber-500 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 text-[#ff5b24]" />
            <span>Vipps & Klubb</span>
          </button>

          {/* Dedicated Eye-Catching Cloud Data Tab */}
          <button
            onClick={() => {
              setActiveTab('database');
              handleFetchCloudData();
            }}
            className={`px-3.5 py-2 rounded-t-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs ${
              activeTab === 'database'
                ? 'bg-emerald-50 text-emerald-950 border-t-2 border-emerald-600 shadow-sm'
                : 'bg-emerald-100/70 text-emerald-900 hover:bg-emerald-200 border border-emerald-300'
            }`}
          >
            <Database className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="font-extrabold text-emerald-900">Skydata & Firebase</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
          </button>

          <button
            onClick={() => setActiveTab('sikkerhet')}
            className={`px-3 py-2 rounded-t-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'sikkerhet'
                ? 'bg-white text-stone-900 border-t-2 border-amber-500 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Admin-brukere & Tilgang</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6 text-xs text-stone-700">
          
          {/* TAB 1: INNHOLD & NETTSIDETEKSTER (CMS) */}
          {activeTab === 'innhold' && (
            <div className="space-y-6">
              <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-2xl flex items-start gap-3">
                <FileText className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-amber-900 text-sm">Rediger Innhold & Bilder på Nettsiden</h4>
                  <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
                    Her kan du redigere overskrifter, introtekster og bytte bilder for nettsidens hovedseksjoner. 
                    Du kan både laste opp bilder fra mobilen/PC-en og lime inn eksterne bildelenker.
                  </p>
                </div>
              </div>

              {/* Sub-tabs for content sections */}
              <div className="flex gap-2 border-b border-stone-200 pb-2">
                <button
                  type="button"
                  onClick={() => setContentSubTab('forside')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    contentSubTab === 'forside'
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  1. Forsiden (Hero & Velkomst)
                </button>
                <button
                  type="button"
                  onClick={() => setContentSubTab('om-jujutsu')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    contentSubTab === 'om-jujutsu'
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  2. Hva er Ju Jitsu (Tradisjon)
                </button>
                <button
                  type="button"
                  onClick={() => setContentSubTab('soke-yamaue')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    contentSubTab === 'soke-yamaue'
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  3. Vår Stilart & Soke Yamaue
                </button>
              </div>

              {/* SUBTAB: FORSIDE */}
              {contentSubTab === 'forside' && (
                <div className="space-y-4 animate-in fade-in">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Hovedoverskrift på Forsiden (Hero)
                    </label>
                    <input
                      type="text"
                      value={tempSiteContent.hero.title}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        hero: { ...tempSiteContent.hero, title: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Velkomsttekst / Ingress
                    </label>
                    <textarea
                      rows={3}
                      value={tempSiteContent.hero.description}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        hero: { ...tempSiteContent.hero, description: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  {/* Hero Background Image */}
                  <ImageInput
                    label="Bakgrunnsbilde for Toppseksjonen (Hero)"
                    value={tempSiteContent.hero.bgImage}
                    onChange={(val) => setTempSiteContent({
                      ...tempSiteContent,
                      hero: { ...tempSiteContent.hero, bgImage: val }
                    })}
                    aspectRatio="video"
                    helperText="Bruk et mørkt, stemningsfullt kampsportbilde for optimal lesbarhet."
                    presets={[
                      { name: 'Klassisk dojo', url: 'https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=2000&q=80' },
                      { name: 'Ju Jitsu kast', url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=2000&q=80' },
                      { name: 'Tatami matter', url: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=2000&q=80' },
                    ]}
                    mediaLibrary={tempMediaLibrary}
                    onUpdateMediaLibrary={setTempMediaLibrary}
                  />

                  {/* Forside Kittel Card Image */}
                  <ImageInput
                    label="Bilde av Klubbleder (Kittel-kort på Forsiden)"
                    value={tempSiteContent.hero.kittelCardImage}
                    onChange={(val) => setTempSiteContent({
                      ...tempSiteContent,
                      hero: { ...tempSiteContent.hero, kittelCardImage: val }
                    })}
                    aspectRatio="portrait"
                    helperText="Vises i klubbleder-kortet øverst og i Kittel Gjernes-seksjonen på forsiden."
                    mediaLibrary={tempMediaLibrary}
                    onUpdateMediaLibrary={setTempMediaLibrary}
                  />
                </div>
              )}

              {/* SUBTAB: OM JU JITSU */}
              {contentSubTab === 'om-jujutsu' && (
                <div className="space-y-4 animate-in fade-in">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Sidetittel
                    </label>
                    <input
                      type="text"
                      value={tempSiteContent.aboutJuJitsu.title}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        aboutJuJitsu: { ...tempSiteContent.aboutJuJitsu, title: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Introduksjonstekst
                    </label>
                    <textarea
                      rows={3}
                      value={tempSiteContent.aboutJuJitsu.intro}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        aboutJuJitsu: { ...tempSiteContent.aboutJuJitsu, intro: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Overskrift for Historiedelen
                    </label>
                    <input
                      type="text"
                      value={tempSiteContent.aboutJuJitsu.historyTitle}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        aboutJuJitsu: { ...tempSiteContent.aboutJuJitsu, historyTitle: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Historietekst
                    </label>
                    <textarea
                      rows={4}
                      value={tempSiteContent.aboutJuJitsu.historyText}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        aboutJuJitsu: { ...tempSiteContent.aboutJuJitsu, historyText: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  {/* About Ju Jitsu Image */}
                  <ImageInput
                    label="Bilde til «Hva er Ju Jutsu?»-siden"
                    value={tempSiteContent.aboutJuJitsu.image}
                    onChange={(val) => setTempSiteContent({
                      ...tempSiteContent,
                      aboutJuJitsu: { ...tempSiteContent.aboutJuJitsu, image: val }
                    })}
                    aspectRatio="video"
                    helperText="Vises på «Hva er Ju Jutsu?»-siden sammen med introduksjonen."
                    mediaLibrary={tempMediaLibrary}
                    onUpdateMediaLibrary={setTempMediaLibrary}
                  />
                </div>
              )}

              {/* SUBTAB: SOKE YAMAUE */}
              {contentSubTab === 'soke-yamaue' && (
                <div className="space-y-4 animate-in fade-in">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Sidetittel
                    </label>
                    <input
                      type="text"
                      value={tempSiteContent.sokeYamaue.title}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        sokeYamaue: { ...tempSiteContent.sokeYamaue, title: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Introduksjonstekst
                    </label>
                    <textarea
                      rows={3}
                      value={tempSiteContent.sokeYamaue.intro}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        sokeYamaue: { ...tempSiteContent.sokeYamaue, intro: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:border-amber-500"
                    />
                  </div>

                  {/* Soke Photo */}
                  <ImageInput
                    label="Hovedportrett av Soke Yamaue"
                    value={tempSiteContent.sokeYamaue.image}
                    onChange={(val) => setTempSiteContent({
                      ...tempSiteContent,
                      sokeYamaue: { ...tempSiteContent.sokeYamaue, image: val }
                    })}
                    aspectRatio="portrait"
                    helperText="Last opp eller velg et portrett av Soke Yamaue."
                    mediaLibrary={tempMediaLibrary}
                    onUpdateMediaLibrary={setTempMediaLibrary}
                  />

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-stone-800">
                      Filosofisk sitat fra Soke Yamaue
                    </label>
                    <textarea
                      rows={2}
                      value={tempSiteContent.sokeYamaue.quote}
                      onChange={(e) => setTempSiteContent({
                        ...tempSiteContent,
                        sokeYamaue: { ...tempSiteContent.sokeYamaue, quote: e.target.value }
                      })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:border-amber-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: BILDEGALLERI & UNSPASH */}
          {activeTab === 'galleri' && (
            <div className="space-y-4">
              <MediaGallery
                mediaLibrary={tempMediaLibrary}
                onUpdateMediaLibrary={async (items) => {
                  setSaveError('');
                  setTempMediaLibrary(items);
                  if (onUpdateMediaLibrary) onUpdateMediaLibrary(items);
                  const res = await saveClubDataWithResult({
                    clubConfig: tempConfig,
                    siteContent: tempSiteContent,
                    instructors: tempInstructors,
                    summerCamp: tempCamp,
                    classes: classes,
                    mediaLibrary: items,
                  });
                  if (res.success) {
                    triggerSaveToast();
                  } else {
                    setSaveError(res.error || 'Kunne ikke lagre bildegalleriet til skyen.');
                  }
                }}
              />
            </div>
          )}

          {/* TAB: LUKKET MEDLEMSLISTE & PRØVETIMER */}
          {activeTab === 'medlemmer' && (
            <MemberList
              members={members || []}
              onAddMember={onAddMember || (() => {})}
              onUpdateMember={onUpdateMember || (() => {})}
              onDeleteMember={onDeleteMember || (() => {})}
              onToggleFee={onToggleFee || (() => {})}
              trialBookings={trialBookings}
              onUpdateTrialBookingStatus={onUpdateTrialBookingStatus}
              onDeleteTrialBooking={onDeleteTrialBooking}
            />
          )}

          {/* TAB 3: INSTRUKTØRER & BILDER */}
          {activeTab === 'instruktorer' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-stone-900 text-sm">Vedlikehold Instruktører & Bilder</h4>
                  <p className="text-[11px] text-stone-500">
                    Rediger bilder, gradering, roller og biografier for klubbens trenere.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddInst(!showAddInst)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddInst ? 'Avbryt' : 'Ny Instruktør'}</span>
                </button>
              </div>

              {/* Form to Add New Instructor */}
              {showAddInst && (
                <div className="bg-stone-50 border border-stone-300 p-4 rounded-2xl space-y-3 animate-in fade-in">
                  <h5 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
                    Legg til ny instruktør
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="Fullt navn (f.eks. Sensei Ola Nordmann)"
                      value={newInst.name}
                      onChange={(e) => setNewInst({ ...newInst, name: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Grad (f.eks. 2. Dan)"
                      value={newInst.rank}
                      onChange={(e) => setNewInst({ ...newInst, rank: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Rolle (f.eks. Ungdomstrener)"
                      value={newInst.role}
                      onChange={(e) => setNewInst({ ...newInst, role: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                    />
                  </div>

                  <ImageInput
                    label="Instruktørbilde"
                    value={newInst.image || ''}
                    onChange={(url) => setNewInst({ ...newInst, image: url })}
                    aspectRatio="square"
                    mediaLibrary={tempMediaLibrary}
                    onUpdateMediaLibrary={setTempMediaLibrary}
                  />

                  <textarea
                    rows={2}
                    placeholder="Kort biografi og kampsportbakgrunn..."
                    value={newInst.bio}
                    onChange={(e) => setNewInst({ ...newInst, bio: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddInstructor}
                    className="px-4 py-2 bg-stone-900 text-white font-bold text-xs rounded-lg cursor-pointer"
                  >
                    Lagre instruktør
                  </button>
                </div>
              )}

              {/* Edit Modal / Expand for an existing instructor */}
              {editingInstData && (
                <div className="bg-amber-50/70 border-2 border-amber-400 p-5 rounded-2xl space-y-4 animate-in fade-in shadow-md">
                  <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                    <h5 className="font-bold text-stone-900 text-sm flex items-center gap-2">
                      <Edit2 className="w-4 h-4 text-amber-700" />
                      <span>Rediger instruktør: {editingInstData.name}</span>
                    </h5>
                    <button
                      type="button"
                      onClick={handleCancelEditInstructor}
                      className="text-stone-500 hover:text-stone-800 text-xs font-semibold"
                    >
                      Lukk redigering
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 mb-1">Navn</label>
                      <input
                        type="text"
                        value={editingInstData.name}
                        onChange={(e) => setEditingInstData({ ...editingInstData, name: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 mb-1">Grad</label>
                      <input
                        type="text"
                        value={editingInstData.rank}
                        onChange={(e) => setEditingInstData({ ...editingInstData, rank: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 mb-1">Rolle i klubben</label>
                      <input
                        type="text"
                        value={editingInstData.role}
                        onChange={(e) => setEditingInstData({ ...editingInstData, role: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white"
                      />
                    </div>
                  </div>

                  {/* Image Input */}
                  <ImageInput
                    label="Instruktørbilde (Last opp bilde fra telefon/PC eller lim inn URL)"
                    value={editingInstData.image}
                    onChange={(url) => setEditingInstData({ ...editingInstData, image: url })}
                    aspectRatio="square"
                    mediaLibrary={tempMediaLibrary}
                    onUpdateMediaLibrary={setTempMediaLibrary}
                  />

                  <div>
                    <label className="block text-[10px] font-bold text-stone-700 mb-1">Biografi & Erfaring</label>
                    <textarea
                      rows={3}
                      value={editingInstData.bio}
                      onChange={(e) => setEditingInstData({ ...editingInstData, bio: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-stone-700 mb-1">Filosofisitat</label>
                    <input
                      type="text"
                      value={editingInstData.philosophy || ''}
                      onChange={(e) => setEditingInstData({ ...editingInstData, philosophy: e.target.value })}
                      placeholder="«Ju Jutsu bygger trygge mennesker...»"
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleSaveEditedInstructor}
                      className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>Lagre endringer for {editingInstData.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelEditInstructor}
                      className="px-3 py-2 text-stone-600 hover:text-stone-900 text-xs font-semibold"
                    >
                      Avbryt
                    </button>
                  </div>
                </div>
              )}

              {/* Instructor List */}
              <div className="space-y-3">
                {tempInstructors.map((inst) => (
                  <div
                    key={inst.id}
                    className="bg-stone-50 p-4 rounded-xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-stone-300 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          inst.image && !inst.image.startsWith('firestore-image://')
                            ? inst.image
                            : 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=400&q=80'
                        }
                        alt={inst.name}
                        className="w-14 h-14 rounded-xl object-cover border border-stone-300 shadow-sm"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900 text-sm">{inst.name}</span>
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                            {inst.rank}
                          </span>
                          {inst.isGuestInstructor && (
                            <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold">
                              København
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-500 mt-0.5">{inst.role} • {inst.experienceYears} års erfaring</p>
                        <p className="text-[11px] text-stone-600 line-clamp-1 mt-1 max-w-md">{inst.bio}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditInstructor(inst)}
                        className="px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-amber-600" />
                        <span>Rediger bilde & tekst</span>
                      </button>

                      {!inst.isGuestInstructor && (
                        <button
                          type="button"
                          onClick={() => handleDeleteInstructor(inst.id)}
                          className="p-2 text-stone-400 hover:text-red-600 transition-colors cursor-pointer"
                          title="Slett instruktør"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: SOMMERLEIR, PÅMELDINGSLISTER & GALLERI */}
          {activeTab === 'leir' && (
            <div className="space-y-6">
              {/* Sub-tab Switcher */}
              <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-3">
                <button
                  type="button"
                  onClick={() => setLeirSubTab('pamelding')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    leirSubTab === 'pamelding'
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  <span>Påmeldingslister & Historikk ({campRegistrations.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeirSubTab('info')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    leirSubTab === 'info'
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>Leirinfo, Program & Fotogalleri</span>
                </button>
              </div>

              {leirSubTab === 'pamelding' &&
                onSaveCampEvent &&
                onSetCampEventStatus &&
                onDeleteCampEvent &&
                onAddCampRegistration &&
                onUpdateCampRegistration &&
                onUpdateCampPaymentStatus &&
                onDeleteCampRegistration && (
                  <CampRegistrationsManager
                    events={campEvents}
                    registrations={campRegistrations}
                    onSaveEvent={onSaveCampEvent}
                    onSetEventStatus={onSetCampEventStatus}
                    onDeleteEvent={onDeleteCampEvent}
                    onAddRegistration={onAddCampRegistration}
                    onUpdateRegistration={onUpdateCampRegistration}
                    onUpdatePaymentStatus={onUpdateCampPaymentStatus}
                    onDeleteRegistration={onDeleteCampRegistration}
                  />
                )}

              {leirSubTab === 'info' && (
                <div className="space-y-6">
                  <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-2xl flex items-start gap-3">
                    <Sun className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-amber-900 text-sm">Administrasjon av Årlig Sommerleir & Fotogalleri</h4>
                      <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
                        Oppdater leir-tema, datoer, gjesteinstruktør (Soke Yamaue fra København), priser og fotogalleri fra tidligere leirer.
                      </p>
                    </div>
                  </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Leirtema</label>
                  <input
                    type="text"
                    value={tempCamp.theme}
                    onChange={(e) => setTempCamp({ ...tempCamp, theme: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Datoer</label>
                  <input
                    type="text"
                    value={tempCamp.dates}
                    onChange={(e) => setTempCamp({ ...tempCamp, dates: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Spesiell gjestelærer</label>
                  <input
                    type="text"
                    value={tempCamp.specialGuest}
                    onChange={(e) => setTempCamp({ ...tempCamp, specialGuest: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Gjestens rolle / tittel</label>
                  <input
                    type="text"
                    value={tempCamp.specialGuestRole}
                    onChange={(e) => setTempCamp({ ...tempCamp, specialGuestRole: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Påmeldingsstatus</label>
                  <select
                    value={tempCamp.status}
                    onChange={(e) => setTempCamp({ ...tempCamp, status: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:border-amber-500"
                  >
                    <option>Åpen for påmelding</option>
                    <option>Få plasser igjen</option>
                    <option>Fulltegnet</option>
                  </select>
                </div>
              </div>

              {/* Prices */}
              <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-3">
                <h4 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
                  Priser for sommerleir (NOK)
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">Full helg (Voksen)</label>
                    <input
                      type="number"
                      value={tempCamp.prices.fullCampAdult}
                      onChange={(e) => setTempCamp({
                        ...tempCamp,
                        prices: { ...tempCamp.prices, fullCampAdult: Number(e.target.value) }
                      })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">Full helg (Ungdom)</label>
                    <input
                      type="number"
                      value={tempCamp.prices.fullCampYouth}
                      onChange={(e) => setTempCamp({
                        ...tempCamp,
                        prices: { ...tempCamp.prices, fullCampYouth: Number(e.target.value) }
                      })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">Dagspass</label>
                    <input
                      type="number"
                      value={tempCamp.prices.singleDayAdult}
                      onChange={(e) => setTempCamp({
                        ...tempCamp,
                        prices: { ...tempCamp.prices, singleDayAdult: Number(e.target.value) }
                      })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">Festmiddag lørdag</label>
                    <input
                      type="number"
                      value={tempCamp.prices.dinnerParty}
                      onChange={(e) => setTempCamp({
                        ...tempCamp,
                        prices: { ...tempCamp.prices, dinnerParty: Number(e.target.value) }
                      })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 mb-1">Leirbeskrivelse</label>
                <textarea
                  rows={3}
                  value={tempCamp.description}
                  onChange={(e) => setTempCamp({ ...tempCamp, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>

              {/* SUMMER CAMP PHOTO GALLERY MANAGEMENT */}
              <div className="pt-4 border-t border-stone-200 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-heading font-bold text-sm text-stone-900 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-amber-600" />
                      <span>Fotogalleri for Sommerleir ({(tempCamp.gallery || []).length} bilder)</span>
                    </h4>
                    <p className="text-[11px] text-stone-500">
                      Legg til nye bilder eller slett eldre fotografier fra leirgalleriet.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAddPhoto(!showAddPhoto)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showAddPhoto ? 'Avbryt' : 'Legg til leirbilde'}</span>
                  </button>
                </div>

                {/* Form to Add Camp Photo */}
                {showAddPhoto && (
                  <div className="bg-stone-50 border border-stone-300 p-4 rounded-2xl space-y-3 animate-in fade-in">
                    <h5 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
                      Nytt bilde i sommerleirgalleriet
                    </h5>

                    {campPhotoError && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                        <span>{campPhotoError}</span>
                      </div>
                    )}

                    <ImageInput
                      label="Velg bilde (Last opp fra mobil/PC eller lim inn URL)"
                      value={newPhoto.url || ''}
                      onChange={(url) => {
                        setNewPhoto({ ...newPhoto, url });
                        setCampPhotoError('');
                      }}
                      aspectRatio="video"
                      mediaLibrary={tempMediaLibrary}
                      onUpdateMediaLibrary={setTempMediaLibrary}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-stone-700 mb-1">Bildetittel</label>
                        <input
                          type="text"
                          placeholder="f.eks. Mesterdemonstrasjon på tatamien"
                          value={newPhoto.title}
                          onChange={(e) => setNewPhoto({ ...newPhoto, title: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-stone-700 mb-1">Kategori</label>
                        <select
                          value={newPhoto.category}
                          onChange={(e) => setNewPhoto({ ...newPhoto, category: e.target.value as any })}
                          className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                        >
                          <option value="trening">Trening</option>
                          <option value="gradering">Gradering</option>
                          <option value="sosialt">Sosialt / Middag</option>
                          <option value="soke">Soke Yamaue</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-stone-700 mb-1">Årstall</label>
                        <input
                          type="number"
                          value={newPhoto.year}
                          onChange={(e) => setNewPhoto({ ...newPhoto, year: Number(e.target.value) })}
                          className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-stone-700 mb-1">Bildetekst (Beskrivelse)</label>
                      <input
                        type="text"
                        placeholder="Kort tekst om hva som skjer på bildet..."
                        value={newPhoto.caption}
                        onChange={(e) => setNewPhoto({ ...newPhoto, caption: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isSavingCampPhoto}
                      onClick={handleAddCampPhoto}
                      className="px-4 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isSavingCampPhoto ? 'Lagrer bilde...' : 'Legg til og lagre bilde'}</span>
                    </button>
                  </div>
                )}

                {/* Gallery Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {(tempCamp.gallery || []).map((photo) => (
                    <div
                      key={photo.id}
                      className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-sm flex flex-col justify-between"
                    >
                      <div className="relative aspect-video bg-stone-100">
                        <img
                          src={photo.url}
                          alt={photo.title}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteCampPhoto(photo.id)}
                          className="absolute top-1.5 right-1.5 p-1 bg-stone-900/80 hover:bg-red-600 text-white rounded-lg transition-colors shadow cursor-pointer"
                          title="Slett bilde"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-2.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-stone-900 text-xs truncate">{photo.title}</span>
                          <span className="text-[10px] font-mono text-stone-400">{photo.year}</span>
                        </div>
                        <p className="text-[10px] text-stone-500 line-clamp-1">{photo.caption}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: VIPPS & KLUBBINNSTILLINGER */}
          {activeTab === 'klubb' && (
            <div className="space-y-5">
              <div className="bg-[#ff5b24]/10 border border-[#ff5b24]/30 p-4 rounded-2xl flex items-start gap-3">
                <QrCode className="w-5 h-5 text-[#ff5b24] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-stone-900 text-sm">Vippsnummer & Kontaktperson</h4>
                  <p className="text-[11px] text-stone-600 leading-relaxed mt-0.5">
                    Endre klubbens offisielle Vippsnummer. Alle QR-koder og betalingslenker på nettsiden oppdateres automatisk til dette nummeret!
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Klubbens Vippsnummer *</label>
                  <input
                    type="text"
                    value={tempConfig.vippsNumber}
                    onChange={(e) => setTempConfig({ ...tempConfig, vippsNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono font-bold text-stone-900 text-sm focus:border-[#ff5b24]"
                  />
                  <p className="text-[10px] text-stone-400 mt-1">Dette vises på QR-kodene og i instruksjonene.</p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">Klubbnavn</label>
                  <input
                    type="text"
                    value={tempConfig.clubName}
                    onChange={(e) => setTempConfig({ ...tempConfig, clubName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-stone-200">
                <h4 className="font-bold text-stone-900 text-xs uppercase tracking-wider mb-3">
                  Kontaktperson i klubben
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">Navn</label>
                    <input
                      type="text"
                      value={tempConfig.contactPerson.name}
                      onChange={(e) => setTempConfig({
                        ...tempConfig,
                        contactPerson: { ...tempConfig.contactPerson, name: e.target.value }
                      })}
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">Rolle</label>
                    <input
                      type="text"
                      value={tempConfig.contactPerson.role}
                      onChange={(e) => setTempConfig({
                        ...tempConfig,
                        contactPerson: { ...tempConfig.contactPerson, role: e.target.value }
                      })}
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">Telefon</label>
                    <input
                      type="text"
                      value={tempConfig.contactPerson.phone}
                      onChange={(e) => setTempConfig({
                        ...tempConfig,
                        contactPerson: { ...tempConfig.contactPerson, phone: e.target.value }
                      })}
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-1">E-post</label>
                    <input
                      type="email"
                      value={tempConfig.contactPerson.email}
                      onChange={(e) => setTempConfig({
                        ...tempConfig,
                        contactPerson: { ...tempConfig.contactPerson, email: e.target.value }
                      })}
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ADMIN-BRUKERE & TILGANG (FIREBASE AUTH) */}
          {activeTab === 'sikkerhet' && (
            <div className="space-y-6">
              {/* Logged-in user + personal password management */}
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase tracking-wider block">
                      Innlogget med Firebase Authentication
                    </span>
                    <h4 className="font-heading font-bold text-base text-stone-900 flex flex-wrap items-center gap-2">
                      <span>{currentUser?.displayName || currentUser?.email || 'Administrator'}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase">
                        {adminRole || 'Klubbadmin'}
                      </span>
                    </h4>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      E-post: <strong>{currentUser?.email}</strong> • Innloggingsmåte:{' '}
                      <strong>{isPasswordProvider ? 'E-post & personlig passord' : 'Google-konto'}</strong>
                    </p>
                    <p className="text-[11px] text-amber-700 font-medium mt-1">
                      Innloggingen gjelder ut dagen – av sikkerhetshensyn logges du automatisk ut neste dag.
                    </p>
                  </div>
                </div>

                {passwordToast && (
                  <div className="p-3 rounded-xl text-xs flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{passwordToast}</span>
                  </div>
                )}

                {passwordError && (
                  <div className="p-3 rounded-xl text-xs flex items-center gap-2 bg-red-50 text-red-800 border border-red-200">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                )}

                {isPasswordProvider ? (
                  <form onSubmit={handleChangePassword} className="space-y-3 max-w-md pt-1">
                    <h5 className="font-bold text-xs text-stone-800 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Bytt ditt personlige passord</span>
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Nytt passord (minst 6 tegn):
                        </label>
                        <input
                          type="password"
                          placeholder="Nytt passord..."
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700 mb-1">
                          Gjenta nytt passord:
                        </label>
                        <input
                          type="password"
                          placeholder="Gjenta passord..."
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={isChangingPassword}
                      className="px-4 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow"
                    >
                      {isChangingPassword ? 'Oppdaterer...' : 'Oppdater mitt passord'}
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                    <p className="text-[11px] text-stone-600 leading-relaxed max-w-lg">
                      Du er logget inn via Google-kontoen din. Passordet administreres av Google, eller du kan få tilsendt en e-postlenke dersom du også vil sette et eget e-postpassord.
                    </p>
                    <button
                      type="button"
                      onClick={handleSendPasswordResetSelf}
                      className="px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-800 font-semibold text-xs rounded-lg border border-stone-300 cursor-pointer"
                    >
                      Send passord-lenke på e-post
                    </button>
                  </div>
                )}
              </div>

              {/* Invite New Admin (No Google Account Needed) */}
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
                <div className="border-b border-stone-100 pb-3">
                  <h4 className="font-heading font-bold text-sm text-stone-900 flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-amber-600" />
                    <span>Inviter ny administrator (uten krav om Google-konto)</span>
                  </h4>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                    Legg inn e-postadressen til personen som skal få administratortilgang (f.eks. online.no, outlook.com eller gmail.com). Når vedkommende aktiverer invitasjonen med sin egen e-post og velger sitt eget passord, får de full tilgang.
                  </p>
                </div>

                {inviteErrorMsg && (
                  <div className="p-3 rounded-xl text-xs flex items-center gap-2 bg-red-50 text-red-800 border border-red-200">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{inviteErrorMsg}</span>
                  </div>
                )}

                {inviteStatusMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{inviteStatusMsg}</span>
                    </div>
                    {lastInvitedInfo && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-emerald-900">
                          Send aktiveringsoppskriften til {lastInvitedInfo.name} på SMS eller e-post:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyInviteGuide(lastInvitedInfo.name, lastInvitedInfo.email)}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          {copiedInviteGuide ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedInviteGuide ? 'Instruksjon kopiert!' : 'Kopier velkomstmelding'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleCreateInvite} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Navn på ny admin:
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="f.eks. Kittel Gjernes"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      E-postadresse:
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="f.eks. kitt-g@online.no"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Rolle i klubben:
                    </label>
                    <input
                      type="text"
                      placeholder="f.eks. Klubbleder"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-stone-900"
                    />
                  </div>
                  <div className="sm:col-span-12 flex justify-end">
                    <button
                      type="submit"
                      disabled={inviteBusy}
                      className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <Plus className="w-4 h-4 text-amber-400" />
                      <span>{inviteBusy ? 'Oppretter...' : 'Legg til admin-invitasjon'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Active Admins & Invites Lists */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Active Admins */}
                <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
                  <h4 className="font-heading font-bold text-sm text-stone-900 flex items-center justify-between border-b border-stone-100 pb-2.5">
                    <span className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                      <span>Aktive administratorer ({admins.length})</span>
                    </span>
                  </h4>

                  {admins.length === 0 ? (
                    <p className="text-xs text-stone-500 py-2">Laster administratorer...</p>
                  ) : (
                    <div className="space-y-2">
                      {admins.map((admin) => {
                        const isOwner = admin.email === BOOTSTRAPPED_ADMIN_EMAIL;
                        const isSelf = admin.uid === currentUser?.uid;
                        return (
                          <div
                            key={admin.uid}
                            className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-xs text-stone-900 truncate">
                                  {admin.name}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                  {admin.role}
                                </span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                    Deg
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-stone-600 truncate mt-0.5">{admin.email}</p>
                            </div>

                            {!isOwner && !isSelf && (
                              <button
                                type="button"
                                onClick={() => handleRevokeAdmin(admin)}
                                className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                                title="Fjern administratortilgang"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Fjern</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Invites */}
                <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
                  <h4 className="font-heading font-bold text-sm text-stone-900 flex items-center gap-2 border-b border-stone-100 pb-2.5">
                    <Mail className="w-4 h-4 text-amber-600" />
                    <span>Invitasjoner ({adminInvites.length})</span>
                  </h4>

                  {adminInvites.length === 0 ? (
                    <p className="text-xs text-stone-500 py-2">
                      Ingen invitasjoner sendt ennå. Bruk skjemaet over for å invitere en ny administrator.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {adminInvites.map((inv) => (
                        <div
                          key={inv.id}
                          className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-xs text-stone-900 truncate">
                                {inv.name}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  inv.status === 'active'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {inv.status === 'active' ? 'Aktivert' : 'Venter på aktivering'}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-600 truncate mt-0.5">
                              {inv.email} • {inv.role}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {inv.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleCopyInviteGuide(inv.name, inv.email)}
                                className="p-1.5 rounded-lg bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 cursor-pointer"
                                title="Kopier aktiveringsinstruks"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteInvite(inv.id)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 cursor-pointer"
                              title="Slett invitasjon"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Firebase Console One-Time Reminder */}
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-amber-950">
                    Engangsoppsett for e-post og passord i Firebase Console
                  </p>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    For at nye administratorer uten Google-konto skal kunne bruke e-post + passord, må leverandøren{' '}
                    <strong>Email/Password</strong> være aktivert i Firebase Console under Authentication → Sign-in method.
                  </p>
                </div>
                <a
                  href="https://console.firebase.google.com/project/gen-lang-client-0876813662/authentication/providers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] rounded-xl flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <span>Åpne Firebase Auth</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* TAB 6: SKYDATA & FIREBASE DATABASE */}
          {activeTab === 'database' && (
            <div className="space-y-5 animate-in fade-in">
              {/* Database Overview Card */}
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                      <Database className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div>
                      <h4 className="font-heading font-bold text-base text-stone-900 flex items-center gap-2">
                        <span>Google Firebase Firestore</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          Aktiv & Tilkoblet
                        </span>
                      </h4>
                      <p className="text-[11px] text-stone-500">
                        Sanntids skydatabase felles for alle besøkende (både vanlig og privat vindu).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleFetchCloudData}
                      disabled={isLoadingCloud}
                      className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-stone-300"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-stone-600 ${isLoadingCloud ? 'animate-spin' : ''}`} />
                      <span>{isLoadingCloud ? 'Henter...' : 'Oppdater fra skyen'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleForcePushToCloud}
                      disabled={isLoadingCloud}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5 text-emerald-200" />
                      <span>Lagre nåværende til skyen</span>
                    </button>
                  </div>
                </div>

                {cloudSyncToast && (
                  <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{cloudSyncToast}</span>
                  </div>
                )}

                {cloudFetchError && (
                  <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{cloudFetchError}</span>
                  </div>
                )}

                {/* Technical Coordinates Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
                    <span className="font-bold text-stone-500 block text-[10px] uppercase">Database ID</span>
                    <span className="font-mono font-semibold text-stone-900 break-all">
                      ai-studio-risrjujutsuklubb-c1175c4e-fae3-41c2-9f90-818a444ca5c8
                    </span>
                  </div>
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
                    <span className="font-bold text-stone-500 block text-[10px] uppercase">Hoveddokument (Path)</span>
                    <span className="font-mono font-semibold text-stone-900">
                      /clubData/main
                    </span>
                  </div>
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
                    <span className="font-bold text-stone-500 block text-[10px] uppercase">Sist oppdatert i skyen</span>
                    <span className="font-semibold text-stone-900">
                      {cloudDocTime ? new Date(cloudDocTime).toLocaleString('nb-NO') : 'Nettopp bekreftet'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Data Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Instructors card */}
                <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                    <h5 className="font-bold text-stone-900 flex items-center gap-1.5 text-xs">
                      <Users className="w-3.5 h-3.5 text-amber-600" />
                      <span>Instruktører i skyen</span>
                    </h5>
                    <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full font-bold text-[10px]">
                      {(cloudDocData?.instructors || tempInstructors).length} registrert
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-[11px]">
                    {(cloudDocData?.instructors || tempInstructors).map((inst) => (
                      <li key={inst.id} className="flex items-center justify-between bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-100">
                        <span className="font-bold text-stone-800">{inst.name}</span>
                        <span className="font-mono text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 font-bold text-[10px]">
                          {inst.rank}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Club & Leader card */}
                <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                    <h5 className="font-bold text-stone-900 flex items-center gap-1.5 text-xs">
                      <Settings className="w-3.5 h-3.5 text-amber-600" />
                      <span>Klubb & Sommerleir</span>
                    </h5>
                    <span className="text-[10px] text-stone-500 font-mono">Status OK</span>
                  </div>
                  <div className="space-y-2 text-[11px]">
                    <div className="flex justify-between bg-stone-50 px-2.5 py-1.5 rounded-lg">
                      <span className="text-stone-500">Klubb:</span>
                      <span className="font-bold text-stone-900">{(cloudDocData?.clubConfig || tempConfig).clubName}</span>
                    </div>
                    <div className="flex justify-between bg-stone-50 px-2.5 py-1.5 rounded-lg">
                      <span className="text-stone-500">Klubbleder:</span>
                      <span className="font-bold text-stone-900">
                        {(cloudDocData?.instructors || tempInstructors).find(i => i.id === 'kittel-gjernes')?.name || 'Kittel Gjernes'} ({(cloudDocData?.instructors || tempInstructors).find(i => i.id === 'kittel-gjernes')?.rank || '4. dan'})
                      </span>
                    </div>
                    <div className="flex justify-between bg-stone-50 px-2.5 py-1.5 rounded-lg">
                      <span className="text-stone-500">Sommerleir 2026:</span>
                      <span className="font-bold text-stone-900">{(cloudDocData?.summerCamp || tempCamp).dates}</span>
                    </div>
                    <div className="flex justify-between bg-stone-50 px-2.5 py-1.5 rounded-lg">
                      <span className="text-stone-500">Vippsnummer:</span>
                      <span className="font-mono font-bold text-[#ff5b24]">{(cloudDocData?.clubConfig || tempConfig).vippsNumber}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Raw JSON Inspector Accordion */}
              <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="font-bold text-stone-900 text-xs">Rådata fra Firestore</h5>
                    <p className="text-[10px] text-stone-500">Se nøyaktig hva som er lagret i skyen</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRawJson(!showRawJson)}
                      className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      {showRawJson ? 'Skjul rådata' : 'Vis rådata'}
                    </button>
                    {showRawJson && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(JSON.stringify(cloudDocData || tempConfig, null, 2));
                          setCopiedCloudJson(true);
                          setTimeout(() => setCopiedCloudJson(false), 2000);
                        }}
                        className="px-3 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCloudJson ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCloudJson ? 'Kopiert' : 'Kopier JSON'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {showRawJson && (
                  <pre className="bg-stone-900 text-amber-300 p-4 rounded-xl text-[10px] font-mono overflow-x-auto max-h-96 leading-relaxed border border-stone-800">
                    {JSON.stringify(cloudDocData || {
                      clubConfig: tempConfig,
                      siteContent: tempSiteContent,
                      instructors: tempInstructors,
                      summerCamp: tempCamp,
                      classes: classes,
                      mediaLibrary: tempMediaLibrary,
                    }, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-stone-100 p-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (confirm('Nullstille alle data til standardinnstillinger?')) {
                  onResetDefaults();
                  onClose();
                }
              }}
              className="px-3 py-2 text-xs text-stone-500 hover:text-stone-800 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Tilbakestill standard</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSyncModal(true);
                setImportStatus('idle');
                setImportJsonInput('');
              }}
              className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Eksporter innhold til AI-editor eller last ned sikkerhetskopi"
            >
              <Download className="w-3.5 h-3.5 text-amber-700" />
              <span>Eksporter / Synk med AI</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('database');
                handleFetchCloudData();
              }}
              className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Åpne databasedetaljer for Firebase"
            >
              <Database className="w-3.5 h-3.5 text-emerald-700" />
              <span>Se Database (Skydata)</span>
            </button>

            {saveToast && (
              <span className="text-emerald-700 font-bold text-xs flex items-center gap-1 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4" />
                Endringer lagret!
              </span>
            )}
            {saveError && (
              <span className="text-red-700 font-bold text-xs flex items-center gap-1 animate-in fade-in max-w-md">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{saveError}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (confirm('Er du sikker på at du vil logge ut av administrasjonspanelet?')) {
                  onLogout();
                  onClose();
                }
              }}
              className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs rounded-xl border border-red-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Logg ut av administratorøkten"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logg ut av admin</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl cursor-pointer"
            >
              Lukk
            </button>

            <button
              type="button"
              disabled={isSavingAll}
              onClick={handleSaveAll}
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Save className="w-4 h-4 text-amber-400" />
              <span>{isSavingAll ? 'Lagrer...' : 'Lagre alle endringer'}</span>
            </button>
          </div>
        </div>

        {/* SYNC / EXPORT / IMPORT MODAL */}
        {showSyncModal && (
          <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-stone-200 space-y-5 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                    <Download className="w-5 h-5 text-amber-700" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900">Synk & Eksporter til AI-editor</h3>
                    <p className="text-xs text-stone-500">Hvordan få endringer fra GitHub Page tilbake til AI-editoren</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSyncModal(false)}
                  className="p-1.5 rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Informative explanation */}
              <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-2xl text-xs text-stone-700 space-y-2">
                <p className="font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Slik fungerer synkroniseringen:</span>
                </p>
                <p>
                  GitHub Pages er en <strong>statisk nettside</strong>. Når du gjør endringer i admin-panelet her i nettleseren, lagres de trygt i nettleserens minne (<code className="bg-amber-100/80 px-1 py-0.5 rounded">localStorage</code>), men nettleseren har av sikkerhetsmessige årsaker ikke lov til å skrive direkte tilbake til GitHub-filene dine automatisk.
                </p>
                <div className="bg-white p-3 rounded-xl border border-amber-200 space-y-1.5 font-medium text-[11px] text-stone-800">
                  <p className="font-bold text-stone-900">For å bake endringene permanent inn i kildekoden for alle besøkende:</p>
                  <ol className="list-decimal list-inside space-y-1 text-stone-600">
                    <li>Trykk på <strong>«Kopier for AI-editor»</strong> under.</li>
                    <li>Gå til chatten i AI Studio og skriv: <em className="text-amber-800">«Oppdater kildekoden med dette innholdet»</em> og lim inn.</li>
                    <li>AI-editoren oppdaterer kildefilene direkte. Neste gang koden pushes til GitHub, vises dine oppdateringer automatisk for alle i hele verden!</li>
                  </ol>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopySyncData}
                  className="flex-1 py-2.5 px-4 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow transition-all"
                >
                  {copiedSync ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-300">Kopiert til utklippstavle!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-amber-400" />
                      <span>Kopier alt innhold for AI-editor (JSON)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="py-2.5 px-4 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer border border-stone-300 transition-colors"
                >
                  <Download className="w-4 h-4 text-stone-600" />
                  <span>Last ned .json-fil</span>
                </button>
              </div>

              {/* Import / Restore Section */}
              <div className="pt-4 border-t border-stone-200 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                    <UploadCloud className="w-4 h-4 text-stone-600" />
                    <span>Gjenopprett eller overfør data fra en annen enhet:</span>
                  </h4>
                </div>
                <textarea
                  rows={3}
                  placeholder="Lim inn JSON-data her for å gjenopprette innhold på denne enheten..."
                  value={importJsonInput}
                  onChange={(e) => {
                    setImportJsonInput(e.target.value);
                    setImportStatus('idle');
                  }}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-stone-300 bg-stone-50 text-stone-900 focus:bg-white focus:border-amber-500"
                />

                {importStatus === 'error' && (
                  <p className="text-xs text-red-600 font-semibold">{importErrorMessage}</p>
                )}

                {importStatus === 'success' && (
                  <p className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Innholdet ble importert og lagret!
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleApplyImport}
                    disabled={!importJsonInput.trim()}
                    className="px-4 py-2 bg-stone-800 hover:bg-stone-900 disabled:opacity-40 text-white font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Bruk importert data
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
};
