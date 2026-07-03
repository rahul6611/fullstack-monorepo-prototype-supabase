import React, { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { GoChevronLeft } from 'react-icons/go';
import { MdAdd, MdSettings, MdMoreHoriz, MdContentCopy, MdVideocam, MdAudiotrack, MdImage, MdCloudUpload, MdClose, MdStop, MdShare, MdDelete, MdMic, MdFiberManualRecord, MdDragIndicator, MdDownload } from 'react-icons/md';
import { FiPlay, FiPlus, FiChevronDown, FiEdit2, FiTrash2, FiFileText } from 'react-icons/fi';
import { downloadFile } from '../utils/downloadHelper';
import { extractYouTubeId } from '../services/raagService';
import {
  handleFileUpload as handleFileUploadService,
  startCamera as startCameraService,
  stopCamera as stopCameraService,
  startChunkedRecording,
  stopRecording as stopRecordingService,
  createRecordingFileName,
  type MediaType,
  startCamera,
  createMediaRecorder,
  startRecording,
  stopRecording,
  processRecordingChunks,
  stopCamera,
  processRecordingChunksCloudinaryOnly,
  handleFileUploadCloudinaryOnly,
} from '../services/mediaUploadService';
import PdfViewer from './PdfViewer';
import VideoPlayer from './VideoPlayer';
import { MediaLoopToggle } from './MediaLoopToggle';
import { buildYoutubeEmbedSrc } from '../utils/youtubeEmbed';
import { getSocialTypeLabel, parseSocialVideo, type SocialVideoType } from '../utils/socialEmbed';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData } from '../services/userService';
import type { StudentUser, User } from '../types/user';
import EditAccessModal from './EditAccessModal';
import { v4 as uuidv4 } from 'uuid';
import { ROUTES } from '../utils/routes';
import {
  getExerciseCollection,
  updateExerciseCollectionInfo,
  updateExerciseCollectionExercises,
  deleteExerciseCollection,
  type CollectionExerciseItem,
} from '../services/exerciseCollectionService';
import ShareWithStudentsModal from './ShareWithStudentsModal';
import NewExerciseModal from './NewExerciseModal';
import ExerciseCreationModal from './ExerciseCreationModal';
import ExerciseNotesDisplay from './ExerciseNotesDisplay';
import CollectionSettingsModal from './CollectionSettingsModal';
import AdditionalInfoModal from './AdditionalInfoModal';
import SkeletonLoader from './SkeletonLoader';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import WeeklyPracticePlanModal from './WeeklyPracticePlanModal';
import './AddExerciseCollection.css';
import './RaagDetailEnhanced.css';





type EditStep = null | 'exercise' | 'collection' | 'additional';

interface CollectionData {
  collectionName: string;
  patternType: string; // 'music' | 'percussion'
  creationMode: 'different' | 'anchored';
  beatsPerCycle: string;
  beatsBreakdown: string;
  hasStroke: boolean;
  patternInput: string[];
  levels: Array<{
    id: string;
    name: string;
    patternType: string;
    bpmVariants: string[];
    laya: string[];
    raag: string;
    practiceAmountType?: 'time' | 'repetitions' | 'none';
    practiceAmountValue?: string | string[];
  }>;
  additionalNotes: string;
  images?: Array<{ url: string; fileName: string }>;
  heroImage?: string;
  category?: 'exercises' | 'laya' | 'tihai';
}

