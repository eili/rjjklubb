import { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import {
  subscribeToAuthChanges,
  checkAndClaimAdminAccess,
  reloadCurrentUser,
  logoutFirebase,
} from '../lib/firebase';

const MAX_SESSION_AGE_MS = 25 * 60 * 60 * 1000; // Fallback upper bound (handles DST)

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function isUserSessionFromToday(firebaseUser: User): Promise<boolean> {
  let signInTimeStr: string | undefined;
  try {
    const tokenResult = await firebaseUser.getIdTokenResult();
    signInTimeStr = tokenResult.authTime;
  } catch {
    // Fall back to user metadata when offline or token result unavailable
  }

  if (!signInTimeStr) {
    signInTimeStr = firebaseUser.metadata?.lastSignInTime;
  }
  if (!signInTimeStr) return false;

  const signInDate = new Date(signInTimeStr);
  if (Number.isNaN(signInDate.getTime())) return false;

  const sameCalendarDay = getLocalDateKey(signInDate) === getLocalDateKey(new Date());
  const withinMaxAge = Date.now() - signInDate.getTime() < MAX_SESSION_AGE_MS;
  return sameCalendarDay && withinMaxAge;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminRole, setAdminRole] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState<boolean>(false);
  const [notInvited, setNotInvited] = useState<boolean>(false);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const evaluateUser = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUser(null);
      setIsAdmin(false);
      setAdminRole(null);
      setNeedsEmailVerification(false);
      setNotInvited(false);
      setAuthLoading(false);
      return false;
    }

    const validToday = await isUserSessionFromToday(firebaseUser);
    if (!validToday) {
      setSessionExpired(true);
      setUser(null);
      setIsAdmin(false);
      setAdminRole(null);
      setNeedsEmailVerification(false);
      setNotInvited(false);
      setAuthLoading(false);
      await logoutFirebase();
      return false;
    }

    setSessionExpired(false);
    setUser(firebaseUser);
    const result = await checkAndClaimAdminAccess(firebaseUser);
    setIsAdmin(result.isAdmin);
    setAdminRole(result.role);
    setNeedsEmailVerification(result.needsEmailVerification);
    setNotInvited(result.notInvited);
    setAuthLoading(false);
    return result.isAdmin;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((firebaseUser) => {
      setAuthLoading(true);
      evaluateUser(firebaseUser);
    });
    return () => unsubscribe();
  }, [evaluateUser]);

  // Automatically expire active session at midnight or when tab regains focus on a new day
  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    const checkDayRollover = async () => {
      if (cancelled) return;
      const stillValid = await isUserSessionFromToday(user);
      if (!stillValid && !cancelled) {
        setSessionExpired(true);
        await logoutFirebase();
      }
    };

    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      2,
      0
    );
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const midnightTimer = window.setTimeout(checkDayRollover, msUntilMidnight);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkDayRollover();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      window.clearTimeout(midnightTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [user]);

  const refreshVerification = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    const updatedUser = await reloadCurrentUser();
    return evaluateUser(updatedUser);
  }, [evaluateUser]);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  const logout = useCallback(async () => {
    setSessionExpired(false);
    await logoutFirebase();
  }, []);

  return {
    user,
    authLoading,
    isAdmin,
    adminRole,
    needsEmailVerification,
    notInvited,
    sessionExpired,
    clearSessionExpired,
    refreshVerification,
    logout,
  };
}
