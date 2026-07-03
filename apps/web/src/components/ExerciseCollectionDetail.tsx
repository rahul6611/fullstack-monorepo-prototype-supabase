import { useRef, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { MdPerson, MdKeyboardArrowDown, MdMusicNote, MdCloudUpload, MdClose } from 'react-icons/md';
import { GoChevronLeft } from 'react-icons/go';
import { FiEdit2 } from 'react-icons/fi';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { ROUTES } from '../utils/routes';
import { libraryData, type ExerciseCollection, type IndividualExercise } from '../utils/libraryData';
import {
  khyalNotationExerciseCollection,
  getCollectionExercises,
  filterExercisesByDifficulty,
  getExerciseDifficultyLevels,
  getIndividualExercise,
  type IndividualKhyalNotationExercise
} from '../utils/khyalNotationExercises';
import type { User } from '../types/user';
import {
  getExerciseCollection,
  getExercisesForCollection,
  updateExerciseCollectionInfo,
  duplicateExerciseCollection,
  type ExerciseCollectionData,
} from '../services/exerciseCollectionService';
import type { ExerciseData } from '../services/exerciseService';
import { handleFileUpload as handleFileUploadService, type UploadProgress, startCamera, createMediaRecorder, startRecording, stopRecording, processRecordingChunks, stopCamera } from '../services/mediaUploadService';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData, hideSystemDefaultItemForUser, unhideSystemDefaultItemForUser } from '../services/userService';
import ShareWithStudentsModal from './ShareWithStudentsModal';
import SkeletonLoader from './SkeletonLoader';
import WeeklyPracticePlanModal from './WeeklyPracticePlanModal';
import { MdMic, MdStop, MdFiberManualRecord } from 'react-icons/md';
import './ExerciseCollectionDetail.css';
import './Library.css';

