import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MdPerson, MdSearch, MdMusicNote, MdLocalFireDepartment, MdAir, MdKeyboardArrowDown, MdAdd, MdImage, MdVideocam, MdAudiotrack, MdPlayArrow, MdCloudUpload, MdMoreVert, MdCheck, MdChevronLeft, MdChevronRight, MdPictureAsPdf, MdDelete, MdEdit, MdDragIndicator } from 'react-icons/md';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { musicStylesConfig, type MusicStyle, type MusicSubStyle, type MusicType } from '../utils/musicStylesConfig';
import { categoriesConfig } from '../utils/categoriesConfig';
import { ROUTES } from '../utils/routes';
import { useAuth } from '../contexts/AuthContext';
import { libraryData, type ExerciseCollection } from '../utils/libraryData';
import { khyalNotationExerciseCollection, individualKhyalNotationExercises } from '../utils/khyalNotationExercises';
import type { User } from '../types/user';
import { fetchUserData, unhideSystemDefaultItemForUser } from '../services/userService';
import { getAllRaags, subscribeToMusicItems, type RaagData } from '../services/raagService';
import { getAllExercises, type ExerciseData } from '../services/exerciseService';
import {
  getAllExerciseCollections,
  subscribeToExerciseCollections,
  createExerciseCollection,
  type ExerciseCollectionData,
  type CollectionDifficultyLevel,
} from '../services/exerciseCollectionService';
import { getSharedItemIdsForStudent, getSharedItemIdsForInstructor } from '../services/shareService';
import {
  getClassAssignmentsByStudent,
  getSubmissionsByClassAssignment,
} from '../services/assignmentService';
import type { ClassAssignment, AssignmentSubmission } from '../types/assignment';
import RecordingModal from './RecordingModal';
import { PRACTICE_PLAN_PART_COLORS } from './WeeklyPracticePlanModal';
import { createAssignmentSubmission } from '../services/assignmentService';
import { reorderExerciseCollections } from '../services/moduleService';
import SkeletonLoader from './SkeletonLoader';
import './Library.css';
import './StudentAssignments.css';
import ExerciseCreationModal from './ExerciseCreationModal';
import CollectionSettingsModal from './CollectionSettingsModal';
import AdditionalInfoModal from './AdditionalInfoModal';
import WesternItemModal from './WesternItemModal';
import { getWesternItems, createWesternItem, deleteWesternItem, type WesternItem } from '../services/westernService';
import { getAllArticles } from '../services/articleService';
import type { ArticleData } from '../types/article';
import { getArticleCardMedia } from '../utils/articleMedia';
import SocialVideoLinkPreview from './SocialVideoLinkPreview';

const LIBRARY_CATEGORY_KEYS: Record<string, string> = {
  raag: 'library.raag',
  songs: 'library.songs',
  taal: 'library.taal',
  exercises: 'library.exercises',
  laya: 'library.laya',
  tihai: 'library.tihai',
  assignments: 'library.myAssignments',
  'knowledge-base': 'library.knowledgeBase',
  articles: 'library.articles',
  'western-compositions': 'library.westernCompositions',
  'western-exercises': 'library.westernExercises',
};

const WESTERN_INSTRUMENT_IDS = [
  'western_violin',
  'classical_piano',
  'blues_jazz_piano',
  'cello',
  'guitar',
];

