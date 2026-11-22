import { useState, useEffect, useMemo, useCallback } from 'react';
import { Member } from '../types';
import { initialMembers, DEFAULT_SEMESTERS } from '../data/initialData';
import {
  subscribeToMembers,
  saveMemberToFirestore,
  deleteMemberFromFirestore,
} from '../lib/firebase';

export function useMembers(enabled: boolean = false) {
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Only attach listener and load closed member registry when authenticated as admin
  useEffect(() => {
    if (!enabled) {
      setMembers([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    let hasSeededMembers = false;
    const unsubscribe = subscribeToMembers(
      (cloudMembers) => {
        setIsLoading(false);
        if (cloudMembers && cloudMembers.length > 0) {
          setMembers(cloudMembers);
        } else if (!hasSeededMembers && (!cloudMembers || cloudMembers.length === 0)) {
          hasSeededMembers = true;
          setMembers(initialMembers);
          initialMembers.forEach((m) => {
            saveMemberToFirestore(m).catch(() => {});
          });
        }
      },
      () => {
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  // Actions
  const addMember = useCallback(
    async (newMember: Member) => {
      if (!enabled) return;
      setMembers((prev) => [newMember, ...prev.filter((m) => m.id !== newMember.id)]);
      await saveMemberToFirestore(newMember);
    },
    [enabled]
  );

  const updateMember = useCallback(
    async (updatedMember: Member) => {
      if (!enabled) return;
      setMembers((prev) => prev.map((m) => (m.id === updatedMember.id ? updatedMember : m)));
      await saveMemberToFirestore(updatedMember);
    },
    [enabled]
  );

  const deleteMember = useCallback(
    async (id: string) => {
      if (!enabled) return;
      setMembers((prev) => prev.filter((m) => m.id !== id));
      await deleteMemberFromFirestore(id);
    },
    [enabled]
  );

  const toggleFee = useCallback(
    async (member: Member) => {
      if (!enabled) return;
      const updatedMember: Member = {
        ...member,
        hasPaidFee: !member.hasPaidFee,
        paidDate: !member.hasPaidFee ? new Date().toISOString().slice(0, 10) : '',
        updatedAt: new Date().toISOString(),
      };
      setMembers((prev) => prev.map((m) => (m.id === updatedMember.id ? updatedMember : m)));
      await saveMemberToFirestore(updatedMember);
    },
    [enabled]
  );

  const resetMembers = useCallback(() => {
    if (!enabled) return;
    setMembers(initialMembers);
    localStorage.removeItem('risor_jujutsu_members');
    initialMembers.forEach((m) => {
      saveMemberToFirestore(m).catch(() => {});
    });
  }, [enabled]);

  // Dynamic semesters
  const availableSemesters = useMemo(() => {
    const set = new Set<string>(DEFAULT_SEMESTERS);
    members.forEach((m) => {
      if (m.semester) set.add(m.semester);
    });
    return Array.from(set);
  }, [members]);

  return {
    members,
    setMembers,
    isLoading,
    addMember,
    updateMember,
    deleteMember,
    toggleFee,
    resetMembers,
    availableSemesters,
  };
}