const ExerciseCollectionDetail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigationConfig = useNavigationConfig();
  const { currentUser } = useAuth();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isInstructor, setIsInstructor] = useState(false);
  const [isStudent, setIsStudent] = useState(false);
  const [userData, setUserData] = useState<User | null>(null);
  const [selectedExerciseForPractice, setSelectedExerciseForPractice] = useState<{ exercise: ExerciseData; order: number } | null>(null);
  const [showPracticeModal, setShowPracticeModal] = useState(false);
  const [practiceRecording, setPracticeRecording] = useState(false);
  const [recordPracticeSession, setRecordPracticeSession] = useState(false);
  const [showWeeklyPlanModal, setShowWeeklyPlanModal] = useState(false);
  const [firebaseCollection, setFirebaseCollection] = useState<ExerciseCollectionData | null>(null);
  const [firebaseExercises, setFirebaseExercises] = useState<Array<{ exercise: ExerciseData; order: number }>>([]);
  const [loadingFirebaseCollection, setLoadingFirebaseCollection] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingHeroImage, setIsEditingHeroImage] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftHeroImage, setDraftHeroImage] = useState('');
  const [savingCollection, setSavingCollection] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [duplicatingSystemCollection, setDuplicatingSystemCollection] = useState(false);
  const [hidingSystemCollection, setHidingSystemCollection] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const suppressNextHeroImageBlurRef = useRef(false);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const recordingChunksRef = useRef<Blob[]>([]);

  const handleStartRecording = async () => {
    try {
      const stream = await startCamera('audio');
      setMediaStream(stream);

      const recorder = createMediaRecorder(
        stream,
        'audio',
        (chunk) => {
          if (chunk.size > 0) {
            recordingChunksRef.current.push(chunk);
          }
        },
        () => {
        }
      );

      setMediaRecorder(recorder);
      recordingChunksRef.current = [];
      startRecording(recorder);
      setIsRecording(true);
    } catch (err) {
      console.error('Failed to start recording:', err);
      alert('Could not start recording. Please check microphone permissions.');
    }
  };

  const handleStopRecording = async () => {
    if (mediaRecorder && isRecording) {
      stopRecording(mediaRecorder);
      setIsRecording(false);

      // Allow time for last chunk
      setTimeout(async () => {
        if (recordingChunksRef.current.length > 0) {
          try {
            const fileName = `practice_${selectedExerciseForPractice?.exercise.title || 'session'}_${Date.now()}.webm`;
            await processRecordingChunks(
              recordingChunksRef.current,
              'audio',
              fileName,
              (progress) => console.log('Upload progress:', progress),
              (url) => {
                console.log('Recording saved:', url);
                alert('Practice session recorded and saved!');
                recordingChunksRef.current = [];
              },
              (err) => {
                console.error('Failed to save recording:', err);
                alert('Failed to save recording.');
              }
            );
          } catch (e) {
            console.error('Error processing recording:', e);
          }
        }
        if (mediaStream) {
          stopCamera(mediaStream);
          setMediaStream(null);
        }
        setMediaRecorder(null);
      }, 500);
    }
  };

  useEffect(() => {
    return () => {
      if (mediaStream) {
        stopCamera(mediaStream);
      }
    };
  }, [mediaStream]);

  const newStructureCollection = khyalNotationExerciseCollection.collection[collectionId || ''];
  const isLibraryView = location.pathname.includes('/library') ||
    location.state?.from?.includes('/library') ||
    document.referrer.includes('/library');
  const isLearningView = location.pathname.includes('/modules') ||
    location.state?.from?.includes('/modules') ||
    document.referrer.includes('/modules');

  const selectedDifficulty = isLearningView
    ? ((location.state?.difficulty as 'basic' | 'intermediate' | 'advanced' | 'all') || 'all')
    : 'all';

  const collection: ExerciseCollection | undefined = libraryData.exerciseCollections.find(
    (coll) => coll.exerciseCollectionId === collectionId
  );

  useEffect(() => {
    const loadFirebaseCollection = async () => {
      if (!collectionId) return;
      if (newStructureCollection || collection) return;

      try {
        setLoadingFirebaseCollection(true);
        const [col, exs] = await Promise.all([
          getExerciseCollection(collectionId),
          getExercisesForCollection(collectionId),
        ]);
        setFirebaseCollection(col);
        setFirebaseExercises(exs);
        if (col) {
          setDraftTitle(col.title || '');
          setDraftHeroImage(col.heroImage || '');
        }
      } catch (err) {
        console.error('Error loading firebase exercise collection:', err);
        setFirebaseCollection(null);
        setFirebaseExercises([]);
      } finally {
        setLoadingFirebaseCollection(false);
      }
    };

    loadFirebaseCollection();
  }, [collectionId, newStructureCollection, collection]);

  useEffect(() => {
    if (!firebaseCollection) return;
    if (!isEditingTitle && !isEditingHeroImage) {
      setDraftTitle(firebaseCollection.title || '');
      setDraftHeroImage(firebaseCollection.heroImage || '');
      setEditError(null);
      setUploadProgress(null);
      setUploading(false);
    }
  }, [firebaseCollection, isEditingTitle, isEditingHeroImage]);

  useEffect(() => {
    const loadUser = async () => {
      if (!currentUser) return;
      try {
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);
        if (data?.accountType === 'Instructor') {
          setIsInstructor(true);
        } else if (data?.accountType === 'Student') {
          setIsStudent(true);
        }
      } catch (err) {
        console.error('Error fetching user data for share button:', err);
      }
    };

    loadUser();
  }, [currentUser]);

  if (loadingFirebaseCollection) {
    return (
      <div className="app-container">
        <aside className="sidebar">
          <div className="sidebar-content">
            <h2 className="sidebar-title">Music App</h2>
            <nav className="sidebar-nav">
              {navigationConfig.map((tab) => {
                const IconComponent = tab.icon;
                return (
                  <button
                    key={tab.id}
                    className={`sidebar-tab ${location.pathname === tab.route ? 'active' : ''}`}
                    onClick={() => navigate(tab.route)}
                  >
                    <IconComponent className="sidebar-icon" />
                    <span className="sidebar-label">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        <main className="main-content">
          <SkeletonLoader type="detail-page" />
        </main>

        <nav className="bottom-nav">
          {navigationConfig.map((tab) => {
            const IconComponent = tab.icon;
            return (
              <button
                key={tab.id}
                className={`bottom-nav-tab ${location.pathname === tab.route ? 'active' : ''}`}
                onClick={() => navigate(tab.route)}
              >
                <IconComponent className="bottom-nav-icon" />
                <span className="bottom-nav-label">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  if (!collection && !newStructureCollection && !firebaseCollection) {
    return (
      <div className="app-container">
        <aside className="sidebar">
          <div className="sidebar-content">
            <h2 className="sidebar-title">Music App</h2>
            <nav className="sidebar-nav">
              {navigationConfig.map((tab) => {
                const IconComponent = tab.icon;
                return (
                  <button
                    key={tab.id}
                    className={`sidebar-tab ${location.pathname === tab.route ? 'active' : ''}`}
                    onClick={() => navigate(tab.route)}
                  >
                    <IconComponent className="sidebar-icon" />
                    <span className="sidebar-label">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        <main className="main-content">
          <header className="library-header">
            <div className="header-left">
              <h1 className="library-title">Collection Not Found</h1>
            </div>
          </header>
          <div className="page-container">
            <p>The requested collection could not be found.</p>
            <button
              onClick={() => {
                const category = location.state?.category || 'exercises';
                navigate(`${ROUTES.LIBRARY}/${category}`);
              }}
              className="back-button"
              type="button"
              aria-label="Back to library"
            >
              <GoChevronLeft />
            </button>
          </div>
        </main>

        <nav className="bottom-nav">
          {navigationConfig.map((tab) => {
            const IconComponent = tab.icon;
            return (
              <button
                key={tab.id}
                className={`bottom-nav-tab ${location.pathname === tab.route ? 'active' : ''}`}
                onClick={() => navigate(tab.route)}
              >
                <IconComponent className="bottom-nav-icon" />
                <span className="bottom-nav-label">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  const resolvedTitle =
    newStructureCollection?.title ||
    firebaseCollection?.title ||
    collection?.exerciseCollectionLabel ||
    'Collection';

  const resolvedHeroImage =
    newStructureCollection?.heroImage ||
    firebaseCollection?.heroImage ||
    collection?.exerciseCollectionImage ||
    '';

  const isSystemDefaultFirebaseCollection = Boolean(firebaseCollection?.isSystemDefault);
  const canEditFirebaseCollection = Boolean(
    firebaseCollection && isInstructor && currentUser && collectionId && !isSystemDefaultFirebaseCollection,
  );
  const isHiddenForUser = Boolean(
    isInstructor &&
    isSystemDefaultFirebaseCollection &&
    collectionId &&
    (userData?.hiddenSystemDefaults?.exerciseCollection || []).includes(collectionId),
  );

  const handleDuplicateSystemCollection = async () => {
    if (!collectionId || !currentUser) return;
    try {
      setDuplicatingSystemCollection(true);
      const newId = await duplicateExerciseCollection(collectionId, currentUser.uid);
      navigate(ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', newId), {
        replace: true,
        state: location.state,
      });
      alert('Duplicated to your library. You can edit this copy.');
    } catch (e) {
      console.error('Error duplicating system collection:', e);
      alert('Failed to duplicate. Please try again.');
    } finally {
      setDuplicatingSystemCollection(false);
    }
  };

  const handleHideSystemCollection = async () => {
    if (!collectionId || !currentUser) return;
    try {
      setHidingSystemCollection(true);
      await hideSystemDefaultItemForUser(currentUser.uid, 'exerciseCollection', collectionId);
      setUserData((prev) => {
        if (!prev) return prev;
        const existing = prev.hiddenSystemDefaults?.exerciseCollection || [];
        if (existing.includes(collectionId)) return prev;
        return {
          ...prev,
          hiddenSystemDefaults: {
            ...(prev.hiddenSystemDefaults || {}),
            exerciseCollection: [...existing, collectionId],
          },
        };
      });
      const category = location.state?.category || 'exercises';
      navigate(`${ROUTES.LIBRARY}/${category}`);
    } catch (e) {
      console.error('Error hiding system collection:', e);
      alert('Failed to hide. Please try again.');
    } finally {
      setHidingSystemCollection(false);
    }
  };

  const handleUnhideSystemCollection = async () => {
    if (!collectionId || !currentUser) return;
    try {
      setHidingSystemCollection(true);
      await unhideSystemDefaultItemForUser(currentUser.uid, 'exerciseCollection', collectionId);
      setUserData((prev) => {
        if (!prev) return prev;
        const existing = prev.hiddenSystemDefaults?.exerciseCollection || [];
        return {
          ...prev,
          hiddenSystemDefaults: {
            ...(prev.hiddenSystemDefaults || {}),
            exerciseCollection: existing.filter((x) => x !== collectionId),
          },
        };
      });
      alert('Unhidden. This system collection will appear in your Library again.');
    } catch (e) {
      console.error('Error unhiding system collection:', e);
      alert('Failed to unhide. Please try again.');
    } finally {
      setHidingSystemCollection(false);
    }
  };

  const cancelEditTitle = () => {
    setIsEditingTitle(false);
    setDraftTitle(firebaseCollection?.title || '');
    setEditError(null);
  };

  const saveTitle = async (nextTitle: string) => {
    if (!collectionId || !firebaseCollection) return;
    const trimmed = nextTitle.trim();
    if (!trimmed) return;
    if (trimmed === (firebaseCollection.title || '').trim()) {
      setIsEditingTitle(false);
      return;
    }
    setSavingCollection(true);
    setEditError(null);
    try {
      await updateExerciseCollectionInfo(collectionId, { title: trimmed });
      setFirebaseCollection((prev) => (prev ? { ...prev, title: trimmed } : prev));
      setIsEditingTitle(false);
    } catch (e) {
      console.error('Error updating exercise collection title:', e);
      setEditError('Failed to update title. Please try again.');
    } finally {
      setSavingCollection(false);
    }
  };

  const cancelEditHeroImage = () => {
    setIsEditingHeroImage(false);
    setDraftHeroImage(firebaseCollection?.heroImage || '');
    setEditError(null);
    setUploadProgress(null);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const saveHeroImage = async (nextUrl: string) => {
    if (!collectionId || !firebaseCollection) return;
    const trimmed = nextUrl.trim();
    if (trimmed === (firebaseCollection.heroImage || '').trim()) {
      setIsEditingHeroImage(false);
      return;
    }
    setSavingCollection(true);
    setEditError(null);
    try {
      await updateExerciseCollectionInfo(collectionId, { heroImage: trimmed });
      setFirebaseCollection((prev) => (prev ? { ...prev, heroImage: trimmed } : prev));
      setIsEditingHeroImage(false);
    } catch (e) {
      console.error('Error updating exercise collection hero image:', e);
      setEditError('Failed to update image. Please try again.');
    } finally {
      setSavingCollection(false);
    }
  };

  const category = firebaseCollection?.category || 'exercises';
  const isLaya = category === 'laya';
  const isTihai = category === 'tihai';
  const itemLabel = isLaya ? t('library.laya') : isTihai ? t('library.tihai') : t('exerciseCollection.exercises');
  const singleItemLabel = isLaya ? t('addRaag.laya') : isTihai ? t('addRaag.tihai') : t('students.exercise');

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-content">
          <h2 className="sidebar-title">Music App</h2>
          <nav className="sidebar-nav">
            {navigationConfig.map((tab) => {
              const IconComponent = tab.icon;
              return (
                <button
                  key={tab.id}
                  className={`sidebar-tab ${location.pathname === tab.route ? 'active' : ''}`}
                  onClick={() => navigate(tab.route)}
                >
                  <IconComponent className="sidebar-icon" />
                  <span className="sidebar-label">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      <main className="main-content">
        <header className="library-header">
          <div className="header-left">
            <button
              onClick={() => {
                const source = location.state?.from;
                if (source) {
                  navigate(source);
                } else {
                  const referrer = document.referrer;
                  const category = location.state?.category || 'exercises';
                  if (referrer.includes('/exercise/') || referrer.includes('/raag/')) {
                    navigate(`${ROUTES.LIBRARY}/${category}`);
                  } else if (window.history.length > 1) {
                    navigate(-1);
                  } else {
                    navigate(`${ROUTES.LIBRARY}/${category}`);
                  }
                }
              }}
              className="back-button"
              type="button"
              aria-label="Go back"
            >
              <GoChevronLeft />
            </button>
            <div className="collection-title-row">
              {canEditFirebaseCollection && isEditingTitle ? (
                <div className="collection-title-edit">
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onBlur={() => saveTitle(draftTitle)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        saveTitle(draftTitle);
                      } else if (e.key === 'Escape') {
                        cancelEditTitle();
                      }
                    }}
                    className="collection-title-input"
                    disabled={savingCollection || uploading}
                    autoFocus
                  />
                  <div className="collection-title-edit-hints">
                    <span>Press Enter to save, Esc to cancel</span>
                  </div>
                </div>
              ) : (
                <>
                  <h1 className="library-title">{resolvedTitle}</h1>
                  {isSystemDefaultFirebaseCollection && (
                    <span className="system-default-badge">System</span>
                  )}
                  {canEditFirebaseCollection && (
                    <>
                      <button
                        type="button"
                        className="collection-edit-title-btn"
                        onClick={() => {
                          setDraftTitle(firebaseCollection?.title || '');
                          setIsEditingTitle(true);
                          setEditError(null);
                        }}
                        title="Edit title"
                        aria-label="Edit title"
                        disabled={savingCollection || uploading}
                      >
                        <FiEdit2 />
                      </button>
                      <button
                        type="button"
                        className="add-notation-btn"
                        style={{ marginLeft: 8 }}
                        onClick={() => {
                          const route = category === 'laya' 
                            ? ROUTES.LAYA_COLLECTION_DETAIL.replace(':collectionId', collectionId || '')
                            : category === 'tihai'
                              ? ROUTES.TIHAI_COLLECTION_DETAIL.replace(':collectionId', collectionId || '')
                              : ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', collectionId || '');
                          navigate(
                            route,
                            { state: { returnTo: location.pathname } }
                          );
                        }}
                        title={isLaya ? t('exerciseCollection.editLaya') : isTihai ? t('exerciseCollection.editTihai') : t('exerciseCollection.edit')}
                      >
                        {isLaya ? t('exerciseCollection.editLaya') : isTihai ? t('exerciseCollection.editTihai') : t('exerciseCollection.edit')}
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
            <button
              className="add-notation-btn"
              type="button"
              style={{ marginLeft: 'auto' }}
              onClick={() => setShowWeeklyPlanModal(true)}
            >
              📅 Weekly Practice Plan
            </button>
          </div>
        </header>

        {isInstructor && currentUser && firebaseCollection && isSystemDefaultFirebaseCollection && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
            <button
              type="button"
              className="add-notation-btn"
              onClick={handleDuplicateSystemCollection}
              disabled={duplicatingSystemCollection || hidingSystemCollection}
              title="Duplicate to your library (editable)"
            >
              {duplicatingSystemCollection ? 'Duplicating...' : 'Duplicate & Edit'}
            </button>
            <button
              type="button"
              className="add-notation-btn"
              onClick={handleHideSystemCollection}
              disabled={duplicatingSystemCollection || hidingSystemCollection}
              style={{ whiteSpace: 'nowrap', background: '#f8f9fa', color: '#333', border: '1px solid #ddd' }}
              title="Hide this system collection from your library"
            >
              {hidingSystemCollection ? 'Hiding...' : 'Hide'}
            </button>
            {isHiddenForUser && (
              <button
                type="button"
                className="add-notation-btn"
                onClick={handleUnhideSystemCollection}
                disabled={duplicatingSystemCollection || hidingSystemCollection}
                style={{ whiteSpace: 'nowrap', background: '#f0f0f0', color: '#333', border: '1px solid #ddd' }}
                title="Unhide this system collection in your library"
              >
                Unhide
              </button>
            )}
          </div>
        )}

        {(resolvedHeroImage || (canEditFirebaseCollection && firebaseCollection)) && (
          <div className="collection-hero-image">
            {canEditFirebaseCollection && isEditingHeroImage ? (
              <div className="collection-hero-image-edit-container">
                <div className="collection-hero-image-edit-controls">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!file.type.startsWith('image/')) {
                        setEditError('Please select an image file');
                        return;
                      }
                      setUploading(true);
                      setEditError(null);
                      setUploadProgress(null);
                      try {
                        await handleFileUploadService(
                          file,
                          (progress) => setUploadProgress(progress),
                          async (url) => {
                            setDraftHeroImage(url);
                            setUploading(false);
                            setUploadProgress(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                            await saveHeroImage(url);
                          },
                          (err) => {
                            setEditError(`Upload failed: ${err}`);
                            setUploading(false);
                            setUploadProgress(null);
                          },
                        );
                      } catch (err) {
                        console.error('Error uploading image:', err);
                        setEditError('Failed to upload image. Please try again.');
                        setUploading(false);
                        setUploadProgress(null);
                      }
                    }}
                    className="collection-file-input"
                    id="collection-hero-image-upload"
                    disabled={savingCollection || uploading}
                  />
                  <label htmlFor="collection-hero-image-upload" className="collection-upload-button">
                    <MdCloudUpload /> {uploading ? 'Uploading...' : 'Upload Image'}
                  </label>

                  <div className="collection-image-url-input-wrapper">
                    <span className="collection-url-divider">OR</span>
                    <input
                      type="url"
                      placeholder="Enter image URL"
                      className="form-control"
                      value={draftHeroImage}
                      onChange={(e) => setDraftHeroImage(e.target.value)}
                      onBlur={() => {
                        if (suppressNextHeroImageBlurRef.current) {
                          suppressNextHeroImageBlurRef.current = false;
                          return;
                        }
                        if (draftHeroImage.trim()) {
                          saveHeroImage(draftHeroImage.trim());
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                          saveHeroImage(e.currentTarget.value.trim());
                        } else if (e.key === 'Escape') {
                          cancelEditHeroImage();
                        }
                      }}
                      disabled={savingCollection || uploading}
                      autoFocus
                    />
                  </div>

                  {uploadProgress && (
                    <div className="collection-upload-progress-container">
                      <div className="collection-upload-progress-info">
                        <span>{uploadProgress.chunkInfo || uploadProgress.name}</span>
                        <span>{Math.round(uploadProgress.progress)}%</span>
                      </div>
                      <div className="collection-upload-progress-bar-container">
                        <div
                          className={`collection-upload-progress-bar ${uploadProgress.status}`}
                          style={{ width: `${uploadProgress.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    className="collection-cancel-edit-btn"
                    onMouseDown={() => {
                      suppressNextHeroImageBlurRef.current = true;
                    }}
                    onClick={cancelEditHeroImage}
                    disabled={savingCollection || uploading}
                  >
                    Cancel
                  </button>
                </div>

                {(firebaseCollection?.heroImage || '') && (
                  <div className="collection-hero-image-preview">
                    <img src={firebaseCollection?.heroImage || ''} alt="Current hero image" />
                  </div>
                )}
              </div>
            ) : (
              <>
                {resolvedHeroImage ? (
                  <img
                    src={resolvedHeroImage}
                    alt={resolvedTitle}
                    onError={(e) => {
                      console.error('Failed to load collection image:', resolvedHeroImage);
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="collection-hero-placeholder">No image available</div>
                )}

                {canEditFirebaseCollection && (
                  <button
                    type="button"
                    className="collection-edit-hero-image-btn"
                    onClick={() => {
                      setDraftHeroImage(firebaseCollection?.heroImage || '');
                      setIsEditingHeroImage(true);
                      setEditError(null);
                      setUploadProgress(null);
                      setUploading(false);
                    }}
                    title="Edit hero image"
                    aria-label="Edit hero image"
                    disabled={savingCollection || uploading}
                  >
                    <FiEdit2 />
                  </button>
                )}
              </>
            )}
          </div>
        )}


        {newStructureCollection ? (
          <>
            <div className="collection-meta-row">
              <div className="collection-meta-content">
                {newStructureCollection.description && (
                  <div className="collection-description">
                    <p>{newStructureCollection.description}</p>
                  </div>
                )}
              </div>

              {isInstructor && currentUser && collectionId && (
                <div className="collection-meta-actions">
                  <button
                    onClick={() => setIsShareModalOpen(true)}
                    className="add-notation-btn"
                    type="button"
                  >
                    Share with students
                  </button>
                </div>
              )}
            </div>

            <div className="exercise-list">
              <div className="exercise-section">
                {(() => {
                  const allExercises = getCollectionExercises(collectionId || '');
                  const exercisesToShow = isLibraryView
                    ? allExercises
                    : filterExercisesByDifficulty(allExercises, selectedDifficulty);

                  return (
                    <>
                      <h3 className="section-title">Exercises ({exercisesToShow.length})</h3>
                      <div className="exercise-cards-container">
                        {exercisesToShow.map(({ uuid, exercise, order }) => {
                          const difficultyLevels = getExerciseDifficultyLevels(uuid);
                          const individualExercise = getIndividualExercise(uuid);
                          const isRaag = individualExercise?.isRaag || exercise?.isRaag;
                          const route = isRaag
                            ? ROUTES.RAAG_DETAIL.replace(':id', uuid)
                            : ROUTES.EXERCISE_DETAIL.replace(':id', uuid);
                          return (
                            <div
                              key={uuid}
                              className="exercise-card"
                              onClick={() => {
                                if (isStudent) {
                                  setSelectedExerciseForPractice({ exercise: { ...exercise, id: uuid }, order });
                                  setShowPracticeModal(true);
                                } else {
                                  navigate(route, {
                                    state: {
                                      from: location.state?.from || location.pathname,
                                      exerciseData: exercise,
                                      collectionId: collectionId,
                                      category: location.state?.category
                                    }
                                  });
                                }
                              }}
                            >
                              <div className="exercise-content">
                                <h4 className="exercise-title">
                                  {exercise.title}
                                </h4>
                                <p className="exercise-description">
                                  Exercise {order} of {allExercises.length} from {newStructureCollection.title}
                                </p>
                                <div className="difficulty-levels" style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                  {difficultyLevels.map((level) => (
                                    <span
                                      key={level}
                                      className={`difficulty-badge difficulty-${level}`}
                                      style={{
                                        padding: '4px 8px',
                                        borderRadius: '12px',
                                        fontSize: '11px',
                                        fontWeight: 600,
                                        textTransform: 'uppercase',
                                        backgroundColor:
                                          level === 'basic' ? '#e8f5e9' :
                                            level === 'intermediate' ? '#fff3e0' :
                                              '#ffebee',
                                        color:
                                          level === 'basic' ? '#2e7d32' :
                                            level === 'intermediate' ? '#e65100' :
                                              '#c62828'
                                      }}
                                    >
                                      {level}
                                    </span>
                                  ))}
                                </div>
                                {exercise.difficultyLevels.basic && (
                                  <div style={{ marginTop: '4px', fontSize: '12px', color: '#666' }}>
                                    Basic: {exercise.difficultyLevels.basic.join(', ')}
                                  </div>
                                )}
                                {exercise.difficultyLevels.intermediate && (
                                  <div style={{ marginTop: '4px', fontSize: '12px', color: '#666' }}>
                                    Intermediate: {exercise.difficultyLevels.intermediate.join(', ')}
                                  </div>
                                )}
                                {exercise.difficultyLevels.advanced && (
                                  <div style={{ marginTop: '4px', fontSize: '12px', color: '#666' }}>
                                    Advanced: {exercise.difficultyLevels.advanced.join(', ')}
                                  </div>
                                )}
                              </div>
                              <div className="exercise-icon">
                                <MdMusicNote />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </>
        ) : firebaseCollection ? (
          <>
            <div className="collection-meta-row">
              <div className="collection-meta-content">
                {editError && (
                  <div className="error-message" style={{ marginBottom: 12 }}>
                    {editError}
                  </div>
                )}

                {firebaseCollection.description && (
                  <div className="collection-description">
                    <p>{firebaseCollection.description}</p>
                  </div>
                )}
              </div>

              {isInstructor && currentUser && collectionId && (
                <div className="collection-meta-actions">
                  <button onClick={() => setIsShareModalOpen(true)} className="add-notation-btn" type="button">
                    Share with students
                  </button>
                </div>
              )}
            </div>

            <div className="exercise-list">
              <div className="exercise-section">
                <h3 className="section-title">{itemLabel} ({firebaseExercises.length})</h3>
                <div className="exercise-cards-container">
                  {firebaseExercises.map(({ exercise, order }) => (
                    <div
                      key={exercise.id}
                      className="exercise-card"
                      onClick={() => {
                        if (isStudent) {
                          setSelectedExerciseForPractice({ exercise, order });
                          setShowPracticeModal(true);
                        } else {
                          navigate(ROUTES.EXERCISE_DETAIL.replace(':id', exercise.id), {
                            state: {
                              from: location.state?.from || location.pathname,
                              collectionId,
                              exerciseData: exercise,
                              category: location.state?.category,
                            },
                          });
                        }
                      }}
                    >
                      <div className="exercise-content">
                        <h4 className="exercise-title">{exercise.title}</h4>
                        <p className="exercise-description">
                          {t('exerciseCollection.itemDescription', { 
                            type: singleItemLabel, 
                            current: order, 
                            total: firebaseExercises.length, 
                            collection: firebaseCollection.title 
                          })}
                        </p>
                        <span className="exercise-count">{firebaseExercises.length} {itemLabel.toLowerCase()}</span>
                      </div>
                      <div className="exercise-icon">
                        <MdMusicNote />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : collection ? (
          <>
            {collection.exerciseCollectionDescription && (
              <div className="collection-description">
                <p>{collection.exerciseCollectionDescription}</p>
              </div>
            )}

            <div className="exercise-list">
              <div className="exercise-section">
                <h3 className="section-title">Exercises ({collection.exerciseIds.length})</h3>
                <div className="exercise-cards-container">
                  {collection.exerciseIds.map((exerciseId, index) => {
                    const individualExercise: IndividualExercise | undefined = libraryData.individualExercises.find(
                      (ex) => ex.individualExerciseId === exerciseId
                    );
                    const isRaagCollection = collection.exerciseCollectionTypeOfMusicSubStyle.includes('Raag');
                    const route = isRaagCollection
                      ? ROUTES.RAAG_DETAIL.replace(':id', exerciseId)
                      : ROUTES.EXERCISE_DETAIL.replace(':id', exerciseId);
                    return (
                      <div
                        key={exerciseId}
                        className="exercise-card"
                        onClick={() => {
                          if (isStudent) {
                            const mockExercise: ExerciseData = {
                              id: exerciseId,
                              title: individualExercise?.individualExerciseLabel || exerciseId,
                              description: '',
                              heroImage: '',
                              difficultyLevels: {},
                              isRaag: false,
                            };
                            setSelectedExerciseForPractice({ exercise: mockExercise, order: index + 1 });
                            setShowPracticeModal(true);
                          } else {
                            navigate(route, {
                              state: {
                                from: location.state?.from || location.pathname,
                                category: location.state?.category
                              }
                            });
                          }
                        }}
                      >
                        <div className="exercise-content">
                          <h4 className="exercise-title">
                            {individualExercise?.individualExerciseLabel || exerciseId}
                          </h4>
                          <p className="exercise-description">
                            Exercise {index + 1} of {collection.exerciseIds.length} from {collection.exerciseCollectionLabel}
                          </p>
                          <span className="exercise-count">{collection.exerciseIds.length} exercises</span>
                        </div>
                        <div className="exercise-icon">
                          <MdMusicNote />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </main>

      <nav className="bottom-nav">
        {navigationConfig.map((tab) => {
          const IconComponent = tab.icon;
          return (
            <button
              key={tab.id}
              className={`bottom-nav-tab ${location.pathname === tab.route ? 'active' : ''}`}
              onClick={() => navigate(tab.route)}
            >
              <IconComponent className="bottom-nav-icon" />
              <span className="bottom-nav-label">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {isInstructor && currentUser && collectionId && (
        <ShareWithStudentsModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          instructorId={currentUser.uid}
          itemType="exerciseCollection"
          itemId={collectionId}
          itemTitle={
            newStructureCollection?.title ||
            firebaseCollection?.title ||
            collection?.exerciseCollectionLabel ||
            'Collection'
          }
        />
      )}

      {/* Practice Modal for Students */}
      {isStudent && showPracticeModal && selectedExerciseForPractice && (
        <div
          className="practice-modal-overlay"
          onClick={() => {
            setShowPracticeModal(false);
            setPracticeRecording(false);
            setRecordPracticeSession(false);
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            backdropFilter: 'blur(4px)'
          }}
        >
          <div
            className="practice-modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'white',
              borderRadius: '16px',
              padding: '24px',
              maxWidth: '600px',
              width: '90%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600 }}>
                {selectedExerciseForPractice.exercise.title}
              </h2>
              <button
                onClick={() => {
                  setShowPracticeModal(false);
                  setPracticeRecording(false);
                  setRecordPracticeSession(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  color: '#666',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <MdClose />
              </button>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <p style={{ margin: '8px 0', color: '#666' }}>
                Exercise {selectedExerciseForPractice.order} of {firebaseExercises.length || 1}
              </p>
              {selectedExerciseForPractice.exercise.description && (
                <p style={{ margin: '8px 0', color: '#333' }}>
                  {selectedExerciseForPractice.exercise.description}
                </p>
              )}
              {(selectedExerciseForPractice.exercise as any).practiceAmountType &&
                (selectedExerciseForPractice.exercise as any).practiceAmountType !== 'none' && (
                  <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f3f4f6', borderRadius: '8px' }}>
                    <strong>Practice Goal: </strong>
                    {(selectedExerciseForPractice.exercise as any).practiceAmountType === 'time'
                      ? `${Array.isArray((selectedExerciseForPractice.exercise as any).practiceAmountValue) ? (selectedExerciseForPractice.exercise as any).practiceAmountValue.join(', ') : ((selectedExerciseForPractice.exercise as any).practiceAmountValue || '')}`
                      : `${Array.isArray((selectedExerciseForPractice.exercise as any).practiceAmountValue) ? (selectedExerciseForPractice.exercise as any).practiceAmountValue.join(', ') : ((selectedExerciseForPractice.exercise as any).practiceAmountValue || '')} repetitions`}
                  </div>
                )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <button
                onClick={() => {
                  if (practiceRecording) {
                    if (isRecording) {
                      mediaRecorder?.stop();
                      stopRecording(mediaRecorder);
                      setIsRecording(false);
                      if (mediaStream) stopCamera(mediaStream);
                      setMediaStream(null);
                      setMediaRecorder(null);
                    }
                    setPracticeRecording(false);
                  } else {
                    setPracticeRecording(true);
                  }
                }}
                style={{
                  padding: '12px 24px',
                  backgroundColor: practiceRecording ? '#dc2626' : '#1a1a1a',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'background-color 0.2s'
                }}
              >
                {practiceRecording ? 'Stop Tracking' : 'Track Practice'}
              </button>

              {practiceRecording && (
                <div style={{ marginTop: '16px', padding: '16px', backgroundColor: '#f3f4f6', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {!isRecording ? (
                    <>
                      <p style={{ margin: 0, fontWeight: 500, color: '#333' }}>Do you want to record this practice?</p>
                      <button
                        onClick={handleStartRecording}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          padding: '10px 16px',
                          backgroundColor: 'white',
                          border: '1px solid #ddd',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontWeight: 500
                        }}
                      >
                        <MdMic size={20} color="#dc2626" />
                        Start Recording
                      </button>
                    </>
                  ) : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <MdFiberManualRecord size={16} color="#dc2626" className="blink" />
                        <p style={{ margin: 0, fontWeight: 600, color: '#dc2626' }}>Recording in progress...</p>
                      </div>
                      <button
                        onClick={handleStopRecording}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          padding: '10px 16px',
                          backgroundColor: '#fee2e2',
                          border: '1px solid #fca5a5',
                          color: '#dc2626',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontWeight: 500,
                          marginTop: '4px'
                        }}
                      >
                        <MdStop size={20} />
                        Stop Recording
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Weekly Practice Plan Modal */}
      <WeeklyPracticePlanModal
        isOpen={showWeeklyPlanModal}
        onClose={() => setShowWeeklyPlanModal(false)}
        onSave={(parts) => {
          console.log('Saved weekly practice plan:', parts);
          setShowWeeklyPlanModal(false);
          alert('Weekly practice plan saved!');
        }}
      />
    </div>
  );
};

export default ExerciseCollectionDetail;

