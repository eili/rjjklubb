import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocs,
  onSnapshot,
  getDocFromServer,
  collection,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  updatePassword,
  signOut,
  onAuthStateChanged,
  reload,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ClubConfig,
  SiteContent,
  Instructor,
  SummerCampInfo,
  TrainingClass,
  MediaItem,
  Member,
  TrialBooking,
  AdminUser,
  AdminInvite,
  CampPhoto,
} from '../types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'eivind1966@gmail.com';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
    },
    operationType,
    path,
  };
  console.warn('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const cleaned: Record<string, any> = {};
  Object.keys(obj).forEach((key) => {
    if (obj[key] !== undefined) {
      cleaned[key] = obj[key];
    }
  });
  return cleaned as T;
}

// Test connectivity on initial boot as required by Firestore integration
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'clubData', 'connection_test'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase Firestore client is offline, using local data fallback.');
    }
    return false;
  }
}

// ==========================================
// FIREBASE AUTHENTICATION & ADMIN ACCESS
// ==========================================

export interface AdminAccessResult {
  isAdmin: boolean;
  needsEmailVerification: boolean;
  notInvited: boolean;
  role: string | null;
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
}

export async function registerWithEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim() });
  }
  await sendEmailVerification(cred.user);
  return cred;
}

export async function resendVerificationEmail(user: User) {
  await sendEmailVerification(user);
}

export async function reloadCurrentUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
}

export async function sendAdminPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function changeCurrentPassword(newPassword: string) {
  if (!auth.currentUser) {
    throw new Error('Ingen bruker er logget inn.');
  }
  await updatePassword(auth.currentUser, newPassword);
}

export async function logoutFirebase() {
  await signOut(auth);
}

export function subscribeToAuthChanges(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Checks if the signed-in Firebase user is an active admin or has a pending invite to claim.
 * Enforces verified email matching firestore.rules.
 */
export async function checkAndClaimAdminAccess(user: User): Promise<AdminAccessResult> {
  const normalizedEmail = (user.email || '').trim().toLowerCase();

  if (!normalizedEmail || !user.emailVerified) {
    return {
      isAdmin: false,
      needsEmailVerification: true,
      notInvited: false,
      role: null,
    };
  }

  const adminRef = doc(db, 'admins', user.uid);
  const now = new Date().toISOString();
  const providerId = user.providerData[0]?.providerId || 'password';

  try {
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      const adminData = adminSnap.data() as AdminUser;
      updateDoc(adminRef, { lastLoginAt: now }).catch(() => {});
      return {
        isAdmin: true,
        needsEmailVerification: false,
        notInvited: false,
        role: adminData.role || 'Klubbadmin',
      };
    }

    // Bootstrapped owner check
    if (normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      const ownerDoc: AdminUser = {
        uid: user.uid,
        email: normalizedEmail,
        name: user.displayName || 'Eivind (Klubbeier)',
        role: 'Hovedadministrator (Eier)',
        provider: providerId,
        addedBy: 'system',
        createdAt: now,
        lastLoginAt: now,
      };
      await setDoc(adminRef, ownerDoc);
      return {
        isAdmin: true,
        needsEmailVerification: false,
        notInvited: false,
        role: ownerDoc.role,
      };
    }

    // Check for a pending invite matching the user's verified email
    const invitesQuery = query(
      collection(db, 'adminInvites'),
      where('email', '==', normalizedEmail),
      where('status', '==', 'pending')
    );
    const inviteSnap = await getDocs(invitesQuery);

    if (!inviteSnap.empty) {
      const inviteDoc = inviteSnap.docs[0];
      const inviteData = inviteDoc.data() as AdminInvite;

      const batch = writeBatch(db);
      const newAdmin: AdminUser = {
        uid: user.uid,
        email: normalizedEmail,
        name: (user.displayName || inviteData.name || normalizedEmail.split('@')[0]).slice(0, 120),
        role: (inviteData.role || 'Klubbadmin').slice(0, 100),
        provider: providerId,
        inviteId: inviteDoc.id,
        addedBy: inviteData.invitedByEmail || '',
        createdAt: now,
        lastLoginAt: now,
      };
      batch.set(adminRef, newAdmin);
      batch.update(doc(db, 'adminInvites', inviteDoc.id), {
        status: 'active',
        claimedByUid: user.uid,
        activatedAt: now,
      });
      await batch.commit();

      return {
        isAdmin: true,
        needsEmailVerification: false,
        notInvited: false,
        role: newAdmin.role,
      };
    }

    return {
      isAdmin: false,
      needsEmailVerification: false,
      notInvited: true,
      role: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
    // Bootstrapped admin fallback even if admins doc could not be synced yet
    if (normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      return {
        isAdmin: true,
        needsEmailVerification: false,
        notInvited: false,
        role: 'Hovedadministrator (Eier)',
      };
    }
    return {
      isAdmin: false,
      needsEmailVerification: false,
      notInvited: true,
      role: null,
    };
  }
}

// Subscribe to active admins list (admin only)
export function subscribeToAdmins(
  onData: (admins: AdminUser[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, 'admins');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: AdminUser[] = [];
      snap.forEach((d) => {
        list.push({ ...(d.data() as AdminUser), uid: d.id });
      });
      list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'admins');
      if (onError) onError(error);
    }
  );
}