const AddExerciseCollection: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { collectionId: collectionIdFromParams } = useParams<{ collectionId: string }>();
  const collectionIdFromState = location.state?.collectionId as string | undefined;
  const initialDataFromState = location.state?.initialData as CollectionData | undefined;

  // collectionId: from URL (edit route) or state (create flow)
  const collectionIdFromRoute = collectionIdFromParams ?? collectionIdFromState;

  const [collectionId, setCollectionId] = useState<string | null>(collectionIdFromRoute ?? null);
  const [data, setData] = useState<CollectionData | null>(initialDataFromState ?? null);
  const [showNewExerciseModal, setShowNewExerciseModal] = useState(false);
  const [addedExercises, setAddedExercises] = useState<any[]>([]);
  const [editStep, setEditStep] = useState<EditStep>(null);
  const [loading, setLoading] = useState(!!collectionIdFromRoute);
  const [saving, setSaving] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showAddMediaModal, setShowAddMediaModal] = useState(false);
  const [selectedExerciseForMedia, setSelectedExerciseForMedia] = useState<any | null>(null);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [viewingMedia, setViewingMedia] = useState<any | null>(null);
  const [exerciseMediaPreviewLoop, setExerciseMediaPreviewLoop] = useState(false);
  const { currentUser } = useAuth();
  const [userData, setUserData] = useState<User | null>(null);
  const [editAccessModalOpen, setEditAccessModalOpen] = useState(false);
  const isStudent = userData?.accountType === 'Student';
  const isInstructor = userData?.accountType === 'Instructor';

  const hasStudentEditAccess = Boolean(
    isStudent &&
    collectionId &&
    userData &&
    ((userData as StudentUser).sharedItems || []).some(
      (item) =>
        item.itemType === 'exerciseCollection' &&
        item.itemId === collectionId &&
        item.hasEditAccess === true
    )
  );

  const canEditCollection = isInstructor || hasStudentEditAccess;

  useEffect(() => {
    const loadUserData = async () => {
      if (currentUser) {
        const user = await fetchUserData(currentUser.uid);
        setUserData(user);
      }
    };
    loadUserData();
  }, [currentUser]);

  useEffect(() => {
    setExerciseMediaPreviewLoop(false);
  }, [viewingMedia?.id]);

  const [addMediaForm, setAddMediaForm] = useState<{
    type: 'link' | 'audio' | 'video' | 'image';
    url: string;
    title: string;
    notes: string;
    fileResult: { url: string; fileName: string } | null;
    fileUploading: boolean;
  }>({ type: 'link', url: '', title: '', notes: '', fileResult: null, fileUploading: false });
  const isSocialType = (type: string): type is SocialVideoType =>
    type === 'youtube' || type === 'facebook' || type === 'instagram' || type === 'tiktok';
  const isLinkType = (type: string): type is 'link' => type === 'link';
  const addMediaFileInputRef = useRef<HTMLInputElement>(null);
  const addMediaVideoPreviewRef = useRef<HTMLVideoElement>(null);
  const addMediaStreamRef = useRef<MediaStream | null>(null);
  const addMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const addMediaChunksRef = useRef<Blob[]>([]);
  const [addMediaCameraActive, setAddMediaCameraActive] = useState(false);
  const [addMediaIsRecording, setAddMediaIsRecording] = useState(false);
  const [addMediaPermissionsGranted, setAddMediaPermissionsGranted] = useState<{ video: boolean; audio: boolean }>({ video: false, audio: false });
  const [addMediaUploadProgress, setAddMediaUploadProgress] = useState<number>(0);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    exerciseId: string | null;
    exerciseIndex: number;
  }>({ isOpen: false, exerciseId: null, exerciseIndex: -1 });
  const menuRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCollectionDeleteModal, setShowCollectionDeleteModal] = useState(false);
  const [showWeeklyPlanModal, setShowWeeklyPlanModal] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!openMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      let clickedInsideMenu = false;
      menuRefs.current.forEach((menuElement) => {
        if (menuElement && menuElement.contains(target)) {
          clickedInsideMenu = true;
        }
      });
      if (!clickedInsideMenu) {
        setOpenMenuId(null);
      }
    };

    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 10);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openMenuId]);

  // Practice Recording State for Student
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const recordingChunksRef = useRef<Blob[]>([]);
  const [showPracticeModal, setShowPracticeModal] = useState(false);
  const [selectedExerciseForPractice, setSelectedExerciseForPractice] = useState<{ exercise: any; order: number } | null>(null);
  const [practiceRecording, setPracticeRecording] = useState(false);
  const [recordPracticeSession, setRecordPracticeSession] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2 | 4>(1);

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

      setTimeout(async () => {
        if (recordingChunksRef.current.length > 0) {
          try {
            const fileName = `practice_${selectedExerciseForPractice?.exercise.title || 'session'}_${Date.now()}.webm`;
            await processRecordingChunks(
              recordingChunksRef.current,
              'audio',
              fileName,
              (progress) => console.log('Upload progress:', progress), // Could show progress UI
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

  // Load collection from Firebase when we have collectionId (from URL or state)
  useEffect(() => {
    if (!collectionIdFromRoute) {
      if (initialDataFromState) setData(initialDataFromState);
      setLoading(false);
      return;
    }
    setCollectionId(collectionIdFromRoute);
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const col = await getExerciseCollection(collectionIdFromRoute);
        if (cancelled || !col) {
          setLoading(false);
          return;
        }
        setData({
          collectionName: col.title ?? '',
          patternType: (col.patternType as string) ?? 'music',
          creationMode: (col.creationMode as 'different' | 'anchored') ?? 'different',
          beatsPerCycle: col.beatsPerCycle ?? '',
          beatsBreakdown: col.beatsBreakdown ?? '',
          hasStroke: col.hasStroke ?? false,
          patternInput: col.patternInput ?? [],
          levels: (col.levels ?? []).map(l => {
            console.log('Loaded level:', l.id, l.name, l.practiceAmountType, l.practiceAmountValue);
            return {
              id: l.id,
              name: l.name,
              patternType: l.patternType,
              bpmVariants: l.bpmVariants ?? [],
              laya: l.laya ?? [],
              raag: l.raag ?? '',
              practiceAmountType: l.practiceAmountType,
              practiceAmountValue: l.practiceAmountValue,
            }
          }),
          additionalNotes: col.additionalNotes ?? col.description ?? '',
          images: col.images ?? [],
          heroImage: col.heroImage ?? '',
          category: col.category ?? 'exercises',
        });
        const exercises = col.exercises ?? [];
        setAddedExercises(
          exercises.map((ex: CollectionExerciseItem & { media?: any[] }) => ({
            id: ex.id,
            notes: ex.notes ?? [],
            mode: ex.mode ?? 'different',
            title: ex.title,
            description: ex.description,
            difficultyLevels: ex.difficultyLevels,
            media: ex.media ?? [],
            beatsPerCycle: ex.beatsPerCycle,
            generatedNotes: ex.generatedNotes ?? [],
            noteSections: ex.noteSections ?? [],
            beatsBreakdown: ex.beatsBreakdown,
            hasStroke: ex.hasStroke,
            hasBol: ex.hasBol,
            hasPakhawajBol: ex.hasPakhawajBol,
            hasFinger: ex.hasFinger,
            autoGenerate: ex.autoGenerate,
            bolNotes: ex.bolNotes ?? [],
            pakhawajBolNotes: ex.pakhawajBolNotes ?? [],
            strokeNotes: ex.strokeNotes ?? [],

          }))
        );
      } catch (err) {
        console.error('Failed to load collection:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [collectionIdFromRoute, initialDataFromState]);

  const handleBack = () => {
    const returnTo = location.state?.returnTo;
    if (returnTo) {
      navigate(returnTo);
    } else {
      navigate(`${ROUTES.LIBRARY}/exercises`);
    }
  };

  const stripUndefined = <T extends Record<string, any>>(obj: T): T => {
    const out = { ...obj };
    for (const key of Object.keys(out)) {
      if (out[key] === undefined) delete out[key];
    }
    return out;
  };

  const persistExercises = async (exercises: any[]) => {
    if (!collectionId) return;
    setSaving(true);
    try {
      const items: (CollectionExerciseItem & { media?: any[] })[] = exercises.map((ex: any, idx: number) =>
        stripUndefined({
          id: ex.id ?? uuidv4(),
          title: ex.title ?? `Exercise ${idx + 1}`,
          description: ex.description ?? '',
          heroImage: '',
          difficultyLevels: ex.difficultyLevels ?? {},
          isRaag: false,
          notes: ex.notes,
          mode: ex.mode,
          media: ex.media ?? [],
          beatsPerCycle: ex.beatsPerCycle,
          generatedNotes: ex.generatedNotes,
          noteSections: ex.noteSections,
          beatsBreakdown: ex.beatsBreakdown,
          hasStroke: ex.hasStroke,
          hasBol: ex.hasBol,
          hasPakhawajBol: ex.hasPakhawajBol,
          bolNotes: ex.bolNotes ?? [],
          pakhawajBolNotes: ex.pakhawajBolNotes ?? [],
          strokeNotes: ex.strokeNotes ?? [],
          hasFinger: ex.hasFinger,
          autoGenerate: ex.autoGenerate,
        })
      );
      await updateExerciseCollectionExercises(collectionId, items);
    } catch (err) {
      console.error('Failed to save exercises:', err);
      alert('Failed to save exercises.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExercise = (exercise: any) => {
    const { images, ...exerciseRest } = exercise;
    const mergeImages = (existing: any[], newImages?: any[]) => {
      const nonImageMedia = (existing || []).filter((m: any) => m.type !== 'image');
      const imageMedia = newImages || [];
      return [...nonImageMedia, ...imageMedia];
    };

    if (editingExerciseId) {
      if (exercise.newCollectionId) {
        // Move exercise to another collection
        const updatedExercise = {
          ...addedExercises.find(ex => ex.id === editingExerciseId),
          ...exerciseRest,
          media: mergeImages(addedExercises.find(ex => ex.id === editingExerciseId)?.media, images),
        };
        delete (updatedExercise as any).newCollectionId;

        moveExerciseToCollection(editingExerciseId, exercise.newCollectionId, updatedExercise);
        
        // Remove from current list
        const next = addedExercises.filter(ex => ex.id !== editingExerciseId);
        setAddedExercises(next);
        setEditingExerciseId(null);
        setShowNewExerciseModal(false);
        if (collectionId) persistExercises(next);
        return;
      }

      const next = addedExercises.map(ex => {
        if (ex.id !== editingExerciseId) return ex;
        return {
          ...ex,
          ...exerciseRest,
          media: mergeImages(ex.media, images),
        };
      });
      setAddedExercises(next);
      setEditingExerciseId(null);
      setShowNewExerciseModal(false);
      if (collectionId) persistExercises(next);
    } else {
      const newEx = {
        ...exerciseRest,
        id: uuidv4(),
        title: exerciseRest.title ?? `Exercise ${addedExercises.length + 1}`,
        difficultyLevels: exerciseRest.difficultyLevels ?? {},
        media: images || [],
      };
      const next = [...addedExercises, newEx];
      setAddedExercises(next);
      setShowNewExerciseModal(false);
      if (collectionId) persistExercises(next);
    }
  };

  const moveExerciseToCollection = async (exerciseId: string, targetColId: string, exerciseData: any) => {
    try {
      const targetCol = await getExerciseCollection(targetColId);
      if (targetCol) {
        const existingExercises = targetCol.exercises || [];
        // Optional: Check if already exists in target
        if (!existingExercises.some(ex => ex.id === exerciseId)) {
          await updateExerciseCollectionExercises(targetColId, [...existingExercises, exerciseData]);
        }
      }
    } catch (err) {
      console.error('Error moving exercise:', err);
    }
  };

  const handleDuplicateExercise = (exercise: any) => {
    const duplicatedExercise = {
      ...exercise,
      id: uuidv4(),
      title: exercise.title ? `${exercise.title} (Copy)` : `Exercise ${addedExercises.length + 1}`,
    };
    const next = [...addedExercises, duplicatedExercise];
    setAddedExercises(next);
    if (collectionId) persistExercises(next);
  };

  const handleEditExercise = (exercise: any) => {
    setEditingExerciseId(exercise.id);
    setOpenMenuId(null);
    setShowNewExerciseModal(true);
  };

  const handleAddMedia = (exercise: any) => {
    setSelectedExerciseForMedia(exercise);
    setOpenMenuId(null);
    setAddMediaForm({ type: 'link', url: '', title: '', notes: '', fileResult: null, fileUploading: false });
    setShowAddMediaModal(true);
  };

  const handleAddMediaFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const t = addMediaForm.type;
    const wantType = t === 'audio' ? 'audio' : t === 'video' ? 'video' : 'image';
    setAddMediaForm(f => ({ ...f, fileUploading: true }));
    try {
      await handleFileUploadService(
        file,
        () => { },
        (url, fileType) => {
          if (wantType === 'video' || wantType === 'audio') {
            cleanupAddMediaCamera();
          }
          setAddMediaForm(f => ({
            ...f,
            fileResult: { url, fileName: file.name },
            fileUploading: false,
            url,
          }));
        },
        (error) => {
          console.error('Upload failed:', error);
          alert(error || 'Failed to upload file. Please try again.');
          setAddMediaForm(f => ({ ...f, fileUploading: false }));
        }
      );
    } catch (err) {
      console.error('Upload failed:', err);
      alert('Failed to upload file. Please try again.');
      setAddMediaForm(f => ({ ...f, fileUploading: false }));
    }
    e.target.value = '';
  };

  const handleSaveMedia = async () => {
    if (addMediaForm.fileUploading) return;
    setAddMediaForm(prev => ({ ...prev, fileUploading: true }));
    try {
      const f = addMediaForm;
      if (isLinkType(f.type)) {
        const parsed = parseSocialVideo(f.url);
        if (!parsed) {
          alert('Please enter a valid YouTube, Facebook, Instagram, or TikTok URL');
          setAddMediaForm(prev => ({ ...prev, fileUploading: false }));
          return;
        }
        if (selectedExerciseForMedia) {
          const media = {
            type: parsed.type,
            url: f.url,
            title: f.title,
            notes: f.notes,
            youtubeId: parsed.type === 'youtube' ? parsed.id : undefined,
          };
          const updatedExercises = addedExercises.map((ex) => {
            if (ex.id === selectedExerciseForMedia.id) {
              return {
                ...ex,
                media: [...(ex.media || []), media],
              };
            }
            return ex;
          });
          setAddedExercises(updatedExercises);
          if (collectionId) await persistExercises(updatedExercises);
        }
      } else {
        if (!f.fileResult) {
          alert('Please upload a file');
          setAddMediaForm(prev => ({ ...prev, fileUploading: false }));
          return;
        }
        if (selectedExerciseForMedia) {
          const media = {
            type: f.type,
            url: f.fileResult.url,
            title: f.title,
            notes: f.notes,
            fileName: f.fileResult.fileName,
          };
          const updatedExercises = addedExercises.map((ex) => {
            if (ex.id === selectedExerciseForMedia.id) {
              return {
                ...ex,
                media: [...(ex.media || []), media],
              };
            }
            return ex;
          });
          setAddedExercises(updatedExercises);
          if (collectionId) await persistExercises(updatedExercises);
        }
      }
      setShowAddMediaModal(false);
      setSelectedExerciseForMedia(null);
      setAddMediaForm({ type: 'link', url: '', title: '', notes: '', fileResult: null, fileUploading: false });
    } catch (error) {
      console.error('Error saving media:', error);
      setAddMediaForm(prev => ({ ...prev, fileUploading: false }));
    }
  };

  const cleanupAddMediaCamera = () => {
    if (addMediaVideoPreviewRef.current) {
      addMediaVideoPreviewRef.current.srcObject = null;
      addMediaVideoPreviewRef.current.pause();
    }
    if (addMediaStreamRef.current) {
      addMediaStreamRef.current.getTracks().forEach(track => track.stop());
      addMediaStreamRef.current = null;
    }
    if (addMediaRecorderRef.current && addMediaRecorderRef.current.state !== 'inactive') {
      try {
        addMediaRecorderRef.current.stop();
      } catch { }
    }
    addMediaRecorderRef.current = null;
    addMediaChunksRef.current = [];
    setAddMediaCameraActive(false);
    setAddMediaIsRecording(false);
  };

  const initiateAddMediaRecordingPermissions = async (type: 'audio' | 'video'): Promise<boolean> => {
    try {
      const videoRef = type === 'video' ? addMediaVideoPreviewRef.current || undefined : undefined;
      const stream = await startCameraService(type as MediaType, videoRef);
      addMediaStreamRef.current = stream;

      if (type === 'video' && addMediaVideoPreviewRef.current && stream) {
        setTimeout(() => {
          if (addMediaVideoPreviewRef.current && stream) {
            addMediaVideoPreviewRef.current.srcObject = stream;
            addMediaVideoPreviewRef.current.muted = true;
            addMediaVideoPreviewRef.current.play().catch(() => { });
          }
        }, 100);
      }

      setAddMediaCameraActive(true);
      setAddMediaPermissionsGranted(prev => ({
        ...prev,
        [type]: true
      }));
      return true;
    } catch (err: any) {
      console.error('Permission request error:', err);
      alert(err.message || `Unable to access ${type}. Please check permissions and ensure you are using HTTPS on iOS.`);
      return false;
    }
  };

  const handleStartAddMediaRecording = async (type: 'audio' | 'video') => {
    if (!addMediaPermissionsGranted[type]) {
      const granted = await initiateAddMediaRecordingPermissions(type);
      if (!granted) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    } else {
      if (!addMediaCameraActive) {
        await initiateAddMediaRecordingPermissions(type);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    try {
      const stream = addMediaStreamRef.current;
      if (!stream) {
        alert('Camera/microphone not available');
        return;
      }

      const recordingId = `addMedia_recording_${Date.now()}`;
      const fileName = createRecordingFileName(type);

      const mediaRecorder = await startChunkedRecording(stream, {
        recordingId,
        fileName,
        mediaType: type,
        onChunkAvailable: (chunk) => {
          addMediaChunksRef.current.push(chunk);
        },
        onProgress: (progress) => {
          setAddMediaUploadProgress(progress.progress);
        },
        onComplete: async (url) => {
          setAddMediaForm(prev => ({
            ...prev,
            fileResult: { url, fileName },
            fileUploading: false
          }));
          setAddMediaUploadProgress(0);
          cleanupAddMediaCamera();
        },
        onError: (error) => {
          console.error('Recording error:', error);
          alert(`Recording failed: ${error}`);
          setAddMediaUploadProgress(0);
          setAddMediaIsRecording(false);
        }
      });

      addMediaRecorderRef.current = mediaRecorder;
      setAddMediaIsRecording(true);
    } catch (err: any) {
      console.error('Recording error:', err);
      alert(err.message || 'Unable to start recording');
    }
  };

  const handleStopAddMediaRecording = () => {
    if (addMediaRecorderRef.current && addMediaIsRecording) {
      stopRecordingService(addMediaRecorderRef.current);
      setAddMediaIsRecording(false);
    }
  };

  const handleAddMediaCancel = () => {
    cleanupAddMediaCamera();
    setAddMediaPermissionsGranted({ video: false, audio: false });
    setAddMediaUploadProgress(0);
    if (addMediaFileInputRef.current) {
      addMediaFileInputRef.current.value = '';
    }
    setShowAddMediaModal(false);
    setSelectedExerciseForMedia(null);
    setAddMediaForm({ type: 'link', url: '', title: '', notes: '', fileResult: null, fileUploading: false });
  };

  // Cleanup camera when modal closes
  useEffect(() => {
    if (!showAddMediaModal) {
      cleanupAddMediaCamera();
      setAddMediaPermissionsGranted({ video: false, audio: false });
      setAddMediaUploadProgress(0);
    }
  }, [showAddMediaModal]);

  const handleDeleteExercise = (exercise: any, index: number) => {
    setDeleteConfirmation({
      isOpen: true,
      exerciseId: exercise.id,
      exerciseIndex: index,
    });
    setOpenMenuId(null);
  };

  const confirmDeleteExercise = () => {
    if (deleteConfirmation.exerciseId) {
      const next = addedExercises.filter(ex => ex.id !== deleteConfirmation.exerciseId);
      setAddedExercises(next);
      if (collectionId) persistExercises(next);
      setDeleteConfirmation({ isOpen: false, exerciseId: null, exerciseIndex: -1 });
    }
  };

  const closeDeleteConfirmation = () => {
    setDeleteConfirmation({ isOpen: false, exerciseId: null, exerciseIndex: -1 });
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', index.toString());
    }
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === index) return;
    setDragOverIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const newExercises = [...addedExercises];
    const draggedItem = newExercises[draggedIndex];
    newExercises.splice(draggedIndex, 1);
    newExercises.splice(index, 0, draggedItem);

    setAddedExercises(newExercises);
    if (collectionId) persistExercises(newExercises);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const persistCollectionInfo = async (updates: {
    collectionName?: string;
    patternType?: string;
    creationMode?: string;
    beatsPerCycle?: string;
    beatsBreakdown?: string;
    hasStroke?: boolean;
    patternInput?: string[];
    levels?: CollectionData['levels'];
    additionalNotes?: string;
    images?: Array<{ url: string; fileName: string }>;
    heroImage?: string;
  }) => {
    if (!collectionId) return;
    setSaving(true);
    try {
      await updateExerciseCollectionInfo(collectionId, {
        title: updates.collectionName,
        description: updates.additionalNotes,
        heroImage: updates.heroImage,
        additionalNotes: updates.additionalNotes,
        patternType: updates.patternType as 'music' | 'percussion' | undefined,
        creationMode: updates.creationMode as 'different' | 'anchored' | undefined,
        beatsPerCycle: updates.beatsPerCycle,
        beatsBreakdown: updates.beatsBreakdown,
        hasStroke: updates.hasStroke,
        patternInput: updates.patternInput,
        images: updates.images,
        levels: updates.levels?.map(l => {
          console.log('Persisting level:', l.id, l.name, l.practiceAmountType, l.practiceAmountValue);
          return {
            id: l.id,
            name: l.name,
            patternType: (l.patternType === 'metronome' || l.patternType === 'tabla' || l.patternType === 'none' ? l.patternType : 'none') as 'metronome' | 'tabla' | 'none',
            bpmVariants: l.bpmVariants ?? [],
            laya: l.laya ?? [],
            raag: l.raag ?? '',
            practiceAmountType: (l.practiceAmountType ?? 'none') as 'time' | 'repetitions' | 'none',
            practiceAmountValue: l.practiceAmountValue ?? [],
          }
        }),
      });
    } catch (err) {
      console.error('Failed to update collection:', err);
      alert('Failed to update collection.');
    } finally {
      setSaving(false);
    }
  };

  const handleShareCollection = () => {
    setOpenMenuId(null);
    setShowShareModal(true);
  };

  const handleDeleteCollection = () => {
    setOpenMenuId(null);
    setShowCollectionDeleteModal(true);
  };

  const handleConfirmDeleteCollection = async () => {
    if (!collectionId) return;
    setSaving(true);
    try {
      await deleteExerciseCollection(collectionId);
      handleBack();
    } catch (err) {
      console.error('Failed to delete collection:', err);
      alert('Failed to delete collection.');
    } finally {
      setSaving(false);
      setShowCollectionDeleteModal(false);
    }
  };

  const collectionName = data?.collectionName || 'Collection 1';
  const levelsCount = data?.levels?.length || 0;
  const exercisesCount = addedExercises.length;

  const category = data?.category || 'exercises';
  const isLaya = category === 'laya';
  const isTihai = category === 'tihai';

  const collectionTypeLabel = isLaya ? t('library.laya') : isTihai ? t('library.tihai') : t('exerciseCollection.exercises');
  const deleteLabel = isLaya ? t('exerciseCollection.deleteLayaCollection') : isTihai ? t('exerciseCollection.deleteTihaiCollection') : t('exerciseCollection.deleteExerciseCollection');
  const addBtnLabel = isLaya ? t('addRaag.addNewLaya') : isTihai ? t('addRaag.addNewTihai') : t('exerciseCollection.addExercise');
  const deleteModalTitle = deleteLabel;

  if (loading) {
    return (
      <div className="add-exercise-collection-container">
        <SkeletonLoader type="exercise-collection-page" />
      </div>
    );
  }

  return (
    <div className="add-exercise-collection-container">
      {isInstructor && currentUser && collectionId && (
        <ShareWithStudentsModal
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
          instructorId={currentUser.uid}
          itemType="exerciseCollection"
          itemId={collectionId}
          itemTitle={collectionName}
        />
      )}

      {isInstructor && currentUser && collectionId && (
        <EditAccessModal
          isOpen={editAccessModalOpen}
          onClose={() => setEditAccessModalOpen(false)}
          instructorId={currentUser.uid}
          itemType="exerciseCollection"
          itemId={collectionId}
          itemTitle={collectionName}
        />
      )}

      <DeleteConfirmationModal
        isOpen={showCollectionDeleteModal}
        onClose={() => setShowCollectionDeleteModal(false)}
        onConfirm={handleConfirmDeleteCollection}
        title={deleteModalTitle}
        message={isLaya ? t('exerciseCollection.deleteLayaConfirm') : isTihai ? t('exerciseCollection.deleteTihaiConfirm') : t('exerciseCollection.deleteExerciseCollectionConfirm')}
        itemName={collectionName}
      />
      {/* Header */}
      <header className="collection-header">
        <div className="header-left-group">
          <button onClick={handleBack} className="back-circle-btn">
            <GoChevronLeft />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 className="collection-page-title">{collectionName}</h1>
            {isInstructor && (
              <div
                className="collection-menu-container"
                ref={(el) => { if (el) menuRefs.current.set('collection-menu', el); }}
                style={{ position: 'relative' }}
              >
                <button
                  className="icon-btn"
                  onClick={() => setOpenMenuId(openMenuId === 'collection-menu' ? null : 'collection-menu')}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '24px',
                    color: '#999',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px',
                    borderRadius: '50%',
                  }}
                >
                  <MdMoreHoriz />
                </button>
                {openMenuId === 'collection-menu' && (
                  <div
                    className="dropdown-menu"
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: '0',
                      background: 'white',
                      borderRadius: '8px',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                      minWidth: '240px',
                      zIndex: 100,
                      overflow: 'hidden',
                      border: '1px solid #e5e7eb',
                      display: 'flex',
                      flexDirection: 'column',
                      marginTop: '4px'
                    }}
                  >
                    <button
                      onClick={handleShareCollection}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        width: '100%',
                        padding: '12px 16px',
                        background: 'none',
                        border: 'none',
                        textAlign: 'left',
                        fontSize: '14px',
                        color: '#333',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <MdShare size={16} /> {t('share.shareWithStudents')}
                    </button>
                    <button
                      onClick={() => {
                        setEditAccessModalOpen(true);
                        setOpenMenuId(null);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        width: '100%',
                        padding: '12px 16px',
                        background: 'none',
                        border: 'none',
                        textAlign: 'left',
                        fontSize: '14px',
                        color: '#333',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f3f4f6'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <FiEdit2 size={16} /> {t('raagDetail.editAccess')}
                    </button>
                    <button
                      onClick={handleDeleteCollection}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        width: '100%',
                        padding: '12px 16px',
                        background: 'none',
                        border: 'none',
                        textAlign: 'left',
                        fontSize: '14px',
                        color: '#dc2626',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fef2f2'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <MdDelete size={16} /> {deleteLabel}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* <button
            className="add-exercise-btn"
            onClick={() => setShowWeeklyPlanModal(true)}
            style={{ background: '#4a7cf7' }}
          >
            📅 Weekly Plan
          </button> */}
          {canEditCollection && (
            <button className="add-exercise-btn" onClick={() => setShowNewExerciseModal(true)}>
              <MdAdd /> {addBtnLabel}
            </button>
          )}
        </div>
      </header >

      {/* Main Content */}
      < div className="collection-content" >
        {/* Sidebar */}
        < aside className="collection-sidebar" >
          <div className="sidebar-stats-card">
            <div className="sidebar-item active">
              <div className="sidebar-icon-container">
                <span className="stat-number">{exercisesCount}</span>
              </div>
              <span>{collectionTypeLabel}</span>
              <span className="pattern-tag" style={{ marginLeft: 'auto' }}>{t('exerciseCollection.pattern')}</span>
            </div>
            {/* <div className="sidebar-item">
              <div className="sidebar-icon-container">
                <span className="stat-number">{levelsCount}</span>
              </div>
              <span>Difficulty levels</span>
            </div> */}
            {canEditCollection && (
              <button
                type="button"
                className="sidebar-item sidebar-item-button"
                onClick={() => data && setEditStep('exercise')}
                disabled={!data}
              >
                <div className="sidebar-icon-container">
                  <MdSettings size={18} style={{ color: '#6b7280' }} />
                </div>
                <span>{t('exerciseCollection.edit')}</span>
              </button>
            )}
          </div>

          {/* {data?.levels && data.levels.some(l => l.raag) && (
            <div style={{ marginTop: '12px' }}>
              <select
                className="raag-filter-select"
                defaultValue=""
                disabled={isStudent}
                style={{ width: '100%' }}
              >
                <option value="" disabled>({t('exerciseCollection.raagName')})</option>
                {data.levels.filter(l => l.raag).map(l => (
                  <option key={l.id} value={l.raag}>{l.raag}</option>
                ))}
              </select>
            </div>
          )} */}

          {
            data?.creationMode === 'anchored' && data.patternInput && (
              <div className="sidebar-anchor-card">
                <span className="anchor-text">
                  {data.patternInput.filter(n => n.trim() !== '').join(' | ')}
                </span>
                <span className="anchor-label">{t('exerciseCollection.anchor')}</span>
              </div>
            )
          }
        </aside >

        <main className="collection-main-area">
          {/* <div className="exercises-filter-bar">
            <div className="filter-left">
              <span className="filter-label">Exercises:</span>
              <span className="pattern-tag">Pattern</span>
            </div>
            <select className="raag-filter-select" defaultValue="" disabled={isStudent}>
              <option value="" disabled>(Raag name)</option>
              {data?.levels?.map(l => l.raag && <option key={l.id} value={l.raag}>{l.raag}</option>)}
            </select>
          </div> */}

          <div className="exercises-list-container">
            {addedExercises.length === 0 ? (
              <div className="empty-exercises-state">
                {isLaya ? t('exerciseCollection.noLayaYet') : isTihai ? t('exerciseCollection.noTihaiYet') : t('exerciseCollection.noExercisesYet')}
              </div>
            ) : (
              <>
                {addedExercises.map((ex, i) => {
                  return (
                    <div
                      key={ex.id ?? i}
                      className={`exercise-card ${draggedIndex === i ? 'dragging' : ''} ${dragOverIndex === i ? 'drag-over' : ''} ${openMenuId === ex.id ? 'menu-open' : ''}`}
                      draggable={canEditCollection}
                      onDragStart={(e) => handleDragStart(e, i)}
                      onDragOver={(e) => handleDragOver(e, i)}
                      onDragEnd={handleDragEnd}
                      onDrop={(e) => handleDrop(e, i)}
                      onClick={() => {
                        setSelectedExerciseForPractice({ exercise: ex, order: i + 1 });
                        setShowPracticeModal(true);
                      }}
                    >
                      <div className="exercise-card-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {canEditCollection && (
                            <div className="exercise-drag-handle">
                              <MdDragIndicator />
                            </div>
                          )}
                          <span className="exercise-index">#{i + 1}</span>
                        </div>
                        <div className="exercise-actions">
                          {canEditCollection && (
                            <>
                              <button
                                className="exercise-copy-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDuplicateExercise(ex);
                                }}
                                title="Duplicate exercise"
                              >
                                <MdContentCopy />
                              </button>
                              <div
                                className="exercise-menu-wrapper"
                                ref={(el) => {
                                  if (el) {
                                    menuRefs.current.set(ex.id, el);
                                  } else {
                                    menuRefs.current.delete(ex.id);
                                  }
                                }}
                              >
                                <button
                                  className="exercise-menu-btn"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(openMenuId === ex.id ? null : ex.id);
                                  }}
                                  title="More options"
                                >
                                  <MdMoreHoriz />
                                </button>
                                {openMenuId === ex.id && (
                                  <div className="exercise-menu-dropdown" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      className="exercise-menu-item"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleEditExercise(ex);
                                      }}
                                    >
                                      {t('exerciseCollection.edit')}
                                    </button>
                                    <button
                                      className="exercise-menu-item"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleAddMedia(ex);
                                      }}
                                    >
                                      {t('exerciseCollection.addMedia')}
                                    </button>
                                    <button
                                      className="exercise-menu-item exercise-menu-item-danger"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteExercise(ex, i);
                                      }}
                                    >
                                      {t('exerciseCollection.delete')}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                      
                      <div className="exercise-notes-container">
                        <ExerciseNotesDisplay ex={ex} data={data} isPreview={true} />

                        {ex.media && ex.media.length > 0 && (
                          <div className="exercise-media-list">
                            {ex.media.map((mediaItem: any, mediaIdx: number) => {
                              const parsedSocial = isSocialType(mediaItem.type)
                                ? parseSocialVideo(mediaItem.url || '', mediaItem.type)
                                : null;
                              const youtubeId = parsedSocial?.type === 'youtube' ? (mediaItem.youtubeId || parsedSocial.id) : null;
                              return (
                                <div
                                  key={mediaIdx}
                                  className="exercise-media-item"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingMedia(mediaItem);
                                  }}
                                  style={{ cursor: 'pointer' }}
                                >
                                  {isSocialType(mediaItem.type) && parsedSocial ? (
                                    <div className="exercise-media-youtube">
                                      <div className="exercise-media-thumbnail">
                                        {parsedSocial.thumbnailUrl ? (
                                          <img
                                            src={parsedSocial.thumbnailUrl}
                                            alt={mediaItem.title || `${getSocialTypeLabel(parsedSocial.type)} video`}
                                            className="exercise-media-thumb-img"
                                            onError={(e) => {
                                              (e.target as HTMLImageElement).style.display = 'none';
                                            }}
                                          />
                                        ) : (
                                          <div className="exercise-media-thumb-img" style={{ background: '#111827', color: '#fff', display: 'grid', placeItems: 'center' }}>
                                            {getSocialTypeLabel(parsedSocial.type)}
                                          </div>
                                        )}
                                        <div className="exercise-media-play-overlay">
                                          <FiPlay className="exercise-media-play-icon" />
                                        </div>
                                      </div>
                                      <div className="exercise-media-info">
                                        <span className="exercise-media-title">
                                          {mediaItem.title || `${getSocialTypeLabel(parsedSocial.type)} Video`}
                                        </span>
                                      </div>
                                    </div>
                                  ) : mediaItem.type === 'video' ? (
                                    <div className="exercise-media-video">
                                      <div className="exercise-media-icon">
                                        <MdVideocam />
                                      </div>
                                      <span className="exercise-media-title">{mediaItem.title || 'Video'}</span>
                                    </div>
                                  ) : mediaItem.type === 'audio' ? (
                                    <div className="exercise-media-audio">
                                      <div className="exercise-media-icon">
                                        <MdAudiotrack />
                                      </div>
                                      <span className="exercise-media-title">{mediaItem.title || 'Audio'}</span>
                                    </div>
                                  ) : mediaItem.type === 'image' ? (
                                    <div className="exercise-media-image">
                                      {mediaItem.url ? (
                                        <img
                                          src={mediaItem.url}
                                          alt={mediaItem.title || 'Image'}
                                          className="exercise-media-img"
                                        />
                                      ) : (
                                        <div className="exercise-media-icon">
                                          <MdImage />
                                        </div>
                                      )}
                                      {mediaItem.title && (
                                        <span className="exercise-media-title">{mediaItem.title}</span>
                                      )}
                                    </div>
                                  ) : mediaItem.type === 'pdf' ? (
                                    <div className="exercise-media-pdf">
                                      <div className="exercise-media-icon">
                                        <FiFileText />
                                      </div>
                                      <span className="exercise-media-title">{mediaItem.title || 'PDF Document'}</span>
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </main>
      </div >

      {showNewExerciseModal && data && (
        <NewExerciseModal
          isOpen={showNewExerciseModal}
          onClose={() => {
            setShowNewExerciseModal(false);
            setEditingExerciseId(null);
          }}
          onSave={handleSaveExercise}
          mode={data.creationMode}
          anchorPattern={data.patternInput}
          anchorBeatsBreakdown={data.beatsBreakdown}
          editExercise={editingExerciseId ? addedExercises.find(ex => ex.id === editingExerciseId) : undefined}
          instructorId={currentUser?.uid}
          currentCollectionId={collectionId}
          category={data.category || 'exercises'}
        />
      )}



      {/* Exercise Detail / Practice Modal */}
      {showPracticeModal && selectedExerciseForPractice && (
        typeof document !== 'undefined'
          ? createPortal(
              <div
                className="practice-modal-overlay"
                onClick={() => {
                  setShowPracticeModal(false);
                  setPracticeRecording(false);
                  setRecordPracticeSession(false);
                  setSpeedMultiplier(1);
                }}
              >
                <div
                  className="practice-modal-content"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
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
                        setSpeedMultiplier(1);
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
                      Exercise {selectedExerciseForPractice.order} of {addedExercises.length}
                    </p>
                    {selectedExerciseForPractice.exercise.description && (
                      <p style={{ margin: '8px 0', color: '#333' }}>
                        {selectedExerciseForPractice.exercise.description}
                      </p>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px', marginTop: '16px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: '#666' }}>Speed:</span>
                      {[1, 2, 4].map((s) => (
                        <label key={s} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '14px', fontWeight: 500 }}>
                          <input
                            type="radio"
                            name="speed"
                            value={s}
                            checked={speedMultiplier === s}
                            onChange={() => setSpeedMultiplier(s as 1 | 2 | 4)}
                            style={{ cursor: 'pointer' }}
                          />
                          {s}X
                        </label>
                      ))}
                    </div>

                    <div style={{
                      marginTop: '16px',
                      padding: '6px',
                      backgroundColor: '#f9fafb',
                      borderRadius: '12px',
                      border: '1px solid #f3f4f6'
                    }}>
                      <ExerciseNotesDisplay ex={selectedExerciseForPractice.exercise} data={data} speed={speedMultiplier} />
                    </div>

                    {(() => {
                      const ex = selectedExerciseForPractice.exercise as any;
                      return (ex.practiceAmountType && ex.practiceAmountType !== 'none') ? (
                        <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f3f4f6', borderRadius: '8px' }}>
                          <strong>Practice Goal: </strong>
                          {ex.practiceAmountType === 'time'
                            ? `${ex.practiceAmountValue || ''}`
                            : `${ex.practiceAmountValue || ''} repetitions`}
                        </div>
                      ) : null;
                    })()}
                  </div>

                  {isStudent && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <button
                  onClick={() => {
                    if (practiceRecording) {
                      if (isRecording) {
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
            )}
                </div>
              </div>,
              document.body,
            )
          : null
      )}
      {
        showAddMediaModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="add-reference-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-media-title"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) handleAddMediaCancel();
            }}
          >
            <div className="add-reference-modal" onMouseDown={(e) => e.stopPropagation()}>
              <header className="add-reference-header">
                <span className="add-reference-header-icon" aria-hidden="true">
                  <FiPlus />
                </span>
                <h2 id="add-media-title" className="add-reference-title">{t('addMedia.title')}</h2>
              </header>

              <div className="add-reference-body">
                {!((addMediaForm.type === 'video' || addMediaForm.type === 'audio') && addMediaForm.fileResult) && (
                  <div className="add-reference-field">
                    <label className="add-reference-label">Media type</label>
                    <div className="add-reference-select-wrap">
                      <select
                        className="add-reference-select"
                        value={addMediaForm.type}
                        onChange={(e) => setAddMediaForm(f => ({ ...f, type: e.target.value as any, fileResult: null }))}
                      >
                        <option value="link">Link (YouTube / Instagram / Facebook / TikTok)</option>
                        <option value="video">Video</option>
                        <option value="audio">Audio</option>
                        <option value="image">Image</option>
                      </select>
                      <FiChevronDown className="add-reference-chevron" aria-hidden="true" />
                    </div>
                  </div>
                )}

                <div className="add-reference-field">
                  <label className="add-reference-label">Title</label>
                  <input
                    type="text"
                    className="add-reference-input"
                    placeholder="Enter title"
                    value={addMediaForm.title}
                    onChange={(e) => setAddMediaForm(f => ({ ...f, title: e.target.value }))}
                  />
                </div>

                {isLinkType(addMediaForm.type) && (
                  <>
                    <div className="add-reference-field">
                      <label className="add-reference-label">Link URL</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Paste YouTube / Instagram / Facebook / TikTok URL"
                        value={addMediaForm.url}
                        onChange={(e) => setAddMediaForm(f => ({ ...f, url: e.target.value }))}
                      />
                    </div>
                    {(() => {
                      const parsed = parseSocialVideo(addMediaForm.url);
                      if (addMediaForm.url.trim() && !parsed) {
                        return (
                          <div className="add-reference-field" style={{ marginBottom: '16px' }}>
                            <div className="youtube-preview-error">Invalid social video URL</div>
                          </div>
                        );
                      }
                      if (parsed) {
                        return (
                          <div className="add-reference-field" style={{ marginBottom: '16px' }}>
                            <div className="youtube-preview-container">
                              <div className="youtube-preview-wrapper">
                                {parsed.type !== 'youtube' ? (
                                  <iframe
                                    src={parsed.embedUrl}
                                    title={`${getSocialTypeLabel(parsed.type)} preview`}
                                    className="youtube-preview-img"
                                    style={{ border: 0 }}
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                  />
                                ) : parsed.thumbnailUrl ? (
                                  <img
                                    src={parsed.thumbnailUrl}
                                    alt="Video thumbnail"
                                    className="youtube-preview-img"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).style.display = 'none';
                                      (e.target as HTMLImageElement).parentElement?.classList.add('error');
                                    }}
                                  />
                                ) : (
                                  <div className="youtube-preview-img" style={{ display: 'grid', placeItems: 'center', background: '#111827', color: '#fff' }}>
                                    {getSocialTypeLabel(parsed.type)}
                                  </div>
                                )}
                                <div className="youtube-play-icon">
                                  <FiPlay />
                                </div>
                              </div>
                              <div className="youtube-preview-info">
                                <span className="youtube-preview-valid">Valid {getSocialTypeLabel(parsed.type)} Link</span>
                              </div>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })()}
                    <div className="add-reference-field">
                      <label className="add-reference-label">Notes</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Notes"
                        value={addMediaForm.notes}
                        onChange={(e) => setAddMediaForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addMediaForm.type === 'video' && (
                  <>
                    {!addMediaForm.fileResult ? (
                      <div className="add-reference-field">
                        <input
                          ref={addMediaFileInputRef}
                          type="file"
                          accept="video/*"
                          onChange={handleAddMediaFileChange}
                          className="add-reference-file-input"
                        />
                        <div
                          className="add-reference-upload-zone"
                          onClick={() => addMediaFileInputRef.current?.click()}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') addMediaFileInputRef.current?.click(); }}
                        >
                          <MdCloudUpload className="add-reference-upload-icon" />
                          <p><span className="add-reference-upload-link">Upload</span> your video or drag & drop here</p>
                        </div>
                        <div className="add-reference-or"><span>Or</span></div>
                        <div className="add-reference-record-zone">
                          {!addMediaCameraActive ? (
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={async () => {
                                if (!addMediaPermissionsGranted.video) {
                                  await initiateAddMediaRecordingPermissions('video');
                                } else {
                                  await handleStartAddMediaRecording('video');
                                }
                              }}
                              onKeyDown={async (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  if (!addMediaPermissionsGranted.video) {
                                    await initiateAddMediaRecordingPermissions('video');
                                  } else {
                                    await handleStartAddMediaRecording('video');
                                  }
                                }
                              }}
                              style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <MdVideocam className="add-reference-record-icon" />
                              <p><span className="add-reference-upload-link">
                                {addMediaPermissionsGranted.video ? 'Start recording' : 'Initiate video recording'}
                              </span></p>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
                              {addMediaVideoPreviewRef.current && (
                                <video
                                  ref={addMediaVideoPreviewRef}
                                  autoPlay
                                  playsInline
                                  muted
                                  style={{ width: '100%', maxHeight: '200px', borderRadius: '8px', background: '#000' }}
                                />
                              )}
                              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                                {addMediaIsRecording ? (
                                  <button onClick={handleStopAddMediaRecording} className="upload-record-btn stop">
                                    <MdStop /> Stop
                                  </button>
                                ) : (
                                  <button onClick={() => handleStartAddMediaRecording('video')} className="upload-record-btn">
                                    <MdVideocam /> Start recording
                                  </button>
                                )}
                                <button onClick={cleanupAddMediaCamera} className="upload-record-btn close">
                                  <MdClose />
                                </button>
                              </div>
                              {addMediaUploadProgress > 0 && (
                                <div style={{ textAlign: 'center', fontSize: '14px', color: '#666' }}>
                                  Uploading: {addMediaUploadProgress}%
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="add-reference-field">
                        <label className="add-reference-label">Preview</label>
                        <VideoPlayer
                          className="add-reference-uploaded-media"
                          src={addMediaForm.fileResult.url}
                          controls
                          playsInline
                        />
                      </div>
                    )}
                    <div className="add-reference-field">
                      <label className="add-reference-label">Notes</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Notes"
                        value={addMediaForm.notes}
                        onChange={(e) => setAddMediaForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addMediaForm.type === 'audio' && (
                  <>
                    {!addMediaForm.fileResult ? (
                      <div className="add-reference-field">
                        <input
                          ref={addMediaFileInputRef}
                          type="file"
                          accept="audio/*"
                          onChange={handleAddMediaFileChange}
                          className="add-reference-file-input"
                        />
                        <div
                          className="add-reference-upload-zone"
                          onClick={() => addMediaFileInputRef.current?.click()}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') addMediaFileInputRef.current?.click(); }}
                        >
                          <MdCloudUpload className="add-reference-upload-icon" />
                          <p><span className="add-reference-upload-link">Upload</span> your audio or drag & drop here</p>
                        </div>
                        <div className="add-reference-or"><span>Or</span></div>
                        <div className="add-reference-record-zone">
                          {!addMediaCameraActive ? (
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={async () => {
                                if (!addMediaPermissionsGranted.audio) {
                                  await initiateAddMediaRecordingPermissions('audio');
                                } else {
                                  await handleStartAddMediaRecording('audio');
                                }
                              }}
                              onKeyDown={async (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  if (!addMediaPermissionsGranted.audio) {
                                    await initiateAddMediaRecordingPermissions('audio');
                                  } else {
                                    await handleStartAddMediaRecording('audio');
                                  }
                                }
                              }}
                              style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
                            >
                              <MdAudiotrack className="add-reference-record-icon" />
                              <p><span className="add-reference-upload-link">
                                {addMediaPermissionsGranted.audio ? 'Start recording' : 'Initiate audio recording'}
                              </span></p>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                              {addMediaIsRecording ? (
                                <button onClick={handleStopAddMediaRecording} className="upload-record-btn stop">
                                  <MdStop /> Stop
                                </button>
                              ) : (
                                <button onClick={() => handleStartAddMediaRecording('audio')} className="upload-record-btn">
                                  <MdAudiotrack /> Start recording
                                </button>
                              )}
                              <button onClick={cleanupAddMediaCamera} className="upload-record-btn close">
                                <MdClose />
                              </button>
                            </div>
                          )}
                          {addMediaUploadProgress > 0 && (
                            <div style={{ textAlign: 'center', fontSize: '14px', color: '#666', marginTop: '8px' }}>
                              Uploading: {addMediaUploadProgress}%
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="add-reference-field">
                        <label className="add-reference-label">Preview</label>
                        <audio
                          className="add-reference-uploaded-media"
                          src={addMediaForm.fileResult.url}
                          controls
                        />
                      </div>
                    )}
                    <div className="add-reference-field">
                      <label className="add-reference-label">Notes</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Notes"
                        value={addMediaForm.notes}
                        onChange={(e) => setAddMediaForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addMediaForm.type === 'image' && (
                  <>
                    <div className="add-reference-field">
                      <input
                        ref={addMediaFileInputRef}
                        type="file"
                        accept="image/*,.webp,image/webp"
                        onChange={handleAddMediaFileChange}
                        className="add-reference-file-input"
                      />
                      <div
                        className="add-reference-upload-zone"
                        onClick={() => addMediaFileInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') addMediaFileInputRef.current?.click(); }}
                      >
                        <MdCloudUpload className="add-reference-upload-icon" />
                        <p><span className="add-reference-upload-link">Upload your image</span> or drag & drop here</p>
                      </div>
                    </div>
                    {addMediaForm.fileResult && (
                      <div className="add-reference-field">
                        <label className="add-reference-label">Preview</label>
                        <img
                          src={addMediaForm.fileResult.url}
                          alt="Preview"
                          className="add-reference-uploaded-media add-reference-uploaded-media--image"
                        />
                      </div>
                    )}
                    <div className="add-reference-field">
                      <label className="add-reference-label">Notes</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Notes"
                        value={addMediaForm.notes}
                        onChange={(e) => setAddMediaForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addMediaForm.fileUploading && <p className="add-reference-uploading">Uploading…</p>}
                {addMediaForm.fileResult && addMediaForm.type === 'image' && (
                  <p className="add-reference-upload-done">File ready: {addMediaForm.fileResult.fileName}</p>
                )}
              </div>

              <footer className="add-reference-footer">
                <button type="button" className="add-reference-btn-cancel" onClick={handleAddMediaCancel} disabled={addMediaForm.fileUploading}>
                  Cancel
                </button>
                <button type="button" className="add-reference-btn-save" onClick={handleSaveMedia} disabled={addMediaForm.fileUploading}>
                  {addMediaForm.fileUploading ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="saving-spinner-small" />
                      Saving...
                    </div>
                  ) : 'Save'}
                </button>
              </footer>
            </div>
          </div>,
          document.body
        )
      }

      {
        editStep === 'exercise' && data && (
          typeof document !== 'undefined' &&
          createPortal(
            <ExerciseCreationModal
              isOpen={true}
              onClose={() => setEditStep(null)}
              onPrevious={() => setEditStep(null)}
              onNext={(exerciseData) => {
                setData(prev => prev ? { ...prev, ...exerciseData } : null);
                setEditStep(null);
                if (collectionId) {
                  persistCollectionInfo({
                    collectionName: exerciseData.collectionName ?? data?.collectionName,
                    patternType: exerciseData.patternType ?? data?.patternType,
                    creationMode: exerciseData.creationMode ?? data?.creationMode,
                    beatsPerCycle: exerciseData.beatsPerCycle ?? data?.beatsPerCycle,
                    beatsBreakdown: exerciseData.beatsBreakdown ?? data?.beatsBreakdown,
                    hasStroke: exerciseData.hasStroke ?? data?.hasStroke,
                    patternInput: exerciseData.patternInput ?? data?.patternInput,
                    images: exerciseData.images ?? data?.images,
                    heroImage: exerciseData.images?.[0]?.url || data?.heroImage,
                  });
                }
              }}
              isEditMode
              initialData={{
                collectionName: data.collectionName,
                patternType: data.patternType as 'music' | 'percussion',
                creationMode: data.creationMode,
                beatsPerCycle: data.beatsPerCycle,
                beatsBreakdown: data.beatsBreakdown,
                hasStroke: data.hasStroke,
                patternInput: data.patternInput,
                images: data.images,
              }}
            />,
            document.body
          )
        )
      }

      {
        editStep === 'collection' && (
          typeof document !== 'undefined' &&
          createPortal(
            <CollectionSettingsModal
              isOpen={true}
              onClose={() => setEditStep(null)}
              onPrevious={() => setEditStep('exercise')}
              initialLevels={data?.levels}
              isEditFlow
              collectionName={data?.collectionName}
              onNext={(settingsData) => {
                setData(prev => prev ? { ...prev, levels: settingsData.levels } : null);
                setEditStep('additional');
                if (collectionId && settingsData.levels) {
                  persistCollectionInfo({ levels: settingsData.levels });
                }
              }}
            />,
            document.body
          )
        )
      }

      {/* Additional Info Modal — hidden for now
      {
        editStep === 'additional' && (
          typeof document !== 'undefined' &&
          createPortal(
            <AdditionalInfoModal
              isOpen={true}
              onClose={() => setEditStep(null)}
              onPrevious={() => setEditStep('collection')}
              initialNotes={data?.additionalNotes ?? ''}
              isEditFlow
              collectionName={data?.collectionName}
              onNext={(infoData) => {
                const next = data ? { ...data, ...infoData } : null;
                setData(next);
                setEditStep(null);
                if (collectionId && next) {
                  persistCollectionInfo({
                    collectionName: next.collectionName,
                    additionalNotes: next.additionalNotes,
                    levels: next.levels,
                  });
                }
              }}
            />,
            document.body
          )
        )
      }
      */}

      {deleteConfirmation.isOpen && typeof document !== 'undefined' &&
        createPortal(
          <DeleteConfirmationModal
            isOpen={deleteConfirmation.isOpen}
            onClose={closeDeleteConfirmation}
            onConfirm={confirmDeleteExercise}
            title="Delete exercise"
            message="Are you sure you want to delete this exercise? This action cannot be undone."
            itemName={`Exercise #${deleteConfirmation.exerciseIndex + 1}`}
          />,
          document.body
        )
      }

      {
        viewingMedia &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="raag-media-preview-overlay"
            onClick={() => setViewingMedia(null)}
            role="dialog"
            aria-modal="true"
          >
            <div className="raag-media-preview-content" onClick={(e) => e.stopPropagation()}>
              <button
                className="raag-media-preview-close"
                onClick={() => setViewingMedia(null)}
                aria-label="Close"
              >
                <MdClose />
              </button>

              <div className="raag-media-preview-header">
                <h2>{viewingMedia.title || 'Media'}</h2>
              </div>

              <div className="raag-media-preview-body">
                {viewingMedia.type === 'youtube' && viewingMedia.youtubeId ? (
                  <div className="raag-media-preview-youtube">
                    <iframe
                      src={buildYoutubeEmbedSrc(viewingMedia.youtubeId, exerciseMediaPreviewLoop)}
                      title={viewingMedia.title || 'YouTube video'}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      frameBorder="0"
                    />
                  </div>
                ) : viewingMedia.type === 'youtube' && viewingMedia.url ? (
                  (() => {
                    const youtubeId = extractYouTubeId(viewingMedia.url);
                    if (youtubeId) {
                      return (
                        <div className="raag-media-preview-youtube">
                          <iframe
                            src={buildYoutubeEmbedSrc(youtubeId, exerciseMediaPreviewLoop)}
                            title={viewingMedia.title || 'YouTube video'}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            frameBorder="0"
                          />
                        </div>
                      );
                    }
                    return <div>Invalid YouTube URL</div>;
                  })()
                ) : isSocialType(viewingMedia.type) && viewingMedia.url ? (
                  (() => {
                    const parsed = parseSocialVideo(viewingMedia.url, viewingMedia.type);
                    if (!parsed) return <div>{`Invalid ${getSocialTypeLabel(viewingMedia.type)} URL`}</div>;
                    return (
                      <div className="raag-media-preview-youtube">
                        <iframe
                          src={parsed.embedUrl}
                          title={viewingMedia.title || `${getSocialTypeLabel(parsed.type)} video`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          frameBorder="0"
                        />
                      </div>
                    );
                  })()
                ) : viewingMedia.type === 'video' && viewingMedia.url ? (
                  <VideoPlayer
                    src={viewingMedia.url}
                    controls
                    className="raag-media-preview-video"
                    loop={exerciseMediaPreviewLoop}
                    style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain' }}
                  />
                ) : viewingMedia.type === 'audio' && viewingMedia.url ? (
                  <div className="raag-media-preview-audio-container">
                    <MdAudiotrack className="raag-media-preview-audio-icon" />
                    <audio
                      src={viewingMedia.url}
                      controls
                      style={{ width: '100%', maxWidth: '500px' }}
                    />
                  </div>
                ) : viewingMedia.type === 'pdf' && viewingMedia.url ? (
                  <div className="raag-media-preview-pdf-wrapper">
                    <PdfViewer url={viewingMedia.url} />
                  </div>
                ) : viewingMedia.type === 'image' && viewingMedia.url ? (
                  <img
                    src={viewingMedia.url}
                    alt={viewingMedia.title || 'Image'}
                    style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: '8px' }}
                  />
                ) : (
                  <div>Media not available</div>
                )}
              </div>

              {viewingMedia.notes && (
                <div style={{ padding: '0 24px 24px' }}>
                  <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: 600, color: '#666' }}>Notes</h4>
                  <p style={{ margin: 0, fontSize: '14px', color: '#333' }}>{viewingMedia.notes}</p>
                </div>
              )}
              <div className="raag-media-preview-footer">
                {((viewingMedia.type === 'video' && viewingMedia.url) ||
                  (viewingMedia.type === 'youtube' &&
                    !!(viewingMedia.youtubeId || (viewingMedia.url && extractYouTubeId(viewingMedia.url))))) && (
                  <MediaLoopToggle
                    enabled={exerciseMediaPreviewLoop}
                    onToggle={() => setExerciseMediaPreviewLoop((v) => !v)}
                    label={t('common.loop')}
                  />
                )}
                <a
                  href={viewingMedia.url}
                  onClick={(e) => {
                    e.preventDefault();
                    downloadFile(viewingMedia.url!, viewingMedia.fileName || viewingMedia.title || 'media');
                  }}
                  className="raag-media-preview-download"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MdDownload size={18} /> Download
                </a>
              </div>
            </div>
          </div>,
          document.body
        )
      }

      {/* Weekly Practice Plan Modal */}
      <WeeklyPracticePlanModal
        isOpen={showWeeklyPlanModal}
        onClose={() => setShowWeeklyPlanModal(false)}
        onSave={(parts) => {
          console.log('Saved weekly practice plan:', parts);
          setShowWeeklyPlanModal(false);
          alert('Weekly practice plan saved!');
        }}
        mode="add"
      />
    </div >
  );
};

export default AddExerciseCollection;