const Library = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('library');
  const [activeCategory, setActiveCategory] = useState(categoriesConfig[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [showStyleDropdown, setShowStyleDropdown] = useState(false);
  const [showSubStyleDropdown, setShowSubStyleDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showOptionsDropdown, setShowOptionsDropdown] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<MusicStyle | null>(
    musicStylesConfig.stylesOfMusic.find(s => s.styleId === 'hindustani') || null
  );
  const [selectedSubStyle, setSelectedSubStyle] = useState<MusicSubStyle | null>(null);
  const [selectedType, setSelectedType] = useState<MusicType | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { category: categoryParam } = useParams<{ category?: string }>();
  const { logout, currentUser } = useAuth();
  const [userData, setUserData] = useState<User | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [firebaseRaags, setFirebaseRaags] = useState<RaagData[]>([]);
  const [loadingRaags, setLoadingRaags] = useState(true);
  const [firebaseTaals, setFirebaseTaals] = useState<RaagData[]>([]);
  const [loadingTaals, setLoadingTaals] = useState(true);
  const [firebaseExercises, setFirebaseExercises] = useState<ExerciseData[]>([]);
  const [loadingExercises, setLoadingExercises] = useState(true);
  const [firebaseExerciseCollections, setFirebaseExerciseCollections] = useState<ExerciseCollectionData[]>([]);
  const [loadingExerciseCollections, setLoadingExerciseCollections] = useState(true);
  const [sharedExerciseCollectionIds, setSharedExerciseCollectionIds] = useState<string[]>([]);
  const [sharedRaagIds, setSharedRaagIds] = useState<string[]>([]);
  const [sharedTaalIds, setSharedTaalIds] = useState<string[]>([]);
  const [sharedRaagIdsFromStudents, setSharedRaagIdsFromStudents] = useState<string[]>([]);
  const [sharedTaalIdsFromStudents, setSharedTaalIdsFromStudents] = useState<string[]>([]);
  const [loadingSharedItems, setLoadingSharedItems] = useState(false);
  const [studentAssignments, setStudentAssignments] = useState<ClassAssignment[]>([]);
  const [studentSubmissions, setStudentSubmissions] = useState<Record<string, AssignmentSubmission[]>>({});
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [recordingAssignmentId, setRecordingAssignmentId] = useState<string | null>(null);
  const [recordingClassAssignmentId, setRecordingClassAssignmentId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const triggerRefresh = useCallback(() => setRefreshTrigger(prev => prev + 1), []);

  useEffect(() => {
    const unsub1 = subscribeToMusicItems(triggerRefresh);
    const unsub2 = subscribeToExerciseCollections(triggerRefresh);
    return () => {
      unsub1();
      unsub2();
    };
  }, [triggerRefresh]);

  const [showRecordingModal, setShowRecordingModal] = useState(false);
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [showCollectionSettingsModal, setShowCollectionSettingsModal] = useState(false);
  const [assignmentsPage, setAssignmentsPage] = useState(0);
  const [showAdditionalInfoModal, setShowAdditionalInfoModal] = useState(false);
  const [exerciseCreationData, setExerciseCreationData] = useState<any>(null);
  const [collectionSettingsData, setCollectionSettingsData] = useState<any>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const [showRightArrow, setShowRightArrow] = useState(false);
  const navigationConfig = useNavigationConfig();

  /* ── exercise collection reorder ── */
  const [draggedCollectionIndex, setDraggedCollectionIndex] = useState<number | null>(null);
  const [orderedCollections, setOrderedCollections] = useState<ExerciseCollectionData[]>([]);

  const [firebaseLayas, setFirebaseLayas] = useState<RaagData[]>([]);
  const [loadingLayas, setLoadingLayas] = useState(true);
  const [firebaseTihais, setFirebaseTihais] = useState<RaagData[]>([]);
  const [loadingTihais, setLoadingTihais] = useState(true);


  const [westernCompositions, setWesternCompositions] = useState<WesternItem[]>([]);
  const [westernExercises, setWesternExercises] = useState<WesternItem[]>([]);
  const [loadingWesternItems, setLoadingWesternItems] = useState(false);
  const [showWesternItemModal, setShowWesternItemModal] = useState(false);
  const [westernModalType, setWesternModalType] = useState<'composition' | 'exercise'>('composition');
  const [articles, setArticles] = useState<ArticleData[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(true);

  const isWestern = useMemo(() => {
    const styles = (userData?.musicSubStyleTypes || []).map(s => s.toLowerCase());
    return styles.length > 0 && styles.every(s => WESTERN_INSTRUMENT_IDS.includes(s));
  }, [userData?.musicSubStyleTypes]);

  const isAuthorizedForLayaTihai = useMemo(() => {
    const allowedEmailsString = import.meta.env.VITE_LAYA_TIHAI_INSTRUCTOR_EMAILS || '';
    const allowedEmails = allowedEmailsString.split(',').map(e => e.trim().toLowerCase()).filter(e => e !== '');
    
    const allowedUIDsString = import.meta.env.VITE_LAYA_TIHAI_INSTRUCTOR_UIDS || '';
    const allowedUIDs = allowedUIDsString.split(',').map(id => id.trim()).filter(id => id !== '');

    if (!userData) return false;
    
    const currentUserEmail = userData.emailAddress?.toLowerCase();
    const isInstructorMatch = (currentUserEmail && allowedEmails.includes(currentUserEmail)) || (currentUser?.uid && allowedUIDs.includes(currentUser.uid));
    
    const isStudentOfAuthorized = userData.accountType === 'Student' && 
      (userData as any).instructorEmails?.some((email: string) => allowedEmails.includes(email.toLowerCase()));
      
    return isInstructorMatch || isStudentOfAuthorized || userData.accountType === 'SuperAdmin';
  }, [userData]);

  const visibleCategories = useMemo(() => {
    return categoriesConfig.filter((category) => {
      if (category.hidden) return false;
      if (category.id === 'assignments' && userData?.accountType !== 'Student') return false;

      if (category.westernOnly) return isWestern;
      if (category.indianClassicalOnly && isWestern) return false;

      if ((category.id === 'laya' || category.id === 'tihai') && !isAuthorizedForLayaTihai) return false;

      if (userData?.accountType === 'Instructor' && !isWestern) {
        const styles = (userData?.musicSubStyleTypes || []).map(s => s.toLowerCase());
        const isPercussion = styles.some(s => ['tabla', 'pakhavaj', 'pakhawaj', 'mridangam'].includes(s));
        const isVocalOrMelody = styles.some(s => !['tabla', 'pakhavaj', 'pakhawaj', 'mridangam'].includes(s));

        if (category.id === 'raag' || category.id === 'songs' || category.id === 'laya' || category.id === 'tihai') {
          return isVocalOrMelody;
        }
        if (category.id === 'taal') {
          return isPercussion;
        }
      }

      return true;
    });
  }, [userData?.accountType, userData?.musicSubStyleTypes, isWestern, isAuthorizedForLayaTihai]);

  useEffect(() => {
    const currentTab = navigationConfig.find(tab => tab.route === location.pathname);
    if (currentTab) {
      setActiveTab(currentTab.id);
    }

    const canUseCategory = (id?: string) => !!id && visibleCategories.some((c) => c.id === id);

    if (canUseCategory(categoryParam)) {
      setActiveCategory(categoryParam!);
      setOrderedCollections([]);
    } else if (!categoryParam && location.pathname === ROUTES.LIBRARY) {
      const fallback = visibleCategories[0]?.id || categoriesConfig[0].id;
      setActiveCategory(fallback);
      setOrderedCollections([]);
      navigate(`${ROUTES.LIBRARY}/${fallback}`, { replace: true });
    } else if (categoryParam && !canUseCategory(categoryParam)) {
      const fallback = visibleCategories[0]?.id || categoriesConfig[0].id;
      setActiveCategory(fallback);
      setOrderedCollections([]);
      navigate(`${ROUTES.LIBRARY}/${fallback}`, { replace: true });
    }
  }, [categoryParam, location.pathname, location.state, navigationConfig, navigate, visibleCategories]);

  useEffect(() => {
    const loadUserData = async () => {
      if (!currentUser) {
        setLoadingUser(false);
        return;
      }

      try {
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoadingUser(false);
      }
    };

    loadUserData();
  }, [currentUser]);

  useEffect(() => {
    const loadFirebaseRaags = async () => {
      try {
        setLoadingRaags(true);
        const [raags, songs] = await Promise.all([
          getAllRaags('raags'),
          getAllRaags('songs')
        ]);
        setFirebaseRaags([...raags, ...songs]);
      } catch (error) {
        console.error('Error fetching raags/songs from Firebase:', error);
      } finally {
        setLoadingRaags(false);
      }
    };

    loadFirebaseRaags();
  }, [refreshTrigger]);

  useEffect(() => {
    const loadFirebaseLayas = async () => {
      try {
        setLoadingLayas(true);
        const layas = await getAllRaags('laya');
        setFirebaseLayas(layas);
      } catch (error) {
        console.error('Error fetching layas from Firebase:', error);
      } finally {
        setLoadingLayas(false);
      }
    };

    if (isAuthorizedForLayaTihai) loadFirebaseLayas();
  }, [isAuthorizedForLayaTihai, refreshTrigger]);

  useEffect(() => {
    const loadFirebaseTihais = async () => {
      try {
        setLoadingTihais(true);
        const tihais = await getAllRaags('tihai');
        setFirebaseTihais(tihais);
      } catch (error) {
        console.error('Error fetching tihais from Firebase:', error);
      } finally {
        setLoadingTihais(false);
      }
    };

    if (isAuthorizedForLayaTihai) loadFirebaseTihais();
  }, [isAuthorizedForLayaTihai, refreshTrigger]);

  useEffect(() => {
    const loadFirebaseTaals = async () => {
      try {
        setLoadingTaals(true);
        const taals = await getAllRaags('taals');
        setFirebaseTaals(taals);
      } catch (error) {
        console.error('Error fetching taals from Firebase:', error);
      } finally {
        setLoadingTaals(false);
      }
    };

    loadFirebaseTaals();
  }, [refreshTrigger]);

  useEffect(() => {
    const loadFirebaseExercises = async () => {
      try {
        setLoadingExercises(true);
        const exercises = await getAllExercises();
        setFirebaseExercises(exercises);
      } catch (error) {
        console.error('Error fetching exercises from Firebase:', error);
      } finally {
        setLoadingExercises(false);
      }
    };

    loadFirebaseExercises();
  }, [refreshTrigger]);

  useEffect(() => {
    const loadFirebaseExerciseCollections = async () => {
      try {
        setLoadingExerciseCollections(true);
        const collections = await getAllExerciseCollections();
        setFirebaseExerciseCollections(collections);
      } catch (error) {
        console.error('Error fetching exercise collections from Firebase:', error);
      } finally {
        setLoadingExerciseCollections(false);
      }
    };

    loadFirebaseExerciseCollections();
  }, [refreshTrigger]);

  useEffect(() => {
    if (!isWestern || !currentUser) return;
    const loadWesternItems = async () => {
      setLoadingWesternItems(true);
      try {
        const [compositions, exercises] = await Promise.all([
          getWesternItems('composition', currentUser.uid),
          getWesternItems('exercise', currentUser.uid),
        ]);
        setWesternCompositions(compositions);
        setWesternExercises(exercises);
      } catch (error) {
        console.error('Error loading western items:', error);
      } finally {
        setLoadingWesternItems(false);
      }
    };
    loadWesternItems();
  }, [isWestern, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    const loadArticles = async () => {
      setLoadingArticles(true);
      try {
        const items = await getAllArticles(currentUser.uid);
        setArticles(items);
      } catch (error) {
        console.error('Error loading articles:', error);
      } finally {
        setLoadingArticles(false);
      }
    };
    loadArticles();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !userData || userData.accountType !== 'Student') return;

    const loadAssignments = async () => {
      if (activeCategory === 'assignments') {
        setLoadingAssignments(true);
        try {
          const assignments = await getClassAssignmentsByStudent(currentUser.uid);
          setStudentAssignments(assignments);

          const submissionsMap: Record<string, AssignmentSubmission[]> = {};
          for (const assignment of assignments) {
            const classSubmissions = await getSubmissionsByClassAssignment(assignment.id);
            submissionsMap[assignment.id] = classSubmissions;
          }
          setStudentSubmissions(submissionsMap);
        } catch (error) {
          console.error('Error loading assignments:', error);
        } finally {
          setLoadingAssignments(false);
        }
      }
    };

    loadAssignments();
  }, [currentUser, userData, activeCategory]);

  useEffect(() => {
    const handleScroll = () => {
      if (navRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = navRef.current;
        setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 5);
      }
    };

    const currentNav = navRef.current;
    if (currentNav) {
      currentNav.addEventListener('scroll', handleScroll);
      handleScroll();
      window.addEventListener('resize', handleScroll);
    }

    return () => {
      if (currentNav) {
        currentNav.removeEventListener('scroll', handleScroll);
      }
      window.removeEventListener('resize', handleScroll);
    };
  }, [visibleCategories]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.style-selector-container')) {
        setShowStyleDropdown(false);
        setShowSubStyleDropdown(false);
        setShowTypeDropdown(false);
      }
      if (!target.closest('.user-dropdown-wrapper')) {
        setShowUserDropdown(false);
      }
      if (!target.closest('.options-dropdown-wrapper')) {
        setShowOptionsDropdown(false);
      }
    };

    if (showStyleDropdown || showSubStyleDropdown || showTypeDropdown || showUserDropdown || showOptionsDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showStyleDropdown, showSubStyleDropdown, showTypeDropdown, showUserDropdown, showOptionsDropdown]);



  const handleCollectionClick = (collectionId: string) => {
    navigate(`${ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', collectionId)}`, {
      state: { from: `${ROUTES.LIBRARY}/${activeCategory}`, category: activeCategory }
    });
  };

  const handleRaagClick = (exerciseUuid: string) => {
    const detailRoute = activeCategory === 'songs'
      ? ROUTES.SONG_DETAIL.replace(':id', exerciseUuid)
      : activeCategory === 'taal'
        ? ROUTES.TAAL_DETAIL.replace(':id', exerciseUuid)
        : activeCategory === 'laya'
          ? ROUTES.LAYA_DETAIL.replace(':id', exerciseUuid)
          : activeCategory === 'tihai'
            ? ROUTES.TIHAI_DETAIL.replace(':id', exerciseUuid)
            : (activeCategory === 'western-compositions' || activeCategory === 'western-exercises')
              ? ROUTES.COMPOSITION_DETAIL.replace(':id', exerciseUuid)
              : ROUTES.RAAG_DETAIL.replace(':id', exerciseUuid);

    navigate(detailRoute, {
      state: {
        from: `${ROUTES.LIBRARY}/${activeCategory}`,
        category: activeCategory,
        collectionName: (activeCategory === 'western-compositions' || activeCategory === 'western-exercises') ? 'compositions' : activeCategory === 'taal' ? 'taals' : activeCategory === 'laya' ? 'laya' : activeCategory === 'tihai' ? 'tihai' : 'raags'
      }
    });
  };

  const handleAddClick = () => {
    if (activeCategory === 'raag') {
      navigate(ROUTES.ADD_RAAG);
    } else if (activeCategory === 'exercises') {
      setShowExerciseModal(true);
    } else if (activeCategory === 'songs') {
      navigate(ROUTES.ADD_SONG, { state: { category: 'songs' } });
    } else if (activeCategory === 'taal') {
      navigate(ROUTES.ADD_TAAL, { state: { category: 'taal' } });
    } else if (activeCategory === 'laya') {
      setShowExerciseModal(true);
    } else if (activeCategory === 'tihai') {
      setShowExerciseModal(true);
    } else if (activeCategory === 'western-compositions') {
      setWesternModalType('composition');
      setShowWesternItemModal(true);
    } else if (activeCategory === 'western-exercises') {
      setWesternModalType('exercise');
      setShowWesternItemModal(true);
    } else if (activeCategory === 'articles') {
      navigate(ROUTES.ADD_ARTICLE, {
        state: { from: `${ROUTES.LIBRARY}/articles` },
      });
    }
  };

  const handleExerciseModalNext = async (data: any) => {
    setExerciseCreationData(data);
    setShowExerciseModal(false);

    const combinedData = { ...data, additionalNotes: '' };
    try {
      const levels: CollectionDifficultyLevel[] = (combinedData.levels ?? []).map(
        (l: { id: string; name: string; patternType?: string; bpmVariants?: string[]; laya?: string[]; raag?: string; practiceAmountType?: string; practiceAmountValue?: string | string[] }) => ({
          id: l.id,
          name: l.name,
          patternType: (l.patternType === 'metronome' || l.patternType === 'tabla' || l.patternType === 'none' ? l.patternType : 'none') as 'metronome' | 'tabla' | 'none',
          bpmVariants: Array.isArray(l.bpmVariants) ? l.bpmVariants : [],
          laya: Array.isArray(l.laya) ? l.laya : [],
          raag: l.raag || '',
          practiceAmountType: (l.practiceAmountType ?? 'none') as 'time' | 'repetitions' | 'none',
          practiceAmountValue: l.practiceAmountValue ?? [],
        })
      );

      const collectionId = await createExerciseCollection({
        collectionName: combinedData.collectionName ?? '',
        patternType: combinedData.patternType ?? 'music',
        creationMode: combinedData.creationMode ?? 'different',
        beatsPerCycle: combinedData.beatsPerCycle,
        beatsBreakdown: combinedData.beatsBreakdown,
        hasStroke: combinedData.hasStroke,
        patternInput: combinedData.patternInput,
        levels,
        additionalNotes: '',
        createdBy: currentUser?.uid,
        images: combinedData.images ?? [],
        heroImage: combinedData.images?.[0]?.url || '',
        category: (activeCategory === 'laya' || activeCategory === 'tihai') ? activeCategory as any : 'exercises',
      });

      const route = activeCategory === 'laya' 
        ? ROUTES.LAYA_COLLECTION_DETAIL.replace(':collectionId', collectionId)
        : activeCategory === 'tihai'
          ? ROUTES.TIHAI_COLLECTION_DETAIL.replace(':collectionId', collectionId)
          : ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', collectionId);

      navigate(
        route,
        { state: { returnTo: `${ROUTES.LIBRARY}/${activeCategory}` } }
      );
    } catch (err) {
      console.error('Failed to create exercise collection:', err);
      alert('Failed to create collection. Please try again.');
    }
  };

  const handleCollectionSettingsNext = (settingsData: any) => {
    setCollectionSettingsData(settingsData);
    setShowCollectionSettingsModal(false);
    handleAdditionalInfoNext({ additionalNotes: '' });
    // setShowAdditionalInfoModal(true);
  };

  const handleAdditionalInfoNext = async (infoData: any) => {
    setShowAdditionalInfoModal(false);
    const combinedData = {
      ...exerciseCreationData,
      ...collectionSettingsData,
      ...infoData
    };

    try {
      const levels: CollectionDifficultyLevel[] = (combinedData.levels ?? []).map(
        (l: { id: string; name: string; patternType?: string; bpmVariants?: string[]; laya?: string[]; raag?: string; practiceAmountType?: string; practiceAmountValue?: string | string[] }) => ({
          id: l.id,
          name: l.name,
          patternType: (l.patternType === 'metronome' || l.patternType === 'tabla' || l.patternType === 'none' ? l.patternType : 'none') as 'metronome' | 'tabla' | 'none',
          bpmVariants: Array.isArray(l.bpmVariants) ? l.bpmVariants : [],
          laya: Array.isArray(l.laya) ? l.laya : [],
          raag: l.raag || '',
          practiceAmountType: (l.practiceAmountType ?? 'none') as 'time' | 'repetitions' | 'none',
          practiceAmountValue: l.practiceAmountValue ?? [],
        })
      );

      const collectionId = await createExerciseCollection({
        collectionName: combinedData.collectionName ?? '',
        patternType: combinedData.patternType ?? 'music',
        creationMode: combinedData.creationMode ?? 'different',
        beatsPerCycle: combinedData.beatsPerCycle,
        beatsBreakdown: combinedData.beatsBreakdown,
        hasStroke: combinedData.hasStroke,
        patternInput: combinedData.patternInput,
        levels,
        additionalNotes: combinedData.additionalNotes ?? '',
        createdBy: currentUser?.uid,
        images: combinedData.images ?? [],
        heroImage: combinedData.images?.[0]?.url || '',
        category: (activeCategory === 'laya' || activeCategory === 'tihai') ? activeCategory as any : 'exercises',
      });

      const route = activeCategory === 'laya' 
        ? ROUTES.LAYA_COLLECTION_DETAIL.replace(':collectionId', collectionId)
        : activeCategory === 'tihai'
          ? ROUTES.TIHAI_COLLECTION_DETAIL.replace(':collectionId', collectionId)
          : ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', collectionId);

      navigate(
        route,
        { state: { returnTo: `${ROUTES.LIBRARY}/${activeCategory}` } }
      );
    } catch (err) {
      console.error('Failed to create exercise collection:', err);
      alert('Failed to create collection. Please try again.');
    }
  };

  const isInstructor = userData?.accountType === 'Instructor';
  const isStudent = userData?.accountType === 'Student';
  const isSuperAdmin = userData?.accountType === 'SuperAdmin';
  const hiddenSystemRaagIds = useMemo(
    () => new Set(userData?.hiddenSystemDefaults?.raag || []),
    [userData?.hiddenSystemDefaults?.raag],
  );
  const hiddenSystemSongIds = useMemo(
    () => new Set(userData?.hiddenSystemDefaults?.song || []),
    [userData?.hiddenSystemDefaults?.song],
  );
  const hiddenSystemTaalIds = useMemo(
    () => new Set(userData?.hiddenSystemDefaults?.taal || []),
    [userData?.hiddenSystemDefaults?.taal],
  );
  const hiddenSystemExerciseCollectionIds = useMemo(
    () => new Set(userData?.hiddenSystemDefaults?.exerciseCollection || []),
    [userData?.hiddenSystemDefaults?.exerciseCollection],
  );

  const [showHiddenSystemItems, setShowHiddenSystemItems] = useState(false);

  const hiddenCountForActiveCategory = useMemo(() => {
    if (!isInstructor) return 0;
    if (activeCategory === 'raag') return hiddenSystemRaagIds.size;
    if (activeCategory === 'songs') return hiddenSystemSongIds.size;
    if (activeCategory === 'taal') return hiddenSystemTaalIds.size;
    if (activeCategory === 'exercises' || activeCategory === 'laya' || activeCategory === 'tihai') return hiddenSystemExerciseCollectionIds.size;
    return 0;
  }, [activeCategory, hiddenSystemExerciseCollectionIds.size, hiddenSystemRaagIds.size, hiddenSystemSongIds.size, hiddenSystemTaalIds.size, isInstructor]);

  const handleUnhide = async (itemType: 'raag' | 'song' | 'taal' | 'exerciseCollection', itemId: string) => {
    if (!currentUser) return;
    try {
      await unhideSystemDefaultItemForUser(currentUser.uid, itemType, itemId);
      setUserData((prev) => {
        if (!prev) return prev;
        const existing = prev.hiddenSystemDefaults?.[itemType] || [];
        const nextList = existing.filter((x) => x !== itemId);
        return {
          ...prev,
          hiddenSystemDefaults: {
            ...(prev.hiddenSystemDefaults || {}),
            [itemType]: nextList,
          },
        } as User;
      });
    } catch (e) {
      console.error('Error unhiding system item:', e);
      alert('Failed to unhide. Please try again.');
    }
  };

  useEffect(() => {
    const loadSharedItemsForStudent = async () => {
      if (!currentUser || !isStudent) {
        setSharedExerciseCollectionIds([]);
        setSharedRaagIds([]);
        return;
      }

      try {
        setLoadingSharedItems(true);
        const [exerciseIds, raagIds, songIds, taalIds] = await Promise.all([
          getSharedItemIdsForStudent(currentUser.uid, 'exerciseCollection'),
          getSharedItemIdsForStudent(currentUser.uid, 'raag'),
          getSharedItemIdsForStudent(currentUser.uid, 'song'),
          getSharedItemIdsForStudent(currentUser.uid, 'taal')
        ]);
        setSharedExerciseCollectionIds(exerciseIds);
        setSharedRaagIds([...raagIds, ...songIds]);
        setSharedTaalIds(taalIds);
      } catch (error) {
        console.error('Error loading shared items for student:', error);
        setSharedExerciseCollectionIds([]);
        setSharedRaagIds([]);
        setSharedTaalIds([]);
      } finally {
        setLoadingSharedItems(false);
      }
    };

    const loadSharedItemsForInstructor = async () => {
      if (!currentUser || !isInstructor) {
        setSharedRaagIdsFromStudents([]);
        setSharedTaalIdsFromStudents([]);
        return;
      }

      try {
        setLoadingSharedItems(true);
        const [raagIds, songIds, taalIds] = await Promise.all([
          getSharedItemIdsForInstructor(currentUser.uid, 'raag'),
          getSharedItemIdsForInstructor(currentUser.uid, 'song'),
          getSharedItemIdsForInstructor(currentUser.uid, 'taal')
        ]);
        setSharedRaagIdsFromStudents([...raagIds, ...songIds]);
        setSharedTaalIdsFromStudents(taalIds);
      } catch (error) {
        console.error('Error loading shared items from students for instructor:', error);
        setSharedRaagIdsFromStudents([]);
        setSharedTaalIdsFromStudents([]);
      } finally {
        setLoadingSharedItems(false);
      }
    };

    if (isStudent) {
      loadSharedItemsForStudent();
    } else if (isInstructor) {
      loadSharedItemsForInstructor();
    }
  }, [currentUser, isStudent, isInstructor]);

  const handleStyleSelect = (style: MusicStyle) => {
    setSelectedStyle(style);
    setSelectedSubStyle(null);
    setSelectedType(null);
    setShowStyleDropdown(false);
    setShowSubStyleDropdown(false);
    setShowTypeDropdown(false);
  };

  const handleSubStyleSelect = (subStyle: MusicSubStyle) => {
    setSelectedSubStyle(subStyle);
    setSelectedType(null);
    setShowSubStyleDropdown(false);
    setShowTypeDropdown(false);
  };

  const handleTypeSelect = (type: MusicType) => {
    setSelectedType(type);
    setShowTypeDropdown(false);
  };

  return (
    <>
      <header className="library-header">
        <div className="header-left">
          <div className="style-selector-container" onClick={(e) => e.stopPropagation()}>
          </div>
        </div>
      </header>

      {/* Category Navigation with Add Button */}
      <div className="category-nav-wrapper">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: 1, minWidth: 0 }}>
          <nav className="category-nav pill-tabs-nav" ref={navRef}>
            {visibleCategories.map((category) => (
              <button
                key={category.id}
                className={`category-tab ${activeCategory === category.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveCategory(category.id);
                  navigate(`${ROUTES.LIBRARY}/${category.id}`, { replace: true });
                }}
              >
                {t(LIBRARY_CATEGORY_KEYS[category.id] ?? category.label)}
              </button>
            ))}
          </nav>
          {showRightArrow && (
            <button
              className="nav-scroll-arrow"
              onClick={() => navRef.current?.scrollBy({ left: 150, behavior: 'smooth' })}
              aria-label="Scroll right"
            >
              <MdChevronRight />
            </button>
          )}
        </div>
        {((isInstructor) || (isStudent && activeCategory !== 'assignments' && activeCategory !== 'exercises')) && (
          <button
            className="add-button"
            onClick={handleAddClick}
            title={activeCategory === 'taal' ? t('library.addTaalTooltip') : activeCategory === 'western-compositions' ? t('western.addComposition') : activeCategory === 'western-exercises' ? t('western.addExercise') : activeCategory === 'articles' ? t('library.addArticleTooltip') : `Add new ${activeCategory === 'raag' ? 'raag' : activeCategory === 'exercises' ? 'exercise' : 'item'}`}
          >
            <MdAdd className="add-icon" />
          </button>
        )}

        <div className="header-actions" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '12px' }}>
          {isInstructor && (activeCategory === 'raag' || activeCategory === 'exercises' || activeCategory === 'laya' || activeCategory === 'tihai') && hiddenCountForActiveCategory > 0 && (
            <div className="options-dropdown-wrapper" style={{ position: 'relative' }}>
              <button
                className="add-button"
                style={{ backgroundColor: '#f3f4f6', color: '#374151', border: '1px solid #e5e7eb' }}
                onClick={() => setShowOptionsDropdown(!showOptionsDropdown)}
                title="More options"
              >
                <MdMoreVert className="add-icon" />
              </button>
              {showOptionsDropdown && (
                <div className="dropdown-menu" style={{ right: 0, left: 'auto', width: 'max-content', minWidth: '220px' }}>
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      setShowHiddenSystemItems(!showHiddenSystemItems);
                      setShowOptionsDropdown(false);
                    }}
                    title="Toggle showing items you've hidden"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 10 }}>
                      <span>{showHiddenSystemItems ? 'Hide hidden system items' : `Show hidden system items (${hiddenCountForActiveCategory})`}</span>
                      {showHiddenSystemItems && <MdCheck style={{ color: '#4a90e2' }} />}
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>



      {/* Exercise Collection Cards */}
      <div className={activeCategory === 'assignments' ? 'assignments-wrapper' : 'collection-cards-container'}>
        {(loadingUser || (activeCategory === 'raag' && loadingRaags) || ((activeCategory === 'exercises' || activeCategory === 'laya' || activeCategory === 'tihai') && (loadingExercises || loadingExerciseCollections)) || (isStudent && loadingSharedItems) || (activeCategory === 'assignments' && loadingAssignments) || ((activeCategory === 'western-compositions' || activeCategory === 'western-exercises') && loadingWesternItems) || (activeCategory === 'articles' && loadingArticles)) ? (
          <SkeletonLoader count={5} type="card" style={{ height: '120px' }} />
        ) : (
          <>
            {/* New Structure Collections - Exercises */}
            {activeCategory === 'exercises' && (() => {
              const exerciseCollections: [string, any][] = [];

              const customCollections = firebaseExerciseCollections.filter((c) => {
                const itemCategory = c.category || 'exercises';
                if (itemCategory !== 'exercises') return false;

                if (isStudent) {
                  if (loadingSharedItems) return false;
                  return sharedExerciseCollectionIds.includes(c.id);
                }
                if (!(isInstructor || isSuperAdmin)) return false;
                const createdBy = (c.createdBy || '').toString();
                if (isSuperAdmin) {
                  return c.isSystemDefault === true;
                }
                if (!showHiddenSystemItems && c.isSystemDefault === true && hiddenSystemExerciseCollectionIds.has(c.id)) {
                  return false;
                }
                return c.isSystemDefault === true || (currentUser?.uid ? createdBy === currentUser.uid : true);
              });

              if (exerciseCollections.length === 0 && customCollections.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">No exercises found</p>
                  </div>
                );
              }

              return (
                <>
                  {exerciseCollections.map(([collectionId, collectionItem]) => (
                    <div
                      key={collectionId}
                      className="collection-card"
                      onClick={() => handleCollectionClick(collectionId)}
                    >
                      {collectionItem.heroImage && (
                        <div className="collection-card-image">
                          <img
                            src={collectionItem.heroImage}
                            alt={collectionItem.title}
                            onError={(e) => {
                              console.error('Failed to load image:', collectionItem.heroImage);
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                            onLoad={() => {
                              console.log('Image loaded successfully:', collectionItem.heroImage);
                            }}
                          />
                        </div>
                      )}
                      <div className="collection-card-content">
                        <h3 className="collection-card-title">{collectionItem.title}</h3>
                        {collectionItem.description && collectionItem.description !== 'text' && (
                          <p className="collection-card-description">{collectionItem.description}</p>
                        )}
                        <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
                          {Object.keys(collectionItem.individualExercisesArray.collection).length} exercises
                        </div>
                      </div>
                    </div>
                  ))}

                  {(() => {
                    const displayCollections = orderedCollections.length > 0 ? orderedCollections : customCollections;
                    return displayCollections.map((c, colIdx) => (
                    <div
                      key={c.id}
                      className={`collection-card ${(isInstructor && draggedCollectionIndex === colIdx) ? 'collection-card-dragging' : ''}`}
                      draggable={isInstructor}
                      onDragStart={() => {
                        if (!isInstructor) return;
                        setDraggedCollectionIndex(colIdx);
                        if (orderedCollections.length === 0) setOrderedCollections([...customCollections]);
                      }}
                      onDragOver={(e) => {
                        if (!isInstructor || draggedCollectionIndex === null || draggedCollectionIndex === colIdx) return;
                        e.preventDefault();
                        setOrderedCollections((prev) => {
                          const list = prev.length > 0 ? [...prev] : [...customCollections];
                          const dragged = list[draggedCollectionIndex];
                          list.splice(draggedCollectionIndex, 1);
                          list.splice(colIdx, 0, dragged);
                          return list;
                        });
                        setDraggedCollectionIndex(colIdx);
                      }}
                      onDragEnd={async () => {
                        setDraggedCollectionIndex(null);
                        if (orderedCollections.length > 0) {
                          try {
                            await reorderExerciseCollections(orderedCollections.map((oc) => oc.id));
                          } catch (err) {
                            console.error('Error reordering exercise collections:', err);
                          }
                        }
                      }}
                      onClick={() => {
                        const route = c.category === 'laya' 
                          ? ROUTES.LAYA_COLLECTION_DETAIL.replace(':collectionId', c.id)
                          : c.category === 'tihai'
                            ? ROUTES.TIHAI_COLLECTION_DETAIL.replace(':collectionId', c.id)
                            : ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', c.id);
                        navigate(route, {
                          state: { returnTo: `${ROUTES.LIBRARY}/exercises` },
                        });
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          const route = c.category === 'laya' 
                            ? ROUTES.LAYA_COLLECTION_DETAIL.replace(':collectionId', c.id)
                            : c.category === 'tihai'
                              ? ROUTES.TIHAI_COLLECTION_DETAIL.replace(':collectionId', c.id)
                              : ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', c.id);
                          navigate(route, {
                            state: { returnTo: `${ROUTES.LIBRARY}/exercises` },
                          });
                        }
                      }}
                    >
                      <div className="collection-card-image">
                        {isInstructor && (
                          <div className="collection-card-drag-handle">
                            <MdDragIndicator />
                          </div>
                        )}
                        {c.heroImage ? (
                          <img
                            src={c.heroImage}
                            alt={c.title}
                            onError={(e) => {
                              console.error('Failed to load image:', c.heroImage);
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="collection-card-image-placeholder">
                            <MdImage className="placeholder-icon" />
                          </div>
                        )}
                      </div>
                      <div className="collection-card-content">
                        <div className="collection-card-header-row">
                          <h3 className="collection-card-title">{c.title}</h3>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {c.isSystemDefault && <span className="system-default-badge">System</span>}
                            {c.isSystemDefault && hiddenSystemExerciseCollectionIds.has(c.id) && (
                              <button
                                type="button"
                                className="filter-tag"
                                style={{ cursor: 'pointer', padding: '4px 10px' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleUnhide('exerciseCollection', c.id);
                                }}
                                title="Unhide this system collection"
                              >
                                Unhide
                              </button>
                            )}
                          </div>
                        </div>
                        {c.description && c.description !== 'text' && (
                          <p className="collection-card-description">{c.description}</p>
                        )}
                        <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
                          {(c.exerciseCount ?? 0) > 0 ? `${c.exerciseCount} exercises` : 'Custom collection'}
                        </div>
                      </div>
                    </div>
                  ));
                  })()}
                </>
              );
            })()}

            {/* Individual Raags Collections */}
            {activeCategory === 'raag' && (() => {
              const firebaseRaagsMap = new Map<string, RaagData>();
              firebaseRaags.forEach((raag) => {
                if (!firebaseRaagsMap.has(raag.id)) {
                  firebaseRaagsMap.set(raag.id, raag);
                }
              });

              let firebaseRaagsList = Array.from(firebaseRaagsMap.values())
                .filter(raag => !raag.musicSubStyleTypes?.some(t => t.toLowerCase() === 'songs'))
                .map((raag) => ({
                  id: raag.id,
                  name: raag.name,
                  description: raag.description,
                  heroImage: raag.heroImage || '',
                  isStatic: false,
                  musicSubStyleTypes: raag.musicSubStyleTypes || [],
                  isSystemDefault: raag.isSystemDefault ?? false,
                  createdBy: (raag.createdBy || '').toString(),
                }));

              if (isStudent) {
                firebaseRaagsList = firebaseRaagsList.filter((raag) => {
                  if (sharedRaagIds.includes(raag.id)) return true;
                  return currentUser?.uid && raag.createdBy === currentUser.uid;
                });
              }

              if (isSuperAdmin) {
                firebaseRaagsList = firebaseRaagsList.filter(
                  (raag) => raag.isSystemDefault === true,
                );
              }

              if (isInstructor) {
                firebaseRaagsList = firebaseRaagsList.filter((raag) => {
                  const isOwnRaag =
                    currentUser?.uid && raag.createdBy === currentUser.uid;
                  const isSharedFromStudent =
                    sharedRaagIdsFromStudents.includes(raag.id);

                  // Instructors see:
                  if (isOwnRaag) return true;
                  if (isSharedFromStudent) return true;
                  if (raag.isSystemDefault) {
                    if (showHiddenSystemItems) return true;
                    return !hiddenSystemRaagIds.has(raag.id);
                  }
                  return false;
                });
              }

              if (isInstructor && userData?.musicSubStyleTypes?.length) {
                const instructorStyles = new Set(
                  userData.musicSubStyleTypes.map((s) => s.toLowerCase()),
                );
                firebaseRaagsList = firebaseRaagsList.filter((raag) => {
                  const isOwnRaag = currentUser?.uid && raag.createdBy === currentUser.uid;
                  if (sharedRaagIdsFromStudents.includes(raag.id) || isOwnRaag) return true;
                  const tags = (raag.musicSubStyleTypes || []).map((s) => s.toLowerCase());

                  if (!tags.length) {
                    return !raag.isSystemDefault;
                  }

                  return tags.some((t) => instructorStyles.has(t));
                });
              }

              let staticRaags = Object.entries(individualKhyalNotationExercises)
                .filter(() => !isSuperAdmin)
                .filter(([, exercise]) => exercise?.isRaag === true)
                .map(([uuid, exercise]) => {
                  const raagName = exercise.title.replace(/^Raag\s+/i, '');

                  const containingCollection = Object.entries(khyalNotationExerciseCollection.collection)
                    .find(([, collectionItem]) => {
                      if (collectionItem.individualExercisesArray.source === 'individualKhyalNotationExercises') {
                        return Object.values(collectionItem.individualExercisesArray.collection).includes(uuid);
                      }
                      return false;
                    });

                  const heroImage = containingCollection?.[1]?.heroImage || "";

                  return {
                    id: uuid,
                    name: raagName,
                    description: exercise.description,
                    heroImage,
                    isStatic: true,
                    musicSubStyleTypes: [],
                    isSystemDefault: false,
                    createdBy: '',
                  };
                })
                .sort((a, b) => a.name.localeCompare(b.name));

              if (isStudent) {
                staticRaags = staticRaags.filter(raag => sharedRaagIds.includes(raag.id));
              }

              const raagsByIdMap = new Map<string, typeof firebaseRaagsList[0]>();
              const raagsByNameMap = new Map<string, typeof firebaseRaagsList[0]>();


              firebaseRaagsList.forEach(raag => {
                const normalizedName = raag.name.toLowerCase().trim();
                raagsByIdMap.set(raag.id, raag);
                if (!raagsByNameMap.has(normalizedName)) {
                  raagsByNameMap.set(normalizedName, raag);
                }
              });

              staticRaags.forEach(raag => {
                const normalizedName = raag.name.toLowerCase().trim();
                if (!raagsByIdMap.has(raag.id) && !raagsByNameMap.has(normalizedName)) {
                  raagsByIdMap.set(raag.id, raag);
                  raagsByNameMap.set(normalizedName, raag);
                }
              });

              const allRaags = Array.from(raagsByIdMap.values())
                .sort((a, b) => a.name.localeCompare(b.name));

              if (allRaags.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('library.noRaagsFound')}</p>
                  </div>
                );
              }

              return allRaags.map((raag) => (
                <div
                  key={raag.id}
                  className="collection-card"
                  onClick={() => handleRaagClick(raag.id)}
                >
                  <div className="collection-card-image">
                    {raag.heroImage ? (
                      <img
                        src={raag.heroImage}
                        alt={raag.name}
                        onError={(e) => {
                          console.error('Failed to load image:', raag.heroImage);
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="collection-card-image-placeholder">
                        <MdImage className="placeholder-icon" />
                      </div>
                    )}
                  </div>
                  <div className="collection-card-content">
                    <div className="collection-card-header-row">
                      <h3 className="collection-card-title">{raag.name}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {raag.isSystemDefault && <span className="system-default-badge">{t('library.systemBadge')}</span>}
                        {raag.isSystemDefault && hiddenSystemRaagIds.has(raag.id) && (
                          <button
                            type="button"
                            className="filter-tag"
                            style={{ cursor: 'pointer', padding: '4px 10px' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnhide('raag', raag.id);
                            }}
                            title="Unhide this system raag"
                          >
                            {t('library.unhide')}
                          </button>
                        )}
                      </div>
                    </div>
                    {raag.description && raag.description !== 'text' && (
                      <p className="collection-card-description">{raag.description}</p>
                    )}
                  </div>
                </div>
              ));
            })()}

            {activeCategory === 'songs' && (() => {
              const songsList = firebaseRaags.filter((raag) => {
                const isOwnSong = currentUser?.uid && raag.createdBy === currentUser.uid;
                const hasSongTag = raag.musicSubStyleTypes?.some(t => t.toLowerCase() === 'songs');

                if (!hasSongTag) return false;

                if (isOwnSong) return true;

                if (isStudent && sharedRaagIds.includes(raag.id)) return true;
                if (isInstructor && sharedRaagIdsFromStudents.includes(raag.id)) return true;

                if (raag.isSystemDefault && !isStudent) {
                  if (showHiddenSystemItems) return true;
                  return !hiddenSystemSongIds.has(raag.id);
                }
                return false;
              }).sort((a, b) => a.name.localeCompare(b.name));

              if (songsList.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('library.noSongsFound')}</p>
                  </div>
                );
              }

              return songsList.map((song) => (
                <div
                  key={song.id}
                  className="collection-card"
                  onClick={() => handleRaagClick(song.id)}
                >
                  <div className="collection-card-image">
                    {song.heroImage ? (
                      <img
                        src={song.heroImage}
                        alt={song.name}
                        onError={(e) => {
                          console.error('Failed to load image:', song.heroImage);
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="collection-card-image-placeholder">
                        <MdImage className="placeholder-icon" />
                      </div>
                    )}
                  </div>
                  <div className="collection-card-content">
                    <div className="collection-card-header-row">
                      <h3 className="collection-card-title">{song.name}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {song.isSystemDefault && <span className="system-default-badge">{t('library.systemBadge')}</span>}
                        {song.isSystemDefault && hiddenSystemSongIds.has(song.id) && (
                          <button
                            type="button"
                            className="filter-tag"
                            style={{ cursor: 'pointer', padding: '4px 10px' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnhide('song', song.id);
                            }}
                            title="Unhide this system song"
                          >
                            {t('library.unhide')}
                          </button>
                        )}
                      </div>
                    </div>
                    {song.description && song.description !== 'text' && (
                      <p className="collection-card-description">{song.description}</p>
                    )}
                  </div>
                </div>
              ));
            })()}

            {activeCategory === 'taal' && (() => {
              const taalsList = firebaseTaals.filter((taal) => {
                const isOwnTaal = currentUser?.uid && taal.createdBy === currentUser.uid;

                if (isOwnTaal) return true;

                if (isStudent && sharedTaalIds.includes(taal.id)) return true;
                if (isInstructor && sharedTaalIdsFromStudents.includes(taal.id)) return true;

                if (taal.isSystemDefault && !isStudent) {
                  if (showHiddenSystemItems) return true;
                  return !hiddenSystemTaalIds.has(taal.id);
                }
                return false;
              }).sort((a, b) => a.name.localeCompare(b.name));

              if (taalsList.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('library.noTaalsFound')}</p>
                  </div>
                );
              }

              return taalsList.map((taal) => (
                <div
                  key={taal.id}
                  className="collection-card"
                  onClick={() => handleRaagClick(taal.id)}
                >
                  <div className="collection-card-image">
                    {taal.heroImage ? (
                      <img
                        src={taal.heroImage}
                        alt={taal.name}
                        onError={(e) => {
                          console.error('Failed to load image:', taal.heroImage);
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="collection-card-image-placeholder">
                        <MdImage className="placeholder-icon" />
                      </div>
                    )}
                  </div>
                  <div className="collection-card-content">
                    <div className="collection-card-header-row">
                      <h3 className="collection-card-title">{taal.name}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {taal.isSystemDefault && <span className="system-default-badge">{t('library.systemBadge')}</span>}
                        {taal.isSystemDefault && hiddenSystemTaalIds.has(taal.id) && (
                          <button
                            type="button"
                            className="filter-tag"
                            style={{ cursor: 'pointer', padding: '4px 10px' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnhide('taal', taal.id);
                            }}
                            title="Unhide this system taal"
                          >
                            {t('library.unhide')}
                          </button>
                        )}
                      </div>
                    </div>
                    {taal.description && taal.description !== 'text' && (
                      <p className="collection-card-description">{taal.description}</p>
                    )}
                  </div>
                </div>
              ));
            })()}

            {activeCategory === 'laya' && (() => {
              const customCollections = firebaseExerciseCollections.filter((c) => {
                const itemCategory = c.category;
                if (itemCategory !== 'laya') return false;

                if (isStudent) return sharedExerciseCollectionIds.includes(c.id);
                if (!(isInstructor || isSuperAdmin)) return false;
                
                const createdBy = (c.createdBy || '').toString();
                if (isSuperAdmin) return c.isSystemDefault === true;
                
                if (!showHiddenSystemItems && c.isSystemDefault === true && hiddenSystemExerciseCollectionIds.has(c.id)) {
                  return false;
                }
                return c.isSystemDefault === true || (currentUser?.uid ? createdBy === currentUser.uid : true);
              });

              const oldLayas = firebaseLayas.filter((laya) => {
                const isOwnLaya = currentUser?.uid && laya.createdBy === currentUser.uid;
                if (isOwnLaya) return true;
                if (isStudent && sharedRaagIds.includes(laya.id)) return true;
                if (isInstructor && sharedRaagIdsFromStudents.includes(laya.id)) return true;
                if (laya.isSystemDefault && !isStudent) return true;
                return false;
              }).sort((a, b) => a.name.localeCompare(b.name));

              if (customCollections.length === 0 && oldLayas.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('library.noLayaFound')}</p>
                  </div>
                );
              }

              return (
                <>
                  {customCollections.map((c) => (
                    <div
                      key={c.id}
                      className="collection-card"
                      onClick={() =>
                        navigate(ROUTES.LAYA_COLLECTION_DETAIL.replace(':collectionId', c.id), {
                          state: { 
                            from: `${ROUTES.LIBRARY}/laya`,
                            category: 'laya'
                          },
                        })
                      }
                    >
                      <div className="collection-card-image">
                        {c.heroImage ? (
                          <img src={c.heroImage} alt={c.title} />
                        ) : (
                          <div className="collection-card-image-placeholder">
                            <MdImage className="placeholder-icon" />
                          </div>
                        )}
                      </div>
                      <div className="collection-card-content">
                        <div className="collection-card-header-row">
                          <h3 className="collection-card-title">{c.title}</h3>
                          {c.isSystemDefault && <span className="system-default-badge">System</span>}
                        </div>
                        {c.description && c.description !== 'text' && (
                          <p className="collection-card-description">{c.description}</p>
                        )}
                        <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
                          {(c.exerciseCount ?? 0) > 0 ? `${c.exerciseCount} exercises` : 'Exercise format'}
                        </div>
                      </div>
                    </div>
                  ))}
                  {oldLayas.map((laya) => (
                    <div
                      key={laya.id}
                      className="collection-card"
                      onClick={() => handleRaagClick(laya.id)}
                    >
                      <div className="collection-card-image">
                        {laya.heroImage ? (
                          <img src={laya.heroImage} alt={laya.name} />
                        ) : (
                          <div className="collection-card-image-placeholder">
                            <MdImage className="placeholder-icon" />
                          </div>
                        )}
                      </div>
                      <div className="collection-card-content">
                        <h3 className="collection-card-title">{laya.name}</h3>
                        {laya.description && laya.description !== 'text' && (
                          <p className="collection-card-description">{laya.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </>
              );
            })()}

            {activeCategory === 'tihai' && (() => {
              const customCollections = firebaseExerciseCollections.filter((c) => {
                const itemCategory = c.category;
                if (itemCategory !== 'tihai') return false;

                if (isStudent) return sharedExerciseCollectionIds.includes(c.id);
                if (!(isInstructor || isSuperAdmin)) return false;
                
                const createdBy = (c.createdBy || '').toString();
                if (isSuperAdmin) return c.isSystemDefault === true;
                
                if (!showHiddenSystemItems && c.isSystemDefault === true && hiddenSystemExerciseCollectionIds.has(c.id)) {
                  return false;
                }
                return c.isSystemDefault === true || (currentUser?.uid ? createdBy === currentUser.uid : true);
              });

              const oldTihais = firebaseTihais.filter((tihai) => {
                const isOwnTihai = currentUser?.uid && tihai.createdBy === currentUser.uid;
                if (isOwnTihai) return true;
                if (isStudent && sharedRaagIds.includes(tihai.id)) return true;
                if (isInstructor && sharedRaagIdsFromStudents.includes(tihai.id)) return true;
                if (tihai.isSystemDefault && !isStudent) return true;
                return false;
              }).sort((a, b) => a.name.localeCompare(b.name));

              if (customCollections.length === 0 && oldTihais.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('library.noTihaiFound')}</p>
                  </div>
                );
              }

              return (
                <>
                  {customCollections.map((c) => (
                    <div
                      key={c.id}
                      className="collection-card"
                      onClick={() =>
                        navigate(ROUTES.TIHAI_COLLECTION_DETAIL.replace(':collectionId', c.id), {
                          state: { 
                            from: `${ROUTES.LIBRARY}/tihai`,
                            category: 'tihai'
                          },
                        })
                      }
                    >
                      <div className="collection-card-image">
                        {c.heroImage ? (
                          <img src={c.heroImage} alt={c.title} />
                        ) : (
                          <div className="collection-card-image-placeholder">
                            <MdImage className="placeholder-icon" />
                          </div>
                        )}
                      </div>
                      <div className="collection-card-content">
                        <div className="collection-card-header-row">
                          <h3 className="collection-card-title">{c.title}</h3>
                          {c.isSystemDefault && <span className="system-default-badge">System</span>}
                        </div>
                        {c.description && c.description !== 'text' && (
                          <p className="collection-card-description">{c.description}</p>
                        )}
                        <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
                          {(c.exerciseCount ?? 0) > 0 ? `${c.exerciseCount} exercises` : 'Exercise format'}
                        </div>
                      </div>
                    </div>
                  ))}
                  {oldTihais.map((tihai) => (
                    <div
                      key={tihai.id}
                      className="collection-card"
                      onClick={() => handleRaagClick(tihai.id)}
                    >
                      <div className="collection-card-image">
                        {tihai.heroImage ? (
                          <img src={tihai.heroImage} alt={tihai.name} />
                        ) : (
                          <div className="collection-card-image-placeholder">
                            <MdImage className="placeholder-icon" />
                          </div>
                        )}
                      </div>
                      <div className="collection-card-content">
                        <h3 className="collection-card-title">{tihai.name}</h3>
                        {tihai.description && tihai.description !== 'text' && (
                          <p className="collection-card-description">{tihai.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </>
              );
            })()}

            {activeCategory === 'articles' && (() => {
              if (articles.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('library.noArticlesFound')}</p>
                  </div>
                );
              }

              return articles.map((article) => {
                const cardMedia = getArticleCardMedia(article);

                return (
                <div
                  key={article.id}
                  className="collection-card"
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    navigate(ROUTES.ARTICLE_DETAIL.replace(':id', article.id), {
                      state: { from: `${ROUTES.LIBRARY}/articles` },
                    })
                  }
                >
                  <div className="collection-card-image">
                    {cardMedia?.kind === 'image' ? (
                      <img
                        src={cardMedia.src}
                        alt={article.title}
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : cardMedia?.kind === 'embed' ? (
                      <div className="collection-card-embed-preview">
                        <SocialVideoLinkPreview
                          url={cardMedia.url}
                          socialType={cardMedia.socialType}
                          showValidLabel={false}
                          compact
                        />
                      </div>
                    ) : article.creationMode === 'pdf' ? (
                      <div className="collection-card-image-placeholder">
                        <MdPictureAsPdf className="placeholder-icon" />
                      </div>
                    ) : (
                      <div className="collection-card-image-placeholder">
                        <MdImage className="placeholder-icon" />
                      </div>
                    )}
                  </div>
                  <div className="collection-card-content">
                    <h3 className="collection-card-title">{article.title}</h3>
                  </div>
                </div>
              );
              });
            })()}

            {activeCategory === 'assignments' && isStudent && (() => {
              const ASSIGNMENTS_PER_PAGE = 8;
              const formatDate = (dateString: string) => {
                const date = new Date(dateString);
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const classDate = new Date(date);
                classDate.setHours(0, 0, 0, 0);

                if (classDate.getTime() === today.getTime()) {
                  return 'Today';
                }

                const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

                return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}`;
              };

              const sortedClasses = [...studentAssignments].sort((a, b) => {
                const dA = new Date(a.classDate).getTime();
                const dB = new Date(b.classDate).getTime();
                return dB - dA;
              });
              const totalPages = Math.max(1, Math.ceil(sortedClasses.length / ASSIGNMENTS_PER_PAGE));
              const pageClasses = sortedClasses.slice(
                assignmentsPage * ASSIGNMENTS_PER_PAGE,
                (assignmentsPage + 1) * ASSIGNMENTS_PER_PAGE,
              );

              const classesByDate = new Map<string, typeof pageClasses>();
              for (const ca of pageClasses) {
                const date = ca.classDate;
                if (!classesByDate.has(date)) classesByDate.set(date, []);
                classesByDate.get(date)!.push(ca);
              }
              const sortedDates = Array.from(classesByDate.keys()).sort(
                (a, b) => new Date(b).getTime() - new Date(a).getTime(),
              );
              for (const date of sortedDates) {
                const list = classesByDate.get(date)!;
                list.sort((a, b) => {
                  const tA = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
                  const tB = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
                  return (tB || 0) - (tA || 0);
                });
              }

                if (sortedClasses.length === 0) {
                  return (
                    <div className="empty-state">
                      <p className="empty-state-message">{t('library.noAssignmentsFound')}</p>
                    </div>
                  );
                }

              return (
                <div className="assignments-container">
                  <div className="classes-list">
                    {sortedDates.map((date) => (
                      <div key={date} className="assignment-date-section">
                        <div className="assignment-date-header">
                          <span className="calendar-icon">📅</span>
                          <h3 className="assignment-date-title">{formatDate(date)}</h3>
                        </div>

                        <div className="assignment-cards-row">
                        {classesByDate.get(date)!.map((classAssignment) => (
                        <div key={classAssignment.id} className="assignment-class-card" style={{ marginTop: 8 }}>
                          <div className="assignment-class-header">
                            <span className="assignment-class-time">
                              {classAssignment.classTime || 'Practice plan'}
                            </span>
                          </div>

                          {classAssignment.assignments.length === 0 ? (
                            <div className="empty-assignments" style={{ textAlign: 'center', padding: '24px', color: '#999', fontSize: '14px' }}>
                              <p>No assignments for this class yet.</p>
                            </div>
                          ) : (
                            <div className="assignments-list practice-plan-cards">
                              {classAssignment.assignments.map((assignment, idx) => {
                                const partColor = PRACTICE_PLAN_PART_COLORS[idx % PRACTICE_PLAN_PART_COLORS.length];
                                const minutes = (assignment as { minutes?: number }).minutes;
                                const assignmentSubmissions = studentSubmissions[classAssignment.id]?.filter(
                                  s => s.assignmentId === assignment.id
                                ) || [];

                                return (
                                  <div
                                    key={assignment.id}
                                    className="assignment-item practice-plan-assignment-item"
                                    style={{
                                      backgroundColor: partColor.cardBg,
                                      borderLeft: `4px solid ${partColor.border}`,
                                    }}
                                  >
                                    <div className="practice-plan-card-top">
                                      <span
                                        className="assignment-type-badge"
                                        style={{
                                          backgroundColor: partColor.bg,
                                          color: partColor.text,
                                        }}
                                      >
                                        {assignment.type === 'raag' ? t('library.raag') : assignment.type === 'song' ? t('library.songs') : assignment.type === 'taal' ? t('library.taal') : t('library.exercises')}
                                      </span>
                                      {minutes != null && (
                                        <span className="assignment-minutes-badge" style={{ color: partColor.text }}>
                                          {minutes} min
                                        </span>
                                      )}
                                    </div>
                                    <h3 className="practice-plan-card-title">{assignment.title}</h3>
                                    {(assignment as { bpm?: number | number[] }).bpm || (assignment as { repetitions?: number }).repetitions || (assignment as { accompanimentType?: string }).accompanimentType ? (
                                      <div className="assignment-meta-row">
                                        {(assignment as { bpm?: number | number[] }).bpm && (
                                          <span className="assignment-meta-chip">
                                            {Array.isArray((assignment as { bpm: number[] }).bpm)
                                              ? `BPM ${(assignment as { bpm: number[] }).bpm.join(', ')}`
                                              : `BPM ${(assignment as { bpm: number }).bpm}`}
                                          </span>
                                        )}
                                        {(assignment as { repetitions?: number }).repetitions && (
                                          <span className="assignment-meta-chip">
                                            {(assignment as { repetitions: number }).repetitions} reps
                                          </span>
                                        )}
                                        {(assignment as { accompanimentType?: string }).accompanimentType && (
                                          <span className="assignment-meta-chip">
                                            {(assignment as { accompanimentType: string }).accompanimentType === 'tabla'
                                              ? 'Tabla'
                                              : (assignment as { accompanimentType: string }).accompanimentType === 'metronome'
                                              ? 'Metronome'
                                              : 'None'}
                                          </span>
                                        )}
                                      </div>
                                    ) : null}

                                    {assignment.description && (
                                      <p className="assignment-description">{assignment.description}</p>
                                    )}

                                    <div className="assignment-actions">
                                      <button
                                        className="record-btn"
                                        onClick={() => {
                                          setRecordingAssignmentId(assignment.id);
                                          setRecordingClassAssignmentId(classAssignment.id);
                                          setShowRecordingModal(true);
                                        }}
                                      >
                                        <MdCloudUpload /> Record/Upload
                                      </button>
                                    </div>

                                    {assignmentSubmissions.length > 0 && (
                                      <div className="submissions-section">
                                        <h4 className="submissions-title">My Recordings:</h4>
                                        <div className="submissions-list">
                                          {assignmentSubmissions.map((submission) => (
                                            <div key={submission.id} className="submission-item">
                                              <div className="submission-icon">
                                                {submission.mediaType === 'video' ? <MdVideocam /> : <MdAudiotrack />}
                                              </div>
                                              <div className="submission-info">
                                                <span className="submission-file">{submission.fileName}</span>
                                                <span className="submission-date">
                                                  {submission.submittedAt?.toDate?.()?.toLocaleString() || 'Unknown date'}
                                                </span>
                                              </div>
                                              <button
                                                className="play-submission-btn"
                                                onClick={() => window.open(submission.mediaUrl, '_blank')}
                                              >
                                                <MdPlayArrow /> Play
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {sortedClasses.length > 0 && (
                    <div className="classes-pagination">
                      <button
                        type="button"
                        className="week-range-arrow"
                        aria-label="Previous page"
                        disabled={assignmentsPage === 0}
                        onClick={() => setAssignmentsPage((p) => Math.max(0, p - 1))}
                      >
                        <MdChevronLeft />
                      </button>
                      <span className="classes-pagination-label">
                        Page {assignmentsPage + 1} of {totalPages}
                      </span>
                      <button
                        type="button"
                        className="week-range-arrow"
                        aria-label="Next page"
                        disabled={assignmentsPage >= totalPages - 1}
                        onClick={() => setAssignmentsPage((p) => Math.min(totalPages - 1, p + 1))}
                      >
                        <MdChevronRight />
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
            {activeCategory === 'western-compositions' && (() => {
              if (westernCompositions.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('western.noCompositionsYet')}</p>
                  </div>
                );
              }

              return westernCompositions.map((item) => (
                <div
                  key={item.id}
                  className="collection-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => handleRaagClick(item.id)}
                >
                  <div className="collection-card-image">
                    {item.notationFiles.length > 0 && item.notationFiles[0].fileType === 'image' ? (
                      <img
                        src={item.notationFiles[0].url}
                        alt={item.name}
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="collection-card-image-placeholder">
                        <MdMusicNote className="placeholder-icon" />
                      </div>
                    )}
                  </div>
                  <div className="collection-card-content">
                    <div className="collection-card-header-row">
                      <h3 className="collection-card-title">{item.name}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {item.instrument && (
                          <span className="system-default-badge" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                            {item.instrument.charAt(0).toUpperCase() + item.instrument.slice(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    {item.description && (
                      <p className="collection-card-description">{item.description}</p>
                    )}
                    <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
                      {item.notationFiles.length > 0
                        ? `${item.notationFiles.length} notation file${item.notationFiles.length > 1 ? 's' : ''}`
                        : 'No notation files yet'
                      }
                    </div>
                  </div>
                </div>
              ));
            })()}

            {activeCategory === 'western-exercises' && (() => {
              if (westernExercises.length === 0) {
                return (
                  <div className="empty-state">
                    <p className="empty-state-message">{t('western.noExercisesYet')}</p>
                  </div>
                );
              }

              return westernExercises.map((item) => (
                <div
                  key={item.id}
                  className="collection-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => handleRaagClick(item.id)}
                >
                  <div className="collection-card-image">
                    {item.notationFiles.length > 0 && item.notationFiles[0].fileType === 'image' ? (
                      <img
                        src={item.notationFiles[0].url}
                        alt={item.name}
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="collection-card-image-placeholder">
                        <MdMusicNote className="placeholder-icon" />
                      </div>
                    )}
                  </div>
                  <div className="collection-card-content">
                    <div className="collection-card-header-row">
                      <h3 className="collection-card-title">{item.name}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {item.instrument && (
                          <span className="system-default-badge" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                            {item.instrument.charAt(0).toUpperCase() + item.instrument.slice(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    {item.description && (
                      <p className="collection-card-description">{item.description}</p>
                    )}
                    <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
                      {item.notationFiles.length > 0
                        ? `${item.notationFiles.length} notation file${item.notationFiles.length > 1 ? 's' : ''}`
                        : 'No notation files yet'
                      }
                    </div>
                  </div>
                </div>
              ));
            })()}
          </>
        )}
      </div>

      <RecordingModal
        isOpen={showRecordingModal}
        onCancel={() => {
          setShowRecordingModal(false);
          setRecordingAssignmentId(null);
          setRecordingClassAssignmentId(null);
        }}
        onComplete={async (url, type) => {
          try {
            const classAssignment = studentAssignments.find(a => a.id === recordingClassAssignmentId);
            if (!classAssignment) return;

            const mediaType = type === 'video' ? 'video' : 'audio';
            const fileName = `${mediaType}_${Date.now()}.webm`;

            await createAssignmentSubmission(
              recordingAssignmentId!,
              recordingClassAssignmentId!,
              currentUser.uid,
              classAssignment.instructorId,
              url,
              mediaType,
              fileName,
              0
            );

            // Reload submissions
            const classSubmissions = await getSubmissionsByClassAssignment(recordingClassAssignmentId!);
            setStudentSubmissions(prev => ({
              ...prev,
              [recordingClassAssignmentId!]: classSubmissions,
            }));

            setShowRecordingModal(false);
            setRecordingAssignmentId(null);
            setRecordingClassAssignmentId(null);
          } catch (error) {
            console.error('Error saving submission:', error);
            alert('Failed to save recording. Please try again.');
          }
        }}
      />
      {showExerciseModal && typeof document !== 'undefined' && createPortal(
        <ExerciseCreationModal
          isOpen={showExerciseModal}
          onClose={() => setShowExerciseModal(false)}
          onPrevious={() => setShowExerciseModal(false)}
          onNext={handleExerciseModalNext}
          category={activeCategory as any}
          initialData={exerciseCreationData || ((activeCategory === 'laya' || activeCategory === 'tihai') ? { patternType: 'percussion' } : undefined)}
        />,
        document.body
      )}

      {showCollectionSettingsModal && typeof document !== 'undefined' && createPortal(
        <CollectionSettingsModal
          isOpen={showCollectionSettingsModal}
          onClose={() => setShowCollectionSettingsModal(false)}
          onPrevious={() => {
            setShowCollectionSettingsModal(false);
            setShowExerciseModal(true);
          }}
          onNext={handleCollectionSettingsNext}
          collectionName={exerciseCreationData?.collectionName}
        />,
        document.body
      )}

      {/* Additional Info Modal — hidden for now
      {showAdditionalInfoModal && typeof document !== 'undefined' && createPortal(
        <AdditionalInfoModal
          isOpen={showAdditionalInfoModal}
          onClose={() => setShowAdditionalInfoModal(false)}
          onPrevious={() => {
            setShowAdditionalInfoModal(false);
            setShowCollectionSettingsModal(true);
          }}
          onNext={handleAdditionalInfoNext}
          collectionName={exerciseCreationData?.collectionName}
        />,
        document.body
      )}
      */}

      {showWesternItemModal && typeof document !== 'undefined' && createPortal(
        <WesternItemModal
          open={showWesternItemModal}
          onClose={() => setShowWesternItemModal(false)}
          itemType={westernModalType}
          onSave={async (data) => {
            try {
              const newItemId = await createWesternItem({
                name: data.name,
                description: data.description,
                instrument: data.instrument,
                itemType: westernModalType,
                createdBy: currentUser?.uid,
                notationFiles: data.notationFiles,
              });

              const newItem: WesternItem = {
                id: newItemId,
                name: data.name,
                description: data.description,
                itemType: westernModalType,
                instrument: data.instrument,
                notationFiles: data.notationFiles,
                createdBy: currentUser?.uid,
              };

              if (westernModalType === 'composition') {
                setWesternCompositions(prev => [...prev, newItem]);
              } else {
                setWesternExercises(prev => [...prev, newItem]);
              }

              setShowWesternItemModal(false);
            } catch (err) {
              console.error('Failed to create western item:', err);
              alert('Failed to save. Please try again.');
            }
          }}
        />,
        document.body
      )}
    </>
  );
};

export default Library;