// Subscribe to admin invites (admin only)
export function subscribeToAdminInvites(
  onData: (invites: AdminInvite[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, 'adminInvites');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: AdminInvite[] = [];
      snap.forEach((d) => {
        list.push({ ...(d.data() as AdminInvite), id: d.id });
      });
      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'adminInvites');
      if (onError) onError(error);
    }
  );
}

// Create a new admin invitation
export async function createAdminInvite(params: {
  email: string;
  name: string;
  role: string;
}): Promise<{ success: boolean; inviteId?: string; error?: string }> {
  if (!auth.currentUser) {
    return { success: false, error: 'Du må være logget inn som admin for å sende invitasjon.' };
  }
  const inviteId = `inv_${Date.now()}`;
  const path = `adminInvites/${inviteId}`;
  const normalizedEmail = params.email.trim().toLowerCase();
  const payload: AdminInvite = {
    id: inviteId,
    email: normalizedEmail.slice(0, 150),
    name: params.name.trim().slice(0, 120),
    role: (params.role.trim() || 'Klubbadmin').slice(0, 100),
    status: 'pending',
    invitedByUid: auth.currentUser.uid,
    invitedByEmail: (auth.currentUser.email || '').toLowerCase().slice(0, 150),
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'adminInvites', inviteId), payload);
    return { success: true, inviteId };
  } catch (error) {
    const info = handleFirestoreError(error, OperationType.CREATE, path);
    return { success: false, error: info.error };
  }
}

export async function deleteAdminInvite(inviteId: string): Promise<boolean> {
  const path = `adminInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'adminInvites', inviteId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export async function revokeAdminUser(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

// ==========================================
// CLUB CMS DATA
// ==========================================

export interface FullClubData {
  clubConfig: ClubConfig;
  siteContent: SiteContent;
  instructors: Instructor[];
  summerCamp: SummerCampInfo;
  classes: TrainingClass[];
  mediaLibrary: MediaItem[];
  updatedAt?: string;
  updatedBy?: string;
}

const CLUB_DATA_DOC_PATH = 'clubData/main';

// Subscribe to real-time changes in club data
export function subscribeToClubData(
  onData: (data: FullClubData) => void,
  onError?: (err: any) => void
) {
  const docRef = doc(db, 'clubData', 'main');
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as FullClubData;
        onData(data);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, CLUB_DATA_DOC_PATH);
      if (onError) onError(error);
    }
  );
}

export interface SaveResult {
  success: boolean;
  error?: string;
}

// ==========================================
// SUMMER CAMP PHOTOS (INDIVIDUAL DOCS)
// ==========================================

export function subscribeToCampPhotos(
  onData: (photos: CampPhoto[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, 'campPhotos');
  return onSnapshot(
    colRef,
    (snap) => {
      const photos: CampPhoto[] = [];
      snap.forEach((d) => {
        photos.push({ ...(d.data() as CampPhoto), id: d.id });
      });
      photos.sort((a, b) => (b.id || '').localeCompare(a.id || ''));
      onData(photos);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'campPhotos');
      if (onError) onError(error);
    }
  );
}

export async function saveCampPhotoToFirestore(photo: CampPhoto): Promise<SaveResult> {
  const safeId = (photo.id || `photo_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `campPhotos/${safeId}`;
  try {
    if (!photo.url) {
      return { success: false, error: 'Mangler bilde-URL eller opplastet bilde.' };
    }
    if (photo.url.length > 900_000) {
      return {
        success: false,
        error: 'Bildet er for stort selv etter komprimering (maks ~900 KB). Prøv et mindre bilde.',
      };
    }

    const now = new Date().toISOString();
    const docPayload = {
      id: safeId,
      url: photo.url,
      title: (photo.title || 'Sommerleir').trim().slice(0, 200),
      caption: (photo.caption || '').trim().slice(0, 1000),
      year: Math.min(2100, Math.max(1990, Math.round(Number(photo.year) || 2026))),
      category: (['trening', 'gradering', 'sosialt', 'soke'].includes(photo.category)
        ? photo.category
        : 'trening') as CampPhoto['category'],
      createdAt: now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'campPhotos', safeId), docPayload);
    return { success: true };
  } catch (error: any) {
    const info = handleFirestoreError(error, OperationType.WRITE, path);
    return { success: false, error: info.error };
  }
}

