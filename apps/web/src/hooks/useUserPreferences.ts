import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData, updateUserPreferences as updatePreferencesService } from '../services/userService';
import type { UserPreferences, User, StudentUser, AccountType } from '../types/user';
import {
  type NotationSystem,
  DEFAULT_NOTATION_SYSTEM,
  getNotationSystemConfig,
  getLineTypesForSystem,
  getTaalOptionsForSystem,
  getPhraseIdForLineType,
} from '../utils/notationSystemConfig';

const WESTERN_INSTRUMENT_IDS = [
  'western_violin',
  'classical_piano',
  'blues_jazz_piano',
  'cello',
  'guitar',
];

interface UseUserPreferencesReturn {
  loading: boolean;
  preferences: UserPreferences | null;
  notationSystem: NotationSystem;
  lineTypes: string[];
  taalOptions: Array<{ name: string; beats: number; displayName: string }>;
  musicSubStyleTypes: string[];
  isWestern: boolean;
  userProfile: User | null;
  accountType: AccountType | null;
  getPhraseId: (lineType: string) => string;
  getDefaultBeatsPerCycle: () => number;
  updateNotationSystem: (system: NotationSystem) => Promise<void>;
  refreshPreferences: () => Promise<void>;
}


export function useUserPreferences(): UseUserPreferencesReturn {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [musicSubStyleTypes, setMusicSubStyleTypes] = useState<string[]>([]);
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  const notationSystem: NotationSystem = useMemo(() => {
    if (preferences?.notationSystem) return preferences.notationSystem;

    const isCarnatic = musicSubStyleTypes?.some(style => {
      const s = style.toLowerCase();
      return s.includes('carnatic') ||
        s === 'saxophone' ||
        s === 'mridangam' ||
        s === 'sarasvati veena' ||
        s === 'saraswati veena';
    });

    return isCarnatic ? 'carnatic' : DEFAULT_NOTATION_SYSTEM;
  }, [preferences?.notationSystem, musicSubStyleTypes]);

  const lineTypes = useMemo(() => getLineTypesForSystem(notationSystem), [notationSystem]);
  const taalOptions = useMemo(() => getTaalOptionsForSystem(notationSystem), [notationSystem]);

  const isWestern = useMemo(() => {
    return musicSubStyleTypes.length > 0 && musicSubStyleTypes.every(style =>
      WESTERN_INSTRUMENT_IDS.includes(style.toLowerCase())
    );
  }, [musicSubStyleTypes]);

  const loadPreferences = useCallback(async () => {
    if (!currentUser) {
      setPreferences(null);
      setLoading(false);
      return;
    }

    try {
      const userData = await fetchUserData(currentUser.uid) as any as User;
      setPreferences(userData?.preferences || null);
      setMusicSubStyleTypes(userData?.musicSubStyleTypes || []);
    
      if (userData?.accountType === 'Student' && userData.instructorIds?.length) {
        try {
          const emailPromises = userData.instructorIds.map(async (uid: string) => {
            const instructorData = await fetchUserData(uid);
            return (instructorData as any)?.emailAddress?.trim().toLowerCase() || (instructorData as any)?.email_address?.trim().toLowerCase();
          });
          const instructorEmails = await Promise.all(emailPromises);
          (userData as StudentUser).instructorEmails = instructorEmails.filter((e): e is string => !!e);
        } catch (err) {
          console.error('Error fetching instructor emails:', err);
        }
      }
      
      setUserProfile(userData);
      setAccountType(userData?.accountType || null);
    } catch (error) {
      console.error('Error loading user preferences:', error);
      setPreferences(null);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const updateNotationSystem = useCallback(async (system: NotationSystem) => {
    if (!currentUser) return;

    try {
      await updatePreferencesService(currentUser.uid, { notationSystem: system });
      setPreferences(prev => ({
        ...prev,
        notationSystem: system,
      }));
    } catch (error) {
      console.error('Error updating notation system preference:', error);
      throw error;
    }
  }, [currentUser]);

  const getPhraseId = useCallback((lineType: string): string => {
    return getPhraseIdForLineType(notationSystem, lineType);
  }, [notationSystem]);

  const getDefaultBeatsPerCycle = useCallback((): number => {
    if (taalOptions.length > 0) {
      return taalOptions[0].beats;
    }
    return 16;
  }, [taalOptions]);

  return {
    loading,
    preferences,
    notationSystem,
    lineTypes,
    taalOptions,
    musicSubStyleTypes,
    isWestern,
    userProfile,
    accountType,
    getPhraseId,
    getDefaultBeatsPerCycle,
    updateNotationSystem,
    refreshPreferences: loadPreferences,
  };
}

export default useUserPreferences;
