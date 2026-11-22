import { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import {
  subscribeToAuthChanges,
  checkAndClaimAdminAccess,
  reloadCurrentUser,
  logoutFirebase,
} from '../lib/firebase';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminRole, setAdminRole] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState<boolean>(false);
  const [notInvited, setNotInvited] = useState<boolean>(false);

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

  const refreshVerification = useCallback(async (): Promise<boolean> => {
    setAuthLoading(true);
    const updatedUser = await reloadCurrentUser();
    return evaluateUser(updatedUser);
  }, [evaluateUser]);

  const logout = useCallback(async () => {
    await logoutFirebase();
  }, []);

  return {
    user,
    authLoading,
    isAdmin,
    adminRole,
    needsEmailVerification,
    notInvited,
    refreshVerification,
    logout,
  };
}