export async function deleteCampPhotoFromFirestore(photoId: string): Promise<boolean> {
  const safeId = photoId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `campPhotos/${safeId}`;
  try {
    await deleteDoc(doc(db, 'campPhotos', safeId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

// ==========================================
// OFF-LOADED SITE IMAGES (/clubImages)
// ==========================================

export const FIRESTORE_IMAGE_PREFIX = 'firestore-image://';

let cachedClubImages: Record<string, string> = {};

function sanitizeImageId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `img_${Date.now()}`;
}

export function resolveClubImageUrl(
  url: string | undefined,
  imageMap: Record<string, string>
): string {
  if (!url) return '';
  if (!url.startsWith(FIRESTORE_IMAGE_PREFIX)) return url;
  const imageId = url.slice(FIRESTORE_IMAGE_PREFIX.length);
  return imageMap[imageId] || url;
}

export function subscribeToClubImages(
  onData: (images: Record<string, string>) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, 'clubImages');
  return onSnapshot(
    colRef,
    (snap) => {
      const map: Record<string, string> = {};
      snap.forEach((d) => {
        const data = d.data() as { id?: string; url?: string };
        if (data?.url) {
          map[d.id] = data.url;
        }
      });
      cachedClubImages = { ...cachedClubImages, ...map };
      onData(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'clubImages');
      if (onError) onError(error);
    }
  );
}

export async function saveClubImageToFirestore(
  imageId: string,
  url: string,
  label?: string
): Promise<SaveResult> {
  const safeId = sanitizeImageId(imageId);
  const path = `clubImages/${safeId}`;
  try {
    if (!url) {
      return { success: false, error: 'Mangler bildedata.' };
    }
    if (url.length > 900_000) {
      return {
        success: false,
        error: 'Bildet er for stort selv etter komprimering (maks ~900 KB). Prøv et mindre bilde.',
      };
    }

    const docPayload = {
      id: safeId,
      url,
      label: (label || '').trim().slice(0, 200),
      updatedAt: new Date().toISOString(),
    };

    await setDoc(doc(db, 'clubImages', safeId), docPayload);
    cachedClubImages[safeId] = url;
    return { success: true };
  } catch (error) {
    const info = handleFirestoreError(error, OperationType.WRITE, path);
    return { success: false, error: info.error };
  }
}

async function offloadDataUrl(
  preferredId: string,
  url: string | undefined,
  label: string
): Promise<{ success: boolean; value: string; error?: string }> {
  if (!url) return { success: true, value: '' };
  if (!url.startsWith('data:')) return { success: true, value: url };

  const safeId = sanitizeImageId(preferredId);
  if (cachedClubImages[safeId] === url) {
    return { success: true, value: `${FIRESTORE_IMAGE_PREFIX}${safeId}` };
  }

  const res = await saveClubImageToFirestore(safeId, url, label);
  if (!res.success) {
    return { success: false, value: url, error: res.error };
  }
  return { success: true, value: `${FIRESTORE_IMAGE_PREFIX}${safeId}` };
}

// Save complete or partial club data to Firestore (requires verified admin)
export async function saveClubDataWithResult(data: Partial<FullClubData>): Promise<SaveResult> {
  try {
    let payloadData: Partial<FullClubData> = { ...data };

    // 1. Offload uploaded data-URL images inside siteContent into /clubImages
    if (payloadData.siteContent) {
      const sc = payloadData.siteContent;
      const nextSc: SiteContent = {
        ...sc,
        hero: { ...sc.hero },
        aboutJuJitsu: { ...sc.aboutJuJitsu },
        sokeYamaue: { ...sc.sokeYamaue },
      };

      const heroBg = await offloadDataUrl('site_hero_bg', sc.hero?.bgImage, 'Forside Hero Bakgrunn');
      if (!heroBg.success) return { success: false, error: heroBg.error };
      nextSc.hero.bgImage = heroBg.value;

      const kittelCard = await offloadDataUrl('site_hero_kittel', sc.hero?.kittelCardImage, 'Forside Klubbleder');
      if (!kittelCard.success) return { success: false, error: kittelCard.error };
      nextSc.hero.kittelCardImage = kittelCard.value;

      const aboutImg = await offloadDataUrl('site_about_jujutsu', sc.aboutJuJitsu?.image, 'Hva er Ju Jutsu');
      if (!aboutImg.success) return { success: false, error: aboutImg.error };
      nextSc.aboutJuJitsu.image = aboutImg.value;

      const sokeImg = await offloadDataUrl('site_soke_yamaue', sc.sokeYamaue?.image, 'Soke Yamaue');
      if (!sokeImg.success) return { success: false, error: sokeImg.error };
      nextSc.sokeYamaue.image = sokeImg.value;

      payloadData = { ...payloadData, siteContent: nextSc };
    }

    // 2. Offload uploaded instructor portraits into /clubImages
    if (Array.isArray(payloadData.instructors)) {
      const nextInstructors: Instructor[] = [];
      for (const inst of payloadData.instructors) {
        const res = await offloadDataUrl(`inst_${inst.id}`, inst.image, `Instruktør: ${inst.name}`);
        if (!res.success) return { success: false, error: res.error };
        nextInstructors.push({ ...inst, image: res.value });
      }
      payloadData = { ...payloadData, instructors: nextInstructors };
    }

    // 3. Offload uploaded mediaLibrary items into /clubImages
    if (Array.isArray(payloadData.mediaLibrary)) {
      const nextMedia: MediaItem[] = [];
      for (const item of payloadData.mediaLibrary) {
        const res = await offloadDataUrl(`media_${item.id}`, item.url, `Galleri: ${item.title}`);
        if (!res.success) return { success: false, error: res.error };
        nextMedia.push({ ...item, url: res.value });
      }
      payloadData = { ...payloadData, mediaLibrary: nextMedia };
    }

    // 4. Offload any uploaded base64 data-URL camp photos into /campPhotos so /clubData/main never exceeds 1 MB
    if (payloadData.summerCamp && Array.isArray(payloadData.summerCamp.gallery)) {
      const dataPhotos = payloadData.summerCamp.gallery.filter((p) => p.url?.startsWith('data:'));
      for (const p of dataPhotos) {
        const res = await saveCampPhotoToFirestore(p);
        if (!res.success) {
          return res;
        }
      }
      payloadData = {
        ...payloadData,
        summerCamp: {
          ...payloadData.summerCamp,
          gallery: payloadData.summerCamp.gallery.filter((p) => !p.url?.startsWith('data:')),
        },
      };
    }

    const docPayload = {
      ...payloadData,
      updatedAt: new Date().toISOString(),
      updatedBy: (auth.currentUser?.email || 'admin').slice(0, 150),
    };

    // Guard against Firestore's 1 MiB (1,048,576 bytes) document limit
    const estimatedBytes = new Blob([JSON.stringify(docPayload)]).size;
    if (estimatedBytes > 980_000) {
      return {
        success: false,
        error: `Dataene er for store for ett Firestore-dokument (${Math.round(
          estimatedBytes / 1024
        )} KB av maks ~980 KB).`,
      };
    }

    const docRef = doc(db, 'clubData', 'main');
    await setDoc(docRef, docPayload, { merge: true });
    return { success: true };
  } catch (error) {
    const info = handleFirestoreError(error, OperationType.WRITE, CLUB_DATA_DOC_PATH);
    return { success: false, error: info.error };
  }
}

export async function saveClubDataToFirestore(data: Partial<FullClubData>): Promise<boolean> {
  const res = await saveClubDataWithResult(data);
  return res.success;
}

// Fetch current cloud data directly from Firestore on demand
export async function fetchCurrentCloudData(): Promise<{
  exists: boolean;
  data?: FullClubData;
  error?: string;
  fetchedAt: string;
}> {
  try {
    const snap = await getDocFromServer(doc(db, 'clubData', 'main'));
    if (snap.exists()) {
      return {
        exists: true,
        data: snap.data() as FullClubData,
        fetchedAt: new Date().toLocaleTimeString('nb-NO'),
      };
    }
    return {
      exists: false,
      fetchedAt: new Date().toLocaleTimeString('nb-NO'),
    };
  } catch (err: any) {
    return {
      exists: false,
      error: err?.message || String(err),
      fetchedAt: new Date().toLocaleTimeString('nb-NO'),
    };
  }
}

// Save trial booking inquiry from visitor
export async function submitTrialBookingToFirestore(booking: {
  name: string;
  email?: string;
  phone: string;
  ageGroup: string;
  experience?: string;
  preferredDay?: string;
  message?: string;
}): Promise<boolean> {
  const path = 'trialBookings';
  const cleanBooking = {
    name: booking.name.trim().slice(0, 120),
    email: (booking.email || '').trim().slice(0, 120),
    phone: booking.phone.trim().slice(0, 50),
    ageGroup: booking.ageGroup.trim().slice(0, 80),
    experience: (booking.experience || '').trim().slice(0, 200),
    preferredDay: (booking.preferredDay || '').trim().slice(0, 120),
    message: (booking.message || '').trim().slice(0, 1000),
    createdAt: new Date().toISOString(),
    status: 'pending' as const,
  };
  try {
    const colRef = collection(db, path);
    await addDoc(colRef, cleanBooking);

    try {
      const saved = localStorage.getItem('risor_jujutsu_trial_bookings');
      const list = saved ? JSON.parse(saved) : [];
      localStorage.setItem(
        'risor_jujutsu_trial_bookings',
        JSON.stringify([{ id: 'tb-' + Date.now(), ...cleanBooking }, ...list])
      );
    } catch {
      // ignore local storage error
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return false;
  }
}

// ==========================================
// MEMBERS & TRIAL BOOKINGS (ADMIN ONLY)
// ==========================================

export function subscribeToMembers(
  onData: (members: Member[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, 'members');
  return onSnapshot(
    colRef,
    (snap) => {
      const members: Member[] = [];
      snap.forEach((d) => {
        members.push({ id: d.id, ...d.data() } as Member);
      });
      onData(members);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'members');
      if (onError) onError(error);
    }
  );
}

export async function saveMemberToFirestore(member: Member): Promise<boolean> {
  const path = `members/${member.id}`;
  try {
    const docRef = doc(db, 'members', member.id);
    const cleaned = stripUndefined({
      ...member,
      name: (member.name || '').slice(0, 120),
      birthDate: (member.birthDate || '').slice(0, 40),
      phone: (member.phone || '').slice(0, 50),
      email: (member.email || '').slice(0, 120),
      rank: (member.rank || '').slice(0, 80),
      semester: (member.semester || '').slice(0, 80),
      paidDate: member.paidDate ? member.paidDate.slice(0, 40) : '',
      notes: member.notes ? member.notes.slice(0, 1000) : '',
      updatedAt: new Date().toISOString(),
    });
    await setDoc(docRef, cleaned, { merge: true });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
}

export async function deleteMemberFromFirestore(memberId: string): Promise<boolean> {
  const path = `members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'members', memberId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}

export function subscribeToTrialBookings(
  onData: (bookings: TrialBooking[]) => void,
  onError?: (err: any) => void
) {
  const colRef = collection(db, 'trialBookings');
  return onSnapshot(
    colRef,
    (snap) => {
      const bookings: TrialBooking[] = [];
      snap.forEach((d) => {
        bookings.push({ id: d.id, ...d.data() } as TrialBooking);
      });
      bookings.sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      onData(bookings);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'trialBookings');
      if (onError) onError(error);
    }
  );
}

export async function updateTrialBookingInFirestore(
  bookingId: string,
  updates: Partial<TrialBooking>
): Promise<boolean> {
  const path = `trialBookings/${bookingId}`;
  try {
    const docRef = doc(db, 'trialBookings', bookingId);
    await updateDoc(
      docRef,
      stripUndefined({
        ...updates,
        updatedAt: new Date().toISOString(),
      })
    );
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    return false;
  }
}

export async function deleteTrialBookingFromFirestore(bookingId: string): Promise<boolean> {
  const path = `trialBookings/${bookingId}`;
  try {
    await deleteDoc(doc(db, 'trialBookings', bookingId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    return false;
  }
}
