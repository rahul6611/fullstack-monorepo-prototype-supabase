import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData } from '../services/userService';
import {
  instructorVisibleTabsConfig,
  studentVisibleTabsConfig,
  superAdminVisibleTabsConfig,
  type TabConfig,
} from '../utils/tabsConfig';


const accountTypeCache = new Map<string, 'Student' | 'Instructor' | 'SuperAdmin' | null>();
let globalNavigationConfig: TabConfig[] = instructorVisibleTabsConfig;
let globalCurrentUserId: string | null = null;
const configListeners = new Set<() => void>();

const notifyListeners = () => {
  configListeners.forEach(listener => listener());
};

export const useNavigationConfig = (): TabConfig[] => {
  const { currentUser } = useAuth();
  const getInitialConfig = (): TabConfig[] => {
    if (currentUser) {
      if (globalCurrentUserId === currentUser.uid) {
        return globalNavigationConfig;
      }
      const cachedAccountType = accountTypeCache.get(currentUser.uid);
      if (cachedAccountType === 'Student') {
        return studentVisibleTabsConfig;
      } else if (cachedAccountType === 'Instructor') {
        return instructorVisibleTabsConfig;
      } else if (cachedAccountType === 'SuperAdmin') {
        return superAdminVisibleTabsConfig;
      }
    }
    if (globalNavigationConfig && globalCurrentUserId) {
      return globalNavigationConfig;
    }
    return instructorVisibleTabsConfig;
  };
  
  const [navigationConfig, setNavigationConfig] = useState<TabConfig[]>(getInitialConfig);
  const isLoadingRef = useRef(false);

  useEffect(() => {
    const listener = () => {
      if (currentUser && globalCurrentUserId === currentUser.uid) {
        setNavigationConfig(globalNavigationConfig);
      }
    };
    configListeners.add(listener);

    return () => {
      configListeners.delete(listener);
    };
  }, [currentUser?.uid]);

  useEffect(() => {
    const loadNavigationConfig = async () => {
      if (!currentUser) {
        globalNavigationConfig = instructorVisibleTabsConfig;
        globalCurrentUserId = null;
        setNavigationConfig(instructorVisibleTabsConfig);
        notifyListeners();
        return;
      }

      const cachedAccountType = accountTypeCache.get(currentUser.uid);
      if (cachedAccountType !== undefined) {
        let config: TabConfig[];
        if (cachedAccountType === 'Student') {
          config = studentVisibleTabsConfig;
        } else if (cachedAccountType === 'SuperAdmin') {
          config = superAdminVisibleTabsConfig;
        } else {
          config = instructorVisibleTabsConfig;
        }
        globalNavigationConfig = config;
        globalCurrentUserId = currentUser.uid;
        setNavigationConfig(prev => {
          if (prev === config) return prev;
          return config;
        });
        notifyListeners();
        return;
      }
      
      if (globalCurrentUserId === currentUser.uid) {
        setNavigationConfig(prev => {
          if (prev === globalNavigationConfig) return prev;
          return globalNavigationConfig;
        });
        return;
      }

      if (isLoadingRef.current) {
        return;
      }

      isLoadingRef.current = true;

      try {
        const userData = await fetchUserData(currentUser.uid);
        const accountType = (userData as any)?.accountType || (userData as any)?.account_type || 'Instructor';
        accountTypeCache.set(currentUser.uid, accountType as 'Student' | 'Instructor' | 'SuperAdmin');
        let config: TabConfig[];
        if (accountType === 'Student') {
          config = studentVisibleTabsConfig;
        } else if (accountType === 'SuperAdmin') {
          config = superAdminVisibleTabsConfig;
        } else {
          config = instructorVisibleTabsConfig;
        }
        globalNavigationConfig = config;
        globalCurrentUserId = currentUser.uid;
        setNavigationConfig(config);
        notifyListeners();
      } catch (error) {
        console.error('Error fetching user data for navigation:', error);
        accountTypeCache.set(currentUser.uid, 'Instructor');
        globalNavigationConfig = instructorVisibleTabsConfig;
        globalCurrentUserId = currentUser.uid;
        setNavigationConfig(instructorVisibleTabsConfig);
        notifyListeners();
      } finally {
        isLoadingRef.current = false;
      }
    };

    loadNavigationConfig();
  }, [currentUser?.uid]);

  return navigationConfig;
};

