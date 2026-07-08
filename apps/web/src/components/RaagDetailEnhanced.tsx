import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useParams, useLocation } from "react-router-dom";
import { FiPlus, FiTrash2, FiPlay, FiMoreVertical, FiEdit2, FiCopy, FiChevronDown, FiChevronLeft, FiPlayCircle, FiMoreHorizontal, FiCheck, FiFileText, FiMessageSquare } from "react-icons/fi";
import { downloadFile } from '../utils/downloadHelper';
import { MdCloudUpload, MdVideocam, MdStop, MdAudiotrack, MdImage, MdCamera, MdClose, MdShare, MdFiberManualRecord, MdDownload, MdFavorite, MdFavoriteBorder } from "react-icons/md";
import { FaMessage, FaRegMessage } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { fetchUserData } from "../services/userService";
import type { User, StudentUser } from "../types/user";
import Combobox from "./Combobox";
import { validateNotationInput, splitKanSuperscriptLetters } from "../utils/notationParser";
import { getCustomTaalDisplayNames, saveCustomTaalType } from "../utils/customTaalTypes";
import {
  startCamera as startCameraService,
  stopCamera as stopCameraService,
  capturePhoto as capturePhotoService,
  createMediaRecorder,
  startRecording as startRecordingService,
  stopRecording as stopRecordingService,
  handleFileUpload as handleFileUploadService,
  handleFileUploadCloudinaryOnly,
  processRecordingChunks,
  processRecordingChunksCloudinaryOnly,
  startChunkedRecording,
  saveToLocalStorage,
  checkPendingRecovery,
  recoverFromLocalStorage,
  dismissRecovery,
  formatFileSize,
  getMediaTypeFromFile,
  createRecordingFileName,
  createPhotoFileName,
  type UploadProgress,
  type MediaType,
  type RecordingMetadata,
  type ChunkedRecordingConfig
} from "../services/mediaUploadService";
import { ROUTES } from "../utils/routes";
import { getIndividualExercise, type IndividualKhyalNotationExercise } from "../utils/khyalNotationExercises";
import NotationTableNew from "./NotationTableNew";
import type { StaticNotationCell, StaticCellToken } from "./NotationTableNew";
import { convertNotationDataToTableProps, getUniqueSectionLabels } from "../utils/notationHelpers";
import SkeletonLoader from "./SkeletonLoader";
import { useUserPreferences } from "../hooks/useUserPreferences";
import {
  getRaagData,
  getNotationByCompositionEntryId,
  saveRaagDetailTable,
  initializeRaagData,
  updateDetailTableCell,
  addDetailTableRow,
  deleteDetailTableRow,
  addRaagUpload,
  getRaagUploads,
  updateRaagUpload,
  deleteRaagUpload,
  subscribeToRaagUploads,
  subscribeToMusicItems,
  subscribeToMusicItemUploads,
  addRaagNotation,
  getRaagNotations,
  getRaagNotationById,
  deleteRaagNotation,
  duplicateRaagNotation,
  updateRaagNotation,
  deleteRaagNotationSection,
  duplicateRaagNotationSection,
  deleteRaagNotationPhrase,
  duplicateRaagNotationPhrase,
  updateRaagInfo,
  duplicateRaag,
  deleteRaag,
  extractYouTubeId,
  addGatBandishEntry,
  updateGatBandishEntry,
  getGatBandishEntries,
  deleteGatBandishEntry,
  addGatBandishMedia,
  getGatBandishMedia,
  subscribeToGatBandishMedia,
  updateGatBandishMedia,
  deleteGatBandishMedia,
  reorderRaagNotationRows,
  DEFAULT_RAAG_DETAIL_TABLE,
  DEFAULT_SONG_DETAIL_TABLE,
  DEFAULT_COMPOSITION_DETAIL_TABLE,
  DEFAULT_TAAL_DETAIL_TABLE,
  type RaagDetailTableRow,
  type RaagUploadItem,
  type RaagData,
  type GatBandishEntry,
  type GatBandishMediaItem
} from "../services/raagService";
import ShareWithStudentsModal from "./ShareWithStudentsModal";
import ShareWithInstructorModal from "./ShareWithInstructorModal";
import EditAccessModal from "./EditAccessModal";
import DeleteConfirmationModal from "./DeleteConfirmationModal";
import { hideSystemDefaultItemForUser, unhideSystemDefaultItemForUser } from "../services/userService";
import NotationSymbolModal from "./NotationSymbolModal";
import PdfViewer from "./PdfViewer";
import VideoPlayer from "./VideoPlayer";
import { MediaLoopToggle } from "./MediaLoopToggle";
import { buildYoutubeEmbedSrc } from "../utils/youtubeEmbed";
import { getSocialTypeLabel, parseSocialVideo, type SocialVideoType } from "../utils/socialEmbed";
import html2pdf from "html2pdf.js";
import { shareRecordingToCommunity, getSharedSubmissionIds, getSharedSubmissionIdsByInstructor, unshareFromCommunity, shareInstructorMediaToCommunity } from '../services/performanceService';
import "./RaagDetailEnhanced.css";
import WesternItemModal from "./WesternItemModal";
import MediaComments from "./MediaComments";
import { toggleLike } from "../services/socialService";
import { updateWesternItem } from "../services/westernService";

const GAT_BANDISH_TYPE_LABELS: Record<string, string> = {
  'बडा ख्याल': 'Bada Khayal',
  'छोटा ख्याल': 'Chhota Khayal',
  'सादरा': 'Sadra',
  'ध्रुपद': 'Dhrupad',
  'तराना': 'Tarana',
  'ठुमरी': 'Thumri',
  'भजन': 'Bhajan',
  'Aalap': 'Aalap',
  'Bada Khayal': 'Bada Khayal',
  'Bhajan': 'Bhajan',
  'Chhota Khayal': 'Chhota Khayal',
  'Dhrupad': 'Dhrupad',
  'Gat': 'Gat',
  'Sadra': 'Sadra',
  'Tarana': 'Tarana',
  'Thumri': 'Thumri',
  'Kirtan': 'Kirtan',
  'Kriti': 'Kriti',
  'Gitam': 'Gitam',
  'Varnam': 'Varnam',
  'Padams/ Javalis': 'Padams/ Javalis',
  'Aalapana': 'Aalapana',
  'Kaida': 'Kaida',
  'Laggi': 'Laggi',
  'Paran': 'Paran',
  'Peshkar': 'Peshkar',
  'Rela': 'Rela',
  'Theka': 'Theka',
  'Korvai': 'Korvai',
  'Thani Avartanam': 'Thani Avartanam',
};

const GAT_BANDISH_TYPE_OPTIONS: string[] = [
  'Bada Khayal',
  'Bhajan',
  'Chhota Khayal',
  'Dhrupad',
  'Gat',
  'Sadra',
  'Tarana',
  'Thumri',
];

const COMPOSITION_TYPE_TO_KEY: Record<string, string> = {
  'Bada Khayal': 'badaKhayal',
  'Bhajan': 'bhajan',
  'Chhota Khayal': 'chhotaKhayal',
  'Dhrupad': 'dhrupad',
  'Gat': 'gat',
  'Sadra': 'sadra',
  'Tarana': 'tarana',
  'Thumri': 'thumri',
  'Kirtan': 'kirtan',
  'Aalap': 'aalap',
  'Aalapana': 'aalap',
  'Kaida': 'kaida',
  'Laggi': 'laggi',
  'Paran': 'paran',
  'Peshkar': 'peshkar',
  'Rela': 'rela',
  'Theka': 'theka',
  'Korvai': 'korvai',
  'Thani Avartanam': 'thaniAvartanam',
};

const TAAL_DISPLAY_TO_KEY: Record<string, string> = {
  'Dadra': 'dadra',
  'Rupak': 'rupak',
  'Rupak (Roopak)': 'rupak',
  'Keherwa': 'keherwa',
  'Keherwa (Kaharwa)': 'keherwa',
  'Jhaptal': 'jhaptaal',
  'Jhaptaal': 'jhaptaal',
  'Ektal': 'ektal',
  'Ektal (Ektaal)': 'ektal',
  'Jhoomra': 'jhoomra',
  'Dhamar': 'dhamar',
  'Teentaal': 'teentaal',
  'Tilwada': 'tilwada',
  'Adi Taal': 'adiTaal',
  'Dhruva': 'dhruva',
  'Eka Taal': 'ekaTaal',
  'Rupaka': 'rupaka',
  'Ektaal — 12 beats (2+2+2+2+2+2)': 'ektaal',
  'Ektaal — 12 beats (3+3+3+3)': 'ektaal_3333',
  'Ektaal — 12 beats (4+4+2+2)': 'ektaal_4422',
  'Chautaal — 12 beats (2+2+2+2+2+2)': 'chautaal',
  'Chautaal — 12 beats (3+3+3+3)': 'chautaal_3333',
  'Chautaal — 12 beats (4+4+2+2)': 'chautaal_4422',
};

const COMMON_TAAL_OPTIONS: string[] = [
  'Dadra — 6 beats (3+3)',
  'Ektal (Ektaal) — 12 beats',
  'Jhaptal — 10 beats (2+3+2+3)',
  'Keherwa (Kaharwa) — 8 beats (4+4)',
  'Rupak (Roopak) — 7 beats (3+2+2)',
  'Teentaal — 16 beats (4+4+4+4)',
];

interface RaagDetailEnhancedProps {
  collectionName?: string;
}

const RaagDetailEnhanced: React.FC<RaagDetailEnhancedProps> = ({ collectionName: propCollectionName }) => {
  const { t } = useTranslation();
  const SHOW_PRASANG_FIELD = false;
  const SHOW_AUDIO_FIELD = false;
  const SHOW_REFERENCE_ROW = false;

  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();
  const isSongRoute = location.pathname.startsWith('/song/');
  const isTaalRoute = location.pathname.startsWith('/taal/');
  const isLayaRoute = location.pathname.startsWith('/laya/');
  const isTihaiRoute = location.pathname.startsWith('/tihai/');
  const isCompositionRoute = location.pathname.startsWith('/composition/');
  const shareItemType = isSongRoute ? 'song' : isTaalRoute ? 'taal' : 'raag';
  const collectionName = isSongRoute ? 'songs' : isTaalRoute ? 'taals' : isLayaRoute ? 'laya' : isTihaiRoute ? 'tihai' : isCompositionRoute ? 'compositions' : 'raags';
  const routePrefix = isSongRoute ? 'song' : isTaalRoute ? 'taal' : isLayaRoute ? 'laya' : isTihaiRoute ? 'tihai' : isCompositionRoute ? 'composition' : 'raag';
  const { notationSystem, taalOptions, musicSubStyleTypes } = useUserPreferences();

  const isTabla = useMemo(() => musicSubStyleTypes?.some(style => style.toLowerCase() === 'tabla'), [musicSubStyleTypes]);
  const isPakhawaj = useMemo(() => musicSubStyleTypes?.some(style => ['pakhawaj', 'pakhavaj'].includes(style.toLowerCase())), [musicSubStyleTypes]);
  const isMridangam = useMemo(() => musicSubStyleTypes?.some(style => style.toLowerCase() === 'mridangam'), [musicSubStyleTypes]);
  const isPercussion = useMemo(() => isTabla || isPakhawaj || isMridangam, [isTabla, isPakhawaj, isMridangam]);

  const [selectedPercussion, setSelectedPercussion] = useState<'tabla' | 'pakhawaj'>(isPakhawaj && !isTabla ? 'pakhawaj' : 'tabla');

  const taalDisplayOptions = useMemo(() => {
    let systemOptions = taalOptions.map(t => t.displayName);
    const customOptions = getCustomTaalDisplayNames();

    let allOptions = [...systemOptions, ...customOptions];

    if (isTabla || isPakhawaj) {
      const baseName = (isTabla && isPakhawaj) ? (selectedPercussion === 'tabla' ? 'Ektaal' : 'Chautaal') : (isTabla ? 'Ektaal' : 'Chautaal');
      const variants = [
        `${baseName} — 12 beats (2+2+2+2+2+2)`,
        `${baseName} — 12 beats (3+3+3+3)`,
        `${baseName} — 12 beats (4+4+2+2)`
      ];
      allOptions = allOptions.filter(opt => !opt.toLowerCase().includes('ektal') && !opt.toLowerCase().includes('chautaal'));
      allOptions.push(...variants);
    }

    const uniqueOptionsMap = new Map<string, string>();
    allOptions.forEach(opt => {
      const lower = opt.toLowerCase().trim();
      if (!uniqueOptionsMap.has(lower)) {
        uniqueOptionsMap.set(lower, opt);
      }
    });

    return Array.from(uniqueOptionsMap.values()).sort((a, b) => {
      const getBeats = (name: string) => {
        const m = name.match(/(\d+)\s*beats?/i) || name.match(/\((\d+)\)/);
        return m ? parseInt(m[1], 10) : 999;
      };
      const beatsA = getBeats(a);
      const beatsB = getBeats(b);
      if (beatsA !== beatsB) {
        return beatsA - beatsB;
      }
      return a.localeCompare(b);
    });
  }, [taalOptions, isTabla, isPakhawaj, selectedPercussion]);

  const CARNATIC_TAALA_OPTIONS = ['Dhruva', 'Matya', 'Rupaka', 'Jhampa', 'Triputa', 'Ata', 'Eka'] as const;

  const CARNATIC_JATI_OPTIONS: { id: string; label: string; beats: number }[] = [
    { id: 'tisra', label: 'Tisra', beats: 3 },
    { id: 'chatusra', label: 'Chatusra', beats: 4 },
    { id: 'khanda', label: 'Khanda', beats: 5 },
    { id: 'misra', label: 'Misra', beats: 7 },
    { id: 'sankeerna', label: 'Sankeerna', beats: 9 },
  ];

  const getCarnaticTotalBeats = (taala: string, jatiBeats: number): number => {
    switch (taala) {
      case 'Dhruva':
        // Laghu, Dhruta, Laghu, Laghu => 3 laghus + 1 dhruta
        return 3 * jatiBeats + 2;
      case 'Matya':
        // Laghu, Dhruta, Laghu => 2 laghus + 1 dhruta
        return 2 * jatiBeats + 2;
      case 'Rupaka':
        // Dhruta, Laghu
        return 2 + jatiBeats;
      case 'Jhampa':
        // Laghu, Anudruta, Dhruta
        return jatiBeats + 1 + 2;
      case 'Triputa':
        // Laghu, Dhruta, Dhruta
        return jatiBeats + 2 + 2;
      case 'Ata':
        // Laghu, Laghu, Dhruta, Dhruta
        return 2 * jatiBeats + 2 + 2;
      case 'Eka':
      default:
        // Single Laghu
        return jatiBeats;
    }
  };

  const isCarnatic = useMemo(() => {
    return notationSystem === 'carnatic' ||
      musicSubStyleTypes?.some(style => {
        const s = style.toLowerCase();
        return s.includes('carnatic') ||
          s === 'saxophone' ||
          s === 'mridangam' ||
          s === 'sarasvati veena' ||
          s === 'saraswati veena';
      });
  }, [notationSystem, musicSubStyleTypes]);

  // Duplicate definitions removed during move up

  const gatBandishTypeOptionsList = useMemo(() => {
    let options: string[] = [];
    if (isMridangam) {
      options = ['Korvai', 'Thani Avartanam'];
    } else if (isTabla || isPakhawaj) {
      options = ['Kaida', 'Laggi', 'Paran', 'Peshkar', 'Rela', 'Theka'];
    } else if (isCarnatic) {
      options = ['Gitam', 'Kriti', 'Padams/ Javalis', 'Varnam'];
    } else {
      options = [...GAT_BANDISH_TYPE_OPTIONS, 'Kirtan'];
    }
    return options.sort((a, b) => a.localeCompare(b));
  }, [isCarnatic, isMridangam, isTabla, isPakhawaj]);

  const getTabFromUrl = (pathname: string): string => {
    if (pathname.endsWith('/notation')) {
      return 'bandish';
    }
    if (pathname.endsWith('/details')) {
      return 'details';
    }
    return 'bandish';
  };

  const [activeTab, setActiveTab] = useState<string>(getTabFromUrl(location.pathname));
  const [isRaagFeaturesOpen, setIsRaagFeaturesOpen] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isFeaturesMenuOpen, setIsFeaturesMenuOpen] = useState(false);
  const [isSymbolModalOpen, setIsSymbolModalOpen] = useState(false);
  const [mediaDurationsLoaded, setMediaDurationsLoaded] = useState(0);
  const [raagData, setRaagData] = useState<RaagData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingCell, setEditingCell] = useState<{ rowIndex: number; field: 'feature' | 'detail' | 'notes' } | null>(null);
  const [editValue, setEditValue] = useState("");
  const [uploadRows, setUploadRows] = useState<RaagUploadItem[]>([]);
  const [previewItems, setPreviewItems] = useState<RaagUploadItem[]>([]);
  const [notationEntries, setNotationEntries] = useState<any[]>([]);
  const [notationRefreshKey, setNotationRefreshKey] = useState(0);
  const [menuPosition, setMenuPosition] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
  const [gatBandishEntries, setGatBandishEntries] = useState<GatBandishEntry[]>([]);
  const [openGatBandishEntryId, setOpenGatBandishEntryId] = useState<string | null>(null);
  const [gatBandishMediaById, setGatBandishMediaById] = useState<Record<string, GatBandishMediaItem[]>>({});
  const [loadingGatBandishMedia, setLoadingGatBandishMedia] = useState<Record<string, boolean>>({});
  const [youtubeUrlDraftById, setYoutubeUrlDraftById] = useState<Record<string, string>>({});
  const [savingMediaById, setSavingMediaById] = useState<Record<string, boolean>>({});
  const [recordingById, setRecordingById] = useState<Record<string, boolean>>({});
  const [recordingTypeById, setRecordingTypeById] = useState<Record<string, 'audio' | 'video' | null>>({});
  const [recordingProgressById, setRecordingProgressById] = useState<Record<string, number>>({});
  const mediaRecorderByIdRef = useRef<Map<string, MediaRecorder>>(new Map());
  const mediaStreamByIdRef = useRef<Map<string, MediaStream>>(new Map());
  const mediaChunksByIdRef = useRef<Map<string, Blob[]>>(new Map());
  const [openActionMenu, setOpenActionMenu] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const actionMenuButtonRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [userData, setUserData] = useState<User | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [editingHeroImage, setEditingHeroImage] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [heroImageUploading, setHeroImageUploading] = useState(false);
  const [heroImageProgress, setHeroImageProgress] = useState<UploadProgress | null>(null);
  const heroImageFileInputRef = useRef<HTMLInputElement>(null);
  const [showSystemContentTooltip, setShowSystemContentTooltip] = useState(false);
  const systemBadgeRef = useRef<HTMLDivElement>(null);
  const [exportingEntry, setExportingEntry] = useState<GatBandishEntry | null>(null);
  const pdfExportRef = useRef<HTMLDivElement>(null);
  const { currentUser } = useAuth();

  const isInstructor = userData?.accountType === 'Instructor';
  const isStudent = userData?.accountType === 'Student';
  const isSystemDefault = raagData?.isSystemDefault === true;
  const isOwnRaag = raagData?.createdBy === currentUser?.uid;
  const canEdit =
    userData?.accountType === 'SuperAdmin' ||
    (userData?.accountType === 'Instructor' && !isSystemDefault) ||
    (userData?.accountType === 'Student' && isOwnRaag);
  const isSuperAdmin = userData?.accountType === 'SuperAdmin';
  const canDeleteRaag = !!id && isOwnRaag && !isSystemDefault;

  /** Student can add notation / edit this Composition if they have edit access */
  const canEditGatBandish = useCallback(
    (entry: { id?: string | null }) => {
      if (!entry?.id) return false;
      if (canEdit) return true;
      if (userData?.accountType !== 'Student' || !id) return false;
      const shared = (userData as StudentUser).sharedItems || [];
      const itemTypesToMatch: string[] = isCompositionRoute
        ? ['composition', 'raag']
        : isSongRoute || isTaalRoute
          ? [shareItemType, 'raag']
          : ['raag'];
      return shared.some(
        (item) =>
          itemTypesToMatch.includes(item.itemType) &&
          item.itemId === id &&
          (item.editAccessGatBandishIds || []).includes(entry.id!)
      );
    },
    [canEdit, id, userData, shareItemType, isSongRoute, isTaalRoute, isCompositionRoute]
  );
  const isHiddenForUser = useMemo(() => {
    if (!isInstructor) return false;
    if (!id) return false;
    const typeKey = isSongRoute ? 'song' : isTaalRoute ? 'taal' : isLayaRoute ? 'laya' : isTihaiRoute ? 'tihai' : isCompositionRoute ? 'composition' : 'raag';
    const hidden = userData?.hiddenSystemDefaults?.[typeKey] || [];
    return hidden.includes(id);
  }, [id, isInstructor, userData?.hiddenSystemDefaults, isSongRoute, isTaalRoute, isLayaRoute, isTihaiRoute, isCompositionRoute]);

  const userDisplayName = useMemo(() => {
    if (userData) {
      if (userData.firstName && userData.lastName) {
        return `${userData.firstName} ${userData.lastName}`;
      }
      return (userData as any).firstName || (userData as any).lastName || (userData as any).displayName || currentUser?.displayName || 'Unknown';
    }
    return currentUser?.displayName || 'Unknown';
  }, [userData, currentUser]);

  const [uploadingFiles, setUploadingFiles] = useState<Map<string, UploadProgress>>(new Map());
  const [isRecording, setIsRecording] = useState<Map<number, boolean>>(new Map());
  const [cameraActive, setCameraActive] = useState<Map<number, boolean>>(new Map());
  const [mediaType, setMediaType] = useState<Map<number, 'video' | 'audio' | 'image'>>(new Map());
  const [refPermissionsGranted, setRefPermissionsGranted] = useState<{ video: boolean, audio: boolean }>({ video: false, audio: false });
  const [isFullScreenRecording, setIsFullScreenRecording] = useState(false);
  const refRecordingIdRef = useRef<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isShareWithInstructorModalOpen, setIsShareWithInstructorModalOpen] = useState(false);
  const [editAccessModalOpen, setEditAccessModalOpen] = useState(false);
  const [editAccessGatBandishEntry, setEditAccessGatBandishEntry] = useState<{ id: string; name: string } | null>(null);
  const [sharedSubmissionIds, setSharedSubmissionIds] = useState<Set<string>>(new Set());
  const [showReferenceEditor, setShowReferenceEditor] = useState(false);
  const [addReferenceModalOpen, setAddReferenceModalOpen] = useState(false);
  const [openReferenceMenuId, setOpenReferenceMenuId] = useState<string | null>(null);
  const [referenceMenuPosition, setReferenceMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const [editReferenceModalOpen, setEditReferenceModalOpen] = useState(false);
  const [editReferenceSaving, setEditReferenceSaving] = useState(false);
  const [editReferenceItem, setEditReferenceItem] = useState<RaagUploadItem | null>(null);
  const [editReferenceForm, setEditReferenceForm] = useState<{ uploadId: string; title: string; notes: string; uploadType?: string } | null>(null);
  const [editReferenceEntryId, setEditReferenceEntryId] = useState<string | null>(null);
  const [addReferenceForm, setAddReferenceForm] = useState<{
    type: 'link' | 'audio' | 'video' | 'image' | 'pdf';
    url: string;
    title: string;
    notes: string;
    fileResult: { url: string; fileName: string } | null;
    fileUploading: boolean;
    shareInCommunity: boolean;
    uploadType: string;
  }>({ type: 'link', url: '', title: '', notes: '', fileResult: null, fileUploading: false, shareInCommunity: true, uploadType: 'Performance' });
  const isSocialType = (type: string): type is SocialVideoType =>
    type === 'youtube' || type === 'facebook' || type === 'instagram' || type === 'tiktok';
  const isLinkType = (type: string): type is 'link' => type === 'link';
  const addReferenceFileInputRef = useRef<HTMLInputElement>(null);
  const mediaDurationRef = useRef<Map<string, number>>(new Map());
  const mediaSubscribersRef = useRef<Map<string, () => void>>(new Map());
  const raagUploadsSubRef = useRef<(() => void) | null>(null);
  const [showInlineForm, setShowInlineForm] = useState<boolean>(false);
  const [editingGatBandishId, setEditingGatBandishId] = useState<string | null>(null);
  const [inlineFormData, setInlineFormData] = useState({
    type: '',
    name: '',
    taal: '',
    taala: '',
    jati: '',
    laya: '',
    prasang: '',
    audioUrl: '',
    audioFileName: '',
    category: 'gat_bandish',
  });
  const [savingGatBandish, setSavingGatBandish] = useState(false);
  const [isWesternModalOpen, setIsWesternModalOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    itemName?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => { },
  });
  const [selectedMedia, setSelectedMedia] = useState<RaagUploadItem | null>(null);
  const [mediaPreviewLoop, setMediaPreviewLoop] = useState(false);

  const closeDeleteConfirmation = () => {
    setDeleteConfirmation(prev => ({ ...prev, isOpen: false }));
  };

  const handleSaveCustomTaalType = useCallback((value: string) => {
    const newTaal = saveCustomTaalType(value);
    if (newTaal) {
      setInlineFormData((prev) => ({ ...prev, taal: newTaal.displayName }));
    }
  }, []);

  useEffect(() => {
    if (!showInlineForm) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showInlineForm]);

  useEffect(() => {
    setMediaPreviewLoop(false);
  }, [selectedMedia?.id]);

  useEffect(() => {
    if (!showInlineForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseInlineForm();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInlineForm]);

  // Close Composition action menu when clicking outside (but don't interfere with NotationTable menu)
  useEffect(() => {
    if (!openActionMenu) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      const element = target as Element;

      // Skip if clicking on NotationTable menu or its items (it handles its own clicks)
      const notationMenu = document.querySelector('.notation-actions-menu');
      if (notationMenu && notationMenu.contains(target)) {
        return; // Don't interfere with NotationTable menu clicks
      }

      // Skip if clicking on NotationTable menu button
      const notationMenuButton = element.closest('button[class*="notation-action"], td[class*="notation-col-actions"]');
      if (notationMenuButton) {
        return; // Don't interfere with NotationTable menu button clicks
      }

      // Check if click is inside the Composition menu dropdown
      if (actionMenuRef.current && actionMenuRef.current.contains(target)) {
        // Check if click is on a menu item button
        const menuItem = element.closest('.gb-dropdown-item');
        if (menuItem) {
          // Menu item click will handle closing via setOpenActionMenu(null) in its onClick
          return;
        }
        return; // Click is inside menu container
      }

      // Check if click is on any Composition menu button
      let clickedOnButton = false;
      actionMenuButtonRef.current.forEach((button) => {
        if (button && button.contains(target)) {
          clickedOnButton = true;
        }
      });

      if (element.closest('.notation-action-menu-trigger')) {
        clickedOnButton = true;
      }

      if (element.closest('.gb-action-dropdown')) {
        return;
      }

      // Only close if click is outside both menu and button
      if (!clickedOnButton) {
        setOpenActionMenu(null);
      }
    };

    // Use a delay to avoid immediate closure when opening menu
    const timeoutId = setTimeout(() => {
      document.addEventListener('click', handleClickOutside);
      document.addEventListener('touchend', handleClickOutside);
    }, 150);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('touchend', handleClickOutside);
    };
  }, [openActionMenu, gatBandishEntries]);

  const cleanupReferenceModalCamera = useCallback(() => {
    const index = 998;

    // Stop and clear video element srcObject
    const videoEl = videoPreviewRefs.current.get(index);
    if (videoEl) {
      videoEl.srcObject = null;
      videoEl.pause();
      videoPreviewRefs.current.delete(index);
    }

    // Stop all stream tracks
    if (streamRefs.current.has(index)) {
      const stream = streamRefs.current.get(index);
      if (stream) {
        stream.getTracks().forEach(track => {
          track.stop();
        });
      }
      streamRefs.current.delete(index);
    }

    // Stop media recorder
    if (mediaRecorderRefs.current.has(index)) {
      try {
        const recorder = mediaRecorderRefs.current.get(index);
        if (recorder && recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch { }
      mediaRecorderRefs.current.delete(index);
    }

    // Clear chunks
    chunksRefs.current.delete(index);

    // Update state
    setCameraActive(prev => {
      const updated = new Map(prev);
      updated.delete(index);
      return updated;
    });
    setIsRecording(prev => {
      const updated = new Map(prev);
      updated.delete(index);
      return updated;
    });

    // Close full-screen recording if open
    setIsFullScreenRecording(false);
    refRecordingIdRef.current = null;
  }, []);

  const refreshUploads = async () => {
    if (!id) return;
    try {
      const uploads = await getRaagUploads(id, collectionName);
      const last = uploads[uploads.length - 1];
      if (!last || last.id || last.url || last.youtubeId) {
        uploads.push({ type: 'youtube', url: '', notes: '', youtubeId: '', fileName: '' });
      }
      setUploadRows(uploads);
    } catch (err) {
      console.error('Error reloading uploads:', err);
    }
  };

  // PDF Generation
  useEffect(() => {
    const generatePdf = async () => {
      if (!exportingEntry || !pdfExportRef.current || !id) return;

      try {
        const element = pdfExportRef.current;
        const filename = `${raagData?.name || 'Raag'}_${exportingEntry.name || 'Notation'}.pdf`.replace(/[\s/\\:*?"<>|]/g, '_');
        
        const opt = {
          margin: [0.1, 0.1, 0.1, 0.1] as [number, number, number, number],
          filename: filename,
          image: { type: 'jpeg' as const, quality: 0.98 },
          html2canvas: { 
            scale: 2, 
            useCORS: true, 
            logging: false,
            letterRendering: true,
            scrollY: 0,
            scrollX: 0
          },
          jsPDF: { unit: 'in' as const, format: 'a4' as const, orientation: 'landscape' as const },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] as any }
        };

        // Create PDF
        await html2pdf().from(element).set(opt).save();
      } catch (err) {
        console.error("PDF Export Error:", err);
        alert("An error occurred while generating the PDF. Please try again.");
      } finally {
        setExportingEntry(null);
      }
    };

    if (exportingEntry) {
      const timer = setTimeout(generatePdf, 800);
      return () => clearTimeout(timer);
    }
  }, [exportingEntry, raagData, id, notationEntries, notationSystem]);

  useEffect(() => {
    if (!addReferenceModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [addReferenceModalOpen]);

  useEffect(() => {
    if (!addReferenceModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleAddReferenceCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addReferenceModalOpen]);

  // Close reference menu when clicking outside
  useEffect(() => {
    if (!openReferenceMenuId) return;
    const onDocClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('.reference-menu-popover') || el.closest('.reference-menu-btn')) return;
      setOpenReferenceMenuId(null);
      setReferenceMenuPosition(null);
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [openReferenceMenuId]);

  const openEditReferenceModal = (item: RaagUploadItem, gatBandishEntryId?: string) => {
    if (!item.id) return;
    setEditReferenceForm({
      uploadId: item.id,
      title: item.title || '',
      notes: item.notes || '',
      uploadType: item.uploadType || 'Performance',
    });
    setEditReferenceItem(item);
    setEditReferenceEntryId(gatBandishEntryId ?? null);
    setEditReferenceModalOpen(true);
    setOpenReferenceMenuId(null);
  };

  const closeEditReferenceModal = () => {
    setEditReferenceModalOpen(false);
    setEditReferenceSaving(false);
    setEditReferenceForm(null);
    setEditReferenceItem(null);
    setEditReferenceEntryId(null);
  };

  const handleDownloadNotationPdf = async (entry: GatBandishEntry) => {
    if (!id || !entry.id) return;
    const notationDocId = `gatBandish_${entry.id}`;
    const notationEntry = notationEntries.find((n: any) => n.id === notationDocId);
    if (!notationEntry) {
      alert("Notation data not loaded yet. Please wait a moment for it to load.");
      return;
    }
    setExportingEntry(entry);
  };

  const handleSaveEditReference = async () => {
    if (!id || !editReferenceForm) return;
    setEditReferenceSaving(true);
    try {
      if (editReferenceEntryId) {
        await updateGatBandishMedia(id, editReferenceEntryId, editReferenceForm.uploadId, {
          title: editReferenceForm.title || '',
          notes: editReferenceForm.notes || '',
          uploadType: editReferenceForm.uploadType || 'Performance',
        }, collectionName);
        const items = await getGatBandishMedia(id, editReferenceEntryId, collectionName);
        setGatBandishMediaById((prev) => ({ ...prev, [editReferenceEntryId]: items }));
      } else {
        await updateRaagUpload(id, editReferenceForm.uploadId, {
          title: editReferenceForm.title || '',
          notes: editReferenceForm.notes || '',
          uploadType: editReferenceForm.uploadType || 'Performance',
        }, collectionName);
        await refreshUploads();
      }
      closeEditReferenceModal();
      alert('Updated successfully!');
    } catch (e) {
      console.error('Error updating reference:', e);
      alert('Failed to update reference. Please try again.');
      setEditReferenceSaving(false);
    }
  };

  const handleDeleteReference = async (item: RaagUploadItem) => {
    if (!id || !item.id) return;
    setDeleteConfirmation({
      isOpen: true,
      title: 'Delete Media',
      message: 'Are you sure you want to delete this media? This action cannot be undone.',
      itemName: item.title || item.fileName || 'this media',
      onConfirm: async () => {
        try {
          if (editReferenceEntryId) {
            await deleteGatBandishMedia(id, editReferenceEntryId, item.id, collectionName);
            const items = await getGatBandishMedia(id, editReferenceEntryId, collectionName);
            setGatBandishMediaById((prev) => ({ ...prev, [editReferenceEntryId]: items }));
          } else {
            await deleteRaagUpload(id, item.id, collectionName);
            await refreshUploads();
          }
          setOpenReferenceMenuId(null);
          closeEditReferenceModal();
          alert('Reference deleted successfully!');
        } catch (e) {
          console.error('Error deleting reference:', e);
          alert('Failed to delete reference. Please try again.');
        }
      },
    });
  };

  // Cleanup camera when modal closes (in case it's closed in other ways)
  useEffect(() => {
    if (!addReferenceModalOpen) {
      cleanupReferenceModalCamera();
    }
  }, [addReferenceModalOpen, cleanupReferenceModalCamera]);

  // Handle full-screen video stream setup to prevent blinking
  useEffect(() => {
    if (!isFullScreenRecording || addReferenceForm.type !== 'video') return;

    const videoEl = videoPreviewRefs.current.get(998);
    const stream = streamRefs.current.get(998);

    if (videoEl && stream) {
      // Only set if different to prevent blinking
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
        videoEl.muted = true;
        videoEl.play().catch(() => { });
      }
    }

    // Cleanup function
    return () => {
      if (videoEl && !isFullScreenRecording) {
        videoEl.srcObject = null;
      }
    };
  }, [isFullScreenRecording, addReferenceForm.type, isRecording.get(998)]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.header-menu-wrapper')) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isFeaturesMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.features-menu-wrapper')) {
        setIsFeaturesMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isFeaturesMenuOpen]);

  const [audioUploading, setAudioUploading] = useState(false);
  const [audioProgress, setAudioProgress] = useState<UploadProgress | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const audioRecorderIndex = useRef<number>(-1);
  const [addReferenceTargetId, setAddReferenceTargetId] = useState<string | null>(null);

  const extractFileNameFromUrl = (url: string): string => {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname;
      const fileName = pathname.split('/').pop() || '';
      return decodeURIComponent(fileName.split('?')[0]) || 'Media';
    } catch {
      const parts = url.split('/');
      const lastPart = parts[parts.length - 1];
      return lastPart.split('?')[0] || 'Media';
    }
  };


  const mediaRecorderRefs = useRef<Map<number, MediaRecorder>>(new Map());
  const chunksRefs = useRef<Map<number, Blob[]>>(new Map());
  const videoPreviewRefs = useRef<Map<number, HTMLVideoElement>>(new Map());
  const streamRefs = useRef<Map<number, MediaStream>>(new Map());
  const fileInputRefs = useRef<Map<number, HTMLInputElement>>(new Map());

  const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

  const exercise: IndividualKhyalNotationExercise | undefined = getIndividualExercise(id || '');


  const THAAT_OPTIONS = [
    'Bilawal',
    'Kalyan',
    'Khamaj',
    'Bhairav',
    'Bhairavi',
    'Asavari',
    'Marwa',
    'Poorvi',
    'Todi',
    'Kafi'
  ];

  const JAATI_OPTIONS = [
    'Audav-Audav',
    'Audav-Shadav',
    'Audav-Sampoorna',
    'Shadav-Shadav',
    'Shadav-Sampoorna',
    'Sampoorna-Sampoorna'
  ];

  const defaultDetailTable = useMemo<RaagDetailTableRow[]>(
    () => {
      if (isSongRoute) {
        return DEFAULT_SONG_DETAIL_TABLE;
      }
      if (isCompositionRoute) {
        return DEFAULT_COMPOSITION_DETAIL_TABLE;
      }
      return [
        { feature: "Jati", detail: "Audav-Audav", notes: "5 Notes on both Aaroh and Avroh [3]" },
        { feature: "Arohan / Avrohan", detail: "S R M P D S' / S' D M P D M R S", notes: "Aroha and Avaroha details" },
        { feature: "Pakad", detail: "Re Ma Pa Dha, Ma Pa Dha, Ma Re, Sa Re Dha. Sa", notes: "" },
        { feature: "Vadi / Samvadi", detail: "Ma / Sa", notes: "" },
        { feature: "Nyas", detail: "", notes: "" },
        { feature: "Varjit", detail: "", notes: "" },
        { feature: "Saptak", detail: "", notes: "" },
        {
          feature: "Poorvang / Uttarang",
          detail: "Poorvang",
          notes: "The vadi swar M is present in the lower half of the saptak (octave) i.e. S R G M.",
        },
        { feature: "Thaat", detail: "Bilawal", notes: "" },
        { feature: "Bhav / Ras", detail: "", notes: "" },
        { feature: "Samay", detail: "", notes: "" },
        { feature: "Nearby Raag", detail: "", notes: "" },
        { feature: "Raagang / Chalan", detail: "", notes: "" },
        { feature: "Additional Notes", detail: "", notes: "" },
      ];
    },
    [isSongRoute],
  );

  useEffect(() => {
    loadRaagData();

    const unsub1 = subscribeToMusicItems(() => {
      loadRaagData();
    });
    const unsub2 = subscribeToMusicItemUploads(() => {
      refreshUploads();
    });

    return () => {
      unsub1();
      unsub2();
      streamRefs.current.forEach(stream => {
        stream.getTracks().forEach(track => track.stop());
      });
      streamRefs.current.clear();
      mediaRecorderRefs.current.clear();
      chunksRefs.current.clear();

      mediaRecorderByIdRef.current.forEach((mr) => {
        try { if (mr.state !== 'inactive') mr.stop(); } catch { }
      });
      mediaStreamByIdRef.current.forEach((s) => {
        s.getTracks().forEach((t) => t.stop());
      });
      mediaRecorderByIdRef.current.clear();
      mediaStreamByIdRef.current.clear();
      mediaChunksByIdRef.current.clear();
    };
  }, [id]);

  useEffect(() => {
    if (!loading) {
      loadNotationEntries();
      loadGatBandishEntries();
    }
  }, [id, loading]);


  useEffect(() => {
    const tabFromUrl = getTabFromUrl(location.pathname);
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
  }, [location.pathname]);

  useEffect(() => {
    const state = location.state as any;
    if (state?.compositionId) {
      setOpenGatBandishEntryId(state.compositionId);
    }
  }, [location.state]);

  useEffect(() => {
    const handleReturnFromAddNotation = async () => {
      if (location.state?.fromAddNotation) {
        // Load both notation entries and Composition entries
        await Promise.all([
          loadNotationEntries(),
          loadGatBandishEntries()
        ]);

        if ((location.state as any)?.activeTab === 'bandish') {
          setActiveTab('bandish');
          navigate(`/${isSongRoute ? 'song' : isTaalRoute ? 'taal' : isCompositionRoute ? 'composition' : 'raag'}/${id}/notation`, { replace: true });
        }
        if ((location.state as any)?.openGatBandishEntryId) {
          setOpenGatBandishEntryId((location.state as any).openGatBandishEntryId);
        }
        window.history.replaceState({}, document.title);
      }
    };

    handleReturnFromAddNotation();
  }, [location.state, id, navigate, isSongRoute, isTaalRoute, isCompositionRoute]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (systemBadgeRef.current && !systemBadgeRef.current.contains(target)) {
        const tooltip = document.querySelector('.system-content-tooltip-portal');
        if (tooltip && !tooltip.contains(target)) {
          setShowSystemContentTooltip(false);
        }
      }
    };

    const handleScroll = () => {
      setShowSystemContentTooltip(false);
    };

    const handleResize = () => {
      setShowSystemContentTooltip(false);
    };

    if (showSystemContentTooltip) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', handleScroll, true);
      window.addEventListener('resize', handleResize);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [showSystemContentTooltip]);

  useEffect(() => {
    if (!id) return;
    
    const unsubscribe = subscribeToRaagUploads(id, (uploads) => {
      // Logic from refreshUploads
      const last = uploads[uploads.length - 1];
      if (!last || last.id || last.url || last.youtubeId) {
        uploads.push({ type: 'youtube', url: '', notes: '', youtubeId: '', fileName: '' });
      }
      setUploadRows(uploads);
    }, collectionName);

    raagUploadsSubRef.current = unsubscribe;
    return () => {
      if (raagUploadsSubRef.current) {
        raagUploadsSubRef.current();
        raagUploadsSubRef.current = null;
      }
    };
  }, [id, collectionName]);

  useEffect(() => {
    if (!id) return;
    if (!openGatBandishEntryId) return;
    const realEntryId =
      gatBandishEntries.find((e) => e.id === openGatBandishEntryId)?.id || null;
    if (!realEntryId) return;

    // Reload notation entries to get fresh data
    void loadNotationEntries();
    void ensureGatBandishMediaLoaded(realEntryId);
  }, [id, openGatBandishEntryId, gatBandishEntries]);

  useEffect(() => {
    const loadUserData = async () => {
      if (!currentUser) {
        return;
      }

      try {
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);
      } catch (error) {
        console.error('Error fetching user data:', error);
      }
    };

    loadUserData();
  }, [currentUser]);


  const loadNotationEntries = async () => {
    if (!id) return;

    try {
      const entries = await getRaagNotations(id, collectionName);
      setNotationEntries(entries);
      setNotationRefreshKey(prev => prev + 1); // Force re-render
    } catch (error) {
      console.error("Error loading notation entries:", error);
    }
  };

  const loadGatBandishEntries = async () => {
    if (!id) return;

    try {
      const entries = await getGatBandishEntries(id, collectionName);
      setGatBandishEntries(entries);
    } catch (error) {
      console.error("Error loading Composition entries:", error);
    }
  };

  const ensureGatBandishMediaLoaded = (entryId: string) => {
    if (!id || mediaSubscribersRef.current.has(entryId)) return;

    try {
      setLoadingGatBandishMedia((prev) => ({ ...prev, [entryId]: true }));
      const unsubscribe = subscribeToGatBandishMedia(id, entryId, (items) => {
        setGatBandishMediaById((prev) => ({ ...prev, [entryId]: items }));
        setLoadingGatBandishMedia((prev) => ({ ...prev, [entryId]: false }));
      }, collectionName);

      mediaSubscribersRef.current.set(entryId, unsubscribe);
    } catch (e) {
      console.error('Error subscribing to Composition media:', e);
      setGatBandishMediaById((prev) => ({ ...prev, [entryId]: [] }));
      setLoadingGatBandishMedia((prev) => ({ ...prev, [entryId]: false }));
    }
  };

  // Cleanup subscribers
  useEffect(() => {
    return () => {
      mediaSubscribersRef.current.forEach(unsub => unsub());
      mediaSubscribersRef.current.clear();
    };
  }, []);

  const addYoutubeMedia = async (entryId: string) => {
    if (!id) return;
    const url = (youtubeUrlDraftById[entryId] || '').trim();
    if (!url) return;
    const youtubeId = extractYouTubeId(url);
    if (!youtubeId) {
      alert('Please enter a valid YouTube URL');
      return;
    }

    try {
      setSavingMediaById((prev) => ({ ...prev, [entryId]: true }));
      await addGatBandishMedia(id, entryId, {
        type: 'youtube',
        url,
        youtubeId,
        uploadedBy: currentUser?.uid,
        uploadedByName: userDisplayName,
        uploadedAt: new Date().toISOString()
      }, collectionName);
      const items = await getGatBandishMedia(id, entryId, collectionName);
      setGatBandishMediaById((prev) => ({ ...prev, [entryId]: items }));
      setYoutubeUrlDraftById((prev) => ({ ...prev, [entryId]: '' }));
    } catch (e) {
      console.error('Error saving YouTube media:', e);
      alert('Failed to save. Please try again.');
    } finally {
      setSavingMediaById((prev) => ({ ...prev, [entryId]: false }));
    }
  };

  const uploadGbFile = async (entryId: string, file: File) => {
    if (!id) return;
    const isVideo = file.type.startsWith('video/');
    const isAudio = file.type.startsWith('audio/');
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';

    if (!isVideo && !isAudio && !isImage && !isPdf) {
      alert('Please select a supported media file (Audio, Video, Image, or PDF)');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      alert('File size exceeds 50MB limit');
      return;
    }

    try {
      setSavingMediaById((prev) => ({ ...prev, [entryId]: true }));
      setRecordingProgressById((prev) => ({ ...prev, [entryId]: 0 }));
      await handleFileUploadCloudinaryOnly(
        file,
        (progress) => {
          setRecordingProgressById((prev) => ({ ...prev, [entryId]: progress.progress }));
        },
        async (result) => {
          await addGatBandishMedia(id, entryId, {
            type: isVideo ? 'video' : isAudio ? 'audio' : isPdf ? 'pdf' : 'image',
            url: result.url,
            fileName: result.fileName,
            uploadedBy: currentUser?.uid,
            uploadedByName: userDisplayName,
            uploadedAt: new Date().toISOString()
          }, collectionName);
        },
        (err) => {
          throw new Error(err);
        }
      );

      const items = await getGatBandishMedia(id, entryId, collectionName);
      setGatBandishMediaById((prev) => ({ ...prev, [entryId]: items }));
    } catch (e) {
      console.error('Error uploading media:', e);
      alert('Upload failed. Please try again.');
    } finally {
      setSavingMediaById((prev) => ({ ...prev, [entryId]: false }));
      setRecordingProgressById((prev) => ({ ...prev, [entryId]: 0 }));
    }
  };

  const startGbRecording = async (entryId: string, kind: 'audio' | 'video') => {
    if (recordingById[entryId]) return;
    try {
      const mediaType = kind as MediaType;
      const stream = await startCameraService(mediaType);
      mediaStreamByIdRef.current.set(entryId, stream);
      mediaChunksByIdRef.current.set(entryId, []);
      const recorder = createMediaRecorder(
        stream,
        mediaType,
        (chunk) => {
          const chunks = mediaChunksByIdRef.current.get(entryId) || [];
          chunks.push(chunk);
          mediaChunksByIdRef.current.set(entryId, chunks);
        },
        async () => {
          const chunks = mediaChunksByIdRef.current.get(entryId) || [];
          const fileName = createRecordingFileName(mediaType);

          try {
            setSavingMediaById((prev) => ({ ...prev, [entryId]: true }));
            setRecordingProgressById((prev) => ({ ...prev, [entryId]: 0 }));

            await processRecordingChunksCloudinaryOnly(
              chunks,
              mediaType,
              fileName,
              (progress) => {
                setRecordingProgressById((prev) => ({ ...prev, [entryId]: progress.progress }));
              },
              async (result) => {
                await addGatBandishMedia(id, entryId, {
                  type: kind,
                  url: result.url,
                  fileName: result.fileName,
                  uploadedBy: currentUser?.uid,
                  uploadedByName: userDisplayName,
                  uploadedAt: new Date().toISOString()
                }, collectionName);
              },
              (err) => {
                throw new Error(err);
              }
            );

            const items = await getGatBandishMedia(id, entryId, collectionName);
            setGatBandishMediaById((prev) => ({ ...prev, [entryId]: items }));
          } catch (e) {
            console.error('Error uploading recording:', e);
            alert('Upload failed. Please try again.');
          } finally {
            setSavingMediaById((prev) => ({ ...prev, [entryId]: false }));
            setRecordingProgressById((prev) => ({ ...prev, [entryId]: 0 }));
          }

          const s = mediaStreamByIdRef.current.get(entryId);
          s?.getTracks().forEach((t) => t.stop());
          mediaStreamByIdRef.current.delete(entryId);
          mediaRecorderByIdRef.current.delete(entryId);
          mediaChunksByIdRef.current.delete(entryId);
        }
      );

      mediaRecorderByIdRef.current.set(entryId, recorder);
      startRecordingService(recorder);
      setRecordingTypeById((prev) => ({ ...prev, [entryId]: kind }));
      setRecordingById((prev) => ({ ...prev, [entryId]: true }));
    } catch (e: any) {
      console.error('Recording error:', e);
      alert(e.message || 'Unable to start recording. Please check permissions and ensure you are using HTTPS on iOS.');
      setRecordingTypeById((prev) => ({ ...prev, [entryId]: null }));
      setRecordingById((prev) => ({ ...prev, [entryId]: false }));
    }
  };

  const stopGbRecording = (entryId: string) => {
    const recorder = mediaRecorderByIdRef.current.get(entryId);
    if (!recorder) return;
    try {
      stopRecordingService(recorder);
    } catch { }
    setRecordingById((prev) => ({ ...prev, [entryId]: false }));
    setRecordingTypeById((prev) => ({ ...prev, [entryId]: null }));
  };

  const deleteGbMedia = async (entryId: string, mediaId: string) => {
    if (!id) return;
    try {
      await deleteGatBandishMedia(id, entryId, mediaId, collectionName);
      const items = await getGatBandishMedia(id, entryId, collectionName);
      setGatBandishMediaById((prev) => ({ ...prev, [entryId]: items }));
    } catch (e) {
      console.error('Error deleting media:', e);
      alert('Failed to delete. Please try again.');
    }
  };

  const loadRaagData = async () => {
    if (!id) return;

    setLoading(true);
    try {
      let data = await getRaagData(id, collectionName);

      if (!data && id) {
        const compData = await getNotationByCompositionEntryId(id);
        if (compData) {
          const route = compData.musicCollection === 'songs' ? ROUTES.SONG_DETAIL : ROUTES.RAAG_DETAIL;
          navigate(route.replace(':id', compData.musicItemId), { 
            replace: true, 
            state: { ...location.state, compositionId: id } 
          });
          return;
        }
      }

      if (data) {
        setRaagData(data);
        try {
          const uploads = await getRaagUploads(id, collectionName);
          const lastRow = uploads[uploads.length - 1];
          if (!lastRow || lastRow.id || lastRow.url || lastRow.youtubeId) {
            uploads.push({
              type: 'youtube',
              url: '',
              notes: '',
              youtubeId: '',
              fileName: ''
            });
          }
          setUploadRows(uploads);
        } catch (error) {
          console.error("Error loading uploads:", error);
          setUploadRows([{
            type: 'youtube',
            url: '',
            notes: '',
            youtubeId: '',
            fileName: ''
          }]);
        }

        if (currentUser) {
          try {
            const sharedIds = await getSharedSubmissionIdsByInstructor(currentUser.uid);
            setSharedSubmissionIds(sharedIds);
          } catch (sharedError) {
            console.error("Error loading shared IDs:", sharedError);
          }
        }
      } else {
        const initialData: RaagData = {
          id: id,
          name: exercise?.title || (isSongRoute ? "Song" : "Raag"),
          heroImage: "https://images.pexels.com/photos/164743/pexels-photo-164743.jpeg?auto=compress&cs=tinysrgb&w=800",
          detailTable: defaultDetailTable,
          uploads: [],
          notationEntries: []
        };

        try {
          await initializeRaagData(initialData, collectionName);
        } catch (error) {
          console.error("Error saving initial data:", error);
        }

        setRaagData(initialData);
        setUploadRows([]);
      }
    } catch (error) {
      console.error("Error loading raag data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCellClick = (rowIndex: number, field: 'detail' | 'notes', currentValue: string) => {
    setEditingCell({ rowIndex, field });
    setEditValue(currentValue);
  };

  const handleCellSave = async () => {
    if (suppressBlurSaveRef.current) {
      suppressBlurSaveRef.current = false;
      return;
    }
    if (!editingCell || !id || !raagData) return;
    if (editingCell.field === 'feature') return;

    try {
      const baseTable = [...(raagData.detailTable || defaultDetailTable)];
      const currentRow = baseTable[editingCell.rowIndex];
      const shouldNormalizeDetail =
        editingCell.field === "detail" && currentRow && isSwarNotationField(currentRow.feature);
      const valueToSave = shouldNormalizeDetail ? normalizeSwarOrnaments(editValue) : editValue;

      await updateDetailTableCell(id, editingCell.rowIndex, editingCell.field, valueToSave, collectionName);


      const updatedTable = [...baseTable];
      if (!updatedTable[editingCell.rowIndex]) {
        updatedTable[editingCell.rowIndex] = { feature: "", detail: "", notes: "" } as any;
      }
      (updatedTable[editingCell.rowIndex] as any)[editingCell.field] = valueToSave;
      setRaagData({ ...raagData, detailTable: updatedTable });

      setEditingCell(null);
      setEditValue("");
    } catch (error) {
      console.error("Error saving cell:", error);
      alert("Failed to save. Please try again.");
    }
  };

  const handleCellCancel = () => {
    setEditingCell(null);
    setEditValue("");
  };

  const handleAddDetailRow = async () => {
    if (!id || !raagData) return;

    const newRow: RaagDetailTableRow = {
      feature: "",
      detail: "",
      notes: ""
    };

    try {
      await addDetailTableRow(id, newRow, collectionName);
      const updatedTable = [...(raagData.detailTable || []), newRow];
      setRaagData({ ...raagData, detailTable: updatedTable });
    } catch (error) {
      console.error("Error adding detail row:", error);
      alert("Failed to add row. Please try again.");
    }
  };

  const handleDeleteDetailRow = async (rowIndex: number) => {
    if (!id || !raagData) return;

    if (!confirm("Are you sure you want to delete this row?")) {
      return;
    }

    try {
      await deleteDetailTableRow(id, rowIndex, collectionName);
      const updatedTable = (raagData.detailTable || []).filter((_, index) => index !== rowIndex);
      setRaagData({ ...raagData, detailTable: updatedTable });

      // Cancel editing if the deleted row was being edited
      if (editingCell && editingCell.rowIndex === rowIndex) {
        setEditingCell(null);
        setEditValue("");
      }
    } catch (error) {
      console.error("Error deleting detail row:", error);
      alert("Failed to delete row. Please try again.");
    }
  };

  const handleComboboxChange = async (rowIndex: number, value: string) => {
    if (!id || !raagData) return;

    try {
      await updateDetailTableCell(id, rowIndex, 'detail', value, collectionName);
      const updatedTable = [...(raagData.detailTable || [])];
      updatedTable[rowIndex].detail = value;
      setRaagData({ ...raagData, detailTable: updatedTable });
    } catch (error) {
      console.error("Error saving combobox value:", error);
      alert("Failed to save. Please try again.");
    }
  };

  const isComboboxField = (feature: string): boolean => {
    return feature === "Jati" || feature === "Thaat" || feature === "Taal";
  };

  const isSwarNotationField = (feature: string): boolean => {
    return feature === "Pakad" || feature === "Arohan / Avrohan" || feature === "Vadi / Samvadi" || feature === "Nyas" || feature === "Varjit" || feature === "Raagang / Chalan";
  };

  const swarOrnamentPills = useMemo((): Array<{ label: string; insert: string }> => {
    // Details table only needs Meend + Kan
    return [
      { label: "Kan", insert: "/kn /" },
      { label: "Meend", insert: "/md /" },
    ];
  }, []);


  const normalizeApostrophes = (input: string): string =>
    input.replace(/[\u2018\u2019\u02BC\u2032]/g, "'");

  const renderSwarWithSystem = (
    raw: string,
    key: string,
    isSmall: boolean = false,
    hasMukri: boolean = false,
    hasGhasit: boolean = false
  ): React.ReactNode => {
    const swar = normalizeApostrophes(raw);
    const originalSwar = swar;
    const isKomal = /^[rgdn]$/.test(swar);
    const isTeevraMa = swar.toUpperCase() === "M'" || swar === "M'" || originalSwar.includes("'") || originalSwar.includes('\u030D');
    const upperSwar = swar.replace(/['\u030D]/g, '').toUpperCase();

    if (isKomal) {
      return (
        <span key={key} style={{ position: 'relative', display: 'inline-block' }}>
          {upperSwar}
          <span
            style={{
              position: 'absolute',
              bottom: isSmall ? '-1px' : '0px',
              left: '0px',
              width: '100%',
              height: '1px',
              backgroundColor: 'rgb(0, 0, 0)',
            }}
          ></span>
        </span>
      );
    }

    if (isTeevraMa && upperSwar === 'M') {
      const lineTop = isSmall ? '-5px' : '-7px';
      const lineHeight = isSmall ? '6px' : '8px';
      return (
        <span key={key} style={{ position: 'relative', display: 'inline-block' }}>
          <span
            style={{
              position: 'absolute',
              top: lineTop,
              left: '30%',
              transform: 'translateX(-50%)',
              width: '2px',
              height: lineHeight,
              backgroundColor: '#000000',
              borderRadius: '1px',
              zIndex: 10,
            }}
          ></span>
          M
        </span>
      );
    }

    return <span key={key}>{upperSwar}</span>;
  };

  const renderOctaveDot = (swarNode: React.ReactNode, octave: 'lower' | 'higher' | 'double-lower' | 'double-higher' | 'triple-lower' | 'triple-higher', key: string, hasMeend: boolean, hasMukri: boolean = false, hasGhasit: boolean = false) => {
    const isLower = octave.includes('lower');
    const dots = octave.startsWith('triple') ? '...' : octave.startsWith('double') ? '..' : '.';

    if (isLower) {
      return (
        <span key={key} className="notation-octave-lower" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          {swarNode}
          <span className="notation-octave-dot-lower" style={{ position: 'absolute', bottom: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>{dots}</span>
        </span>
      );
    }

    return (
      <span key={key} className="notation-octave-higher" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
        {swarNode}
        <span className="notation-octave-dot-higher" style={{ position: 'absolute', top: '-11px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>{dots}</span>
      </span>
    );
  };

  const renderKan = (superscriptRaw: string, mainRaw: string, key: string, hasMukri: boolean = false, hasGhasit: boolean = false): React.ReactNode => {
    const supLetters = splitKanSuperscriptLetters(superscriptRaw);
    return (
      <span key={key} style={{ position: 'relative', display: 'inline-flex', alignItems: 'flex-start' }}>
        <span
          style={{
            fontSize: '0.65em',
            lineHeight: 1,
            position: 'relative',
            top: '-0.35em',
            marginRight: '1px',
            display: 'inline-flex',
            alignItems: 'flex-start',
            gap: 0,
            letterSpacing: '0em',
          }}
        >
          {supLetters.map((letter, idx) => (
            <React.Fragment key={`${key}-sup-${idx}`}>
              {renderSwarWithSystem(letter, `${key}-sup-${idx}`, true, hasMukri, hasGhasit)}
            </React.Fragment>
          ))}
        </span>
        <span style={{ lineHeight: 1, position: 'relative', display: 'inline-block' }}>
          {renderSwarWithSystem(mainRaw, `${key}-main`, false, hasMukri, hasGhasit)}
        </span>
      </span>
    );
  };

  const renderBracketGroup = (content: string, key: string, hasMeend: boolean): React.ReactNode => {
    const parts = content.split(/\s+/).filter(Boolean);
    const renderedParts = parts.map((p, idx) =>
      renderTextPiece(p, `bracket-${key}-${idx}`, hasMeend, false, false)
    ).filter(Boolean);

    return (
      <span key={key} className="notation-bracket-group">
        {renderedParts.map((part, idx) => (
          <React.Fragment key={`bracket-frag-${key}-${idx}`}>
            {part}
            {idx < renderedParts.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </span>
    );
  };

  const renderTextPiece = (
    pieceRaw: string,
    key: string,
    hasMeend: boolean,
    hasMukri: boolean = false,
    hasGhasit: boolean = false
  ): React.ReactNode => {
    const piece = normalizeApostrophes(pieceRaw).trim();
    if (!piece) return null;

    const lowerMatch = piece.match(/^\.\s*([A-Za-z][''\u030D\u0304\u0305]?)$/);
    if (lowerMatch) {
      const swarNode = renderSwarWithSystem(lowerMatch[1], `${key}-swar`, false, hasMukri, hasGhasit);
      return renderOctaveDot(swarNode, 'lower', key, hasMeend, hasMukri, hasGhasit);
    }

    const higherMatch = piece.match(/^([A-Za-z][''\u030D\u0304\u0305]?)\s*\.$/);
    if (higherMatch) {
      const swarNode = renderSwarWithSystem(higherMatch[1], `${key}-swar`, false, hasMukri, hasGhasit);
      return renderOctaveDot(swarNode, 'higher', key, hasMeend, hasMukri, hasGhasit);
    }

    if (/^[A-Za-z][''\u030D\u0304\u0305]?$/.test(piece)) {
      return renderSwarWithSystem(piece, key, false, hasMukri, hasGhasit);
    }

    return <span key={key}>{piece}</span>;
  };

  const hasMeendMarker = (text: string): boolean => {
    return /\/md\b/i.test(text);
  };

  const renderSwarDetailLine = (text: string, lineKey: string): React.ReactNode => {
    if (!text) return "";

    const parts: React.ReactNode[] = [];
    let key = 0;

    const bracketRegex = /\(([^)]*)\)/g;
    const segments: Array<{ type: 'normal' | 'meend' | 'kan' | 'bracket'; content: string; start: number; end: number }> = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    const bracketMatches: Array<{ index: number; length: number; content: string }> = [];
    while ((match = bracketRegex.exec(text)) !== null) {
      bracketMatches.push({
        index: match.index,
        length: match[0].length,
        content: match[1]
      });
    }

    const markerRegex = /\/(md|kn)(?=\s|,|$)/gi;
    const markerMatches: Array<{ index: number; length: number; type: 'meend' | 'kan' }> = [];
    let markerMatch: RegExpExecArray | null;
    while ((markerMatch = markerRegex.exec(text)) !== null) {
      markerMatches.push({
        index: markerMatch.index,
        length: markerMatch[0].length,
        type: markerMatch[1].toLowerCase() === 'md' ? 'meend' : 'kan'
      });
    }

    const allMarkers: Array<{ index: number; length: number; type: 'meend' | 'kan' | 'bracket'; content?: string }> = [
      ...markerMatches.map(m => ({ ...m, type: m.type as 'meend' | 'kan' })),
      ...bracketMatches.map(m => ({ ...m, type: 'bracket' as const, content: m.content }))
    ].sort((a, b) => a.index - b.index);

    if (allMarkers.length === 0) {
      segments.push({ type: 'normal', content: text, start: 0, end: text.length });
    } else {
      for (let i = 0; i < allMarkers.length; i++) {
        const marker = allMarkers[i];

        if (marker.index > lastIndex) {
          let normalText = text.slice(lastIndex, marker.index).trim();
          normalText = normalText.replace(/,\s*$/, '').trim();
          if (normalText) {
            segments.push({ type: 'normal', content: normalText, start: lastIndex, end: marker.index });
          }
        }

        if (marker.type === 'bracket') {
          const bracketContent = marker.content || '';
          if (bracketContent.trim()) {
            segments.push({
              type: 'bracket',
              content: bracketContent.trim(),
              start: marker.index,
              end: marker.index + marker.length
            });
          }
          lastIndex = marker.index + marker.length;
        } else {
          let markerStart = marker.index + marker.length;
          while (markerStart < text.length && /\s/.test(text[markerStart])) {
            markerStart++;
          }

          let markerEnd = text.length;

          const commaIndex = text.indexOf(',', markerStart);
          const nextMarkerIndex = i < allMarkers.length - 1 ? allMarkers[i + 1].index : text.length;

          if (commaIndex !== -1 && commaIndex < nextMarkerIndex) {
            markerEnd = commaIndex;
          } else {
            markerEnd = nextMarkerIndex;
          }

          const markerContent = text.slice(markerStart, markerEnd).trim();
          let cleanContent = markerContent.replace(/,\s*$/, '').trim();
          cleanContent = cleanContent.replace(/\/\s*$/, '').trim();
          if (cleanContent) {
            segments.push({
              type: marker.type,
              content: cleanContent,
              start: marker.index,
              end: markerEnd
            });
          }
          lastIndex = markerEnd;
        }
      }

      if (lastIndex < text.length) {
        let remainingText = text.slice(lastIndex).trim();
        remainingText = remainingText.replace(/,\s*$/, '').trim();
        if (remainingText) {
          segments.push({ type: 'normal', content: remainingText, start: lastIndex, end: text.length });
        }
      }

      if (allMarkers.length > 0 && allMarkers[0].index > 0) {
        let beforeText = text.slice(0, allMarkers[0].index).trim();
        beforeText = beforeText.replace(/,\s*$/, '').trim();
        if (beforeText && segments[0]?.type !== 'normal') {
          segments.unshift({ type: 'normal', content: beforeText, start: 0, end: allMarkers[0].index });
        }
      }
    }

    segments.forEach((segment) => {
      const textParts = segment.content.split(/\s+/).filter(Boolean);

      if (segment.type === 'meend') {
        const meendParts = textParts.map((p, idx) =>
          renderTextPiece(p, `meend-${key}-${idx}`, true, false, false)
        ).filter(Boolean);

        if (meendParts.length > 0) {
          parts.push(
            <span key={`meend-${key++}`} className="detail-notation-meend-style" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', paddingLeft: '16px', paddingRight: '10px' }}>
                {meendParts.map((part, idx) => (
                  <React.Fragment key={`meend-frag-${key}-${idx}`}>
                    {part}
                    {idx < meendParts.length - 1 ? ' ' : null}
                  </React.Fragment>
                ))}
              </div>
            </span>
          );
        }
      } else if (segment.type === 'kan') {
        let kanParts: string[] = [];
        if (textParts.length >= 2) {
          kanParts = textParts;
        } else if (textParts.length === 1 && textParts[0].length >= 2) {
          kanParts = textParts[0].split('').filter(c => /[A-Za-z]/.test(c));
        }

        if (kanParts.length >= 2) {
          const superscript = kanParts.slice(0, -1).join('');
          const main = kanParts[kanParts.length - 1];
          const kanRendered = renderKan(superscript, main, `kan-${key++}`, false, false);
          parts.push(kanRendered);
          kanParts.slice(2).forEach((p) => {
            const rendered = renderTextPiece(p, `kan-rest-${key++}`, false, false, false);
            if (rendered) parts.push(rendered);
          });
          textParts.slice(1).forEach((p) => {
            const rendered = renderTextPiece(p, `kan-rest-${key++}`, false, false, false);
            if (rendered) parts.push(rendered);
          });
        } else {
          textParts.forEach((p) => {
            const rendered = renderTextPiece(p, `kan-normal-${key++}`, false, false, false);
            if (rendered) parts.push(rendered);
          });
        }
      } else if (segment.type === 'bracket') {
        const bracketRendered = renderBracketGroup(segment.content, `bracket-${key++}`, false);
        parts.push(bracketRendered);
      } else {
        textParts.forEach((p) => {
          const rendered = renderTextPiece(p, `normal-${key++}`, false, false, false);
          if (rendered) parts.push(rendered);
        });
      }
    });

    return (
      <>
        {parts.map((part, idx) => (
          <React.Fragment key={`rendered-part-${idx}`}>
            {idx > 0 ? ' ' : null}
            {part}
          </React.Fragment>
        ))}
      </>
    );
  };

  const renderSwarDetailValue = (text: string): React.ReactNode => {
    if (!text) return "";
    const lines = text.split(/\n/);
    if (lines.length === 1) {
      return renderSwarDetailLine(text, 'line-0');
    }
    return (
      <>
        {lines.map((line, lineIdx) => (
          <div key={`swar-line-${lineIdx}`} style={{ display: 'block', minHeight: line.trim() ? undefined : '0.8em' }}>
            {line.trim() ? renderSwarDetailLine(line, `line-${lineIdx}`) : null}
          </div>
        ))}
      </>
    );
  };

  const normalizeSwarOrnaments = (text: string): string => {
    return text || "";
  };

  const detailTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const suppressBlurSaveRef = useRef<boolean>(false);
  const insertAtCursor = (el: HTMLTextAreaElement | null, insertText: string) => {
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    el.value = next;
    el.focus();
    const cursor = start + insertText.length;
    el.setSelectionRange(cursor, cursor);
    return next;
  };

  const editingRow = useMemo(() => {
    if (!editingCell || !raagData) return null;
    const table = raagData.detailTable || defaultDetailTable;
    return table[editingCell.rowIndex] || null;
  }, [editingCell, raagData, defaultDetailTable]);

  const swarLetterValidation = useMemo(() => {
    if (!editingCell || editingCell.field !== "detail" || !editingRow) {
      return { isValid: true, invalidLetters: [] as string[] };
    }
    if (!isSwarNotationField(editingRow.feature)) {
      return { isValid: true, invalidLetters: [] as string[] };
    }

    const allowed = new Set(["S", "R", "G", "M", "P", "D", "N"]);
    const invalidLetters: string[] = [];
    const letterPattern = /[A-Z]/g;
    let match: RegExpExecArray | null;

    while ((match = letterPattern.exec(editValue)) !== null) {
      const letter = match[0];
      if (!allowed.has(letter) && !invalidLetters.includes(letter)) {
        invalidLetters.push(letter);
      }
    }

    return { isValid: invalidLetters.length === 0, invalidLetters: invalidLetters.sort() };
  }, [editingCell, editingRow, editValue]);

  const swarUnderscoreValidation = useMemo(() => {
    if (!editingCell || editingCell.field !== "detail" || !editingRow) {
      return { isValid: true, warnings: [] as string[] };
    }
    if (!isSwarNotationField(editingRow.feature)) {
      return { isValid: true, warnings: [] as string[] };
    }
    return validateNotationInput(editValue);
  }, [editingCell, editingRow, editValue]);

  const getComboboxOptions = (feature: string): string[] => {
    if (feature === "Jati" || feature === "Jati / Nature") {
      return JAATI_OPTIONS;
    } else if (feature === "Thaat") {
      return THAAT_OPTIONS;
    } else if (feature === "Taal") {
      return COMMON_TAAL_OPTIONS;
    }
    return [];
  };

  const LAYA_OPTIONS = [
    'Vilambit',
    'Madhya',
    'Drut'
  ];

  const handleStartEditName = () => {
    if (!raagData) return;
    setNameValue(raagData.name);
    setEditingName(true);
  };

  const handleSaveName = async () => {
    if (!id || !raagData) return;

    try {
      await updateRaagInfo(id, nameValue.trim(), undefined, undefined, collectionName);
      setRaagData({ ...raagData, name: nameValue.trim() });
      setEditingName(false);
    } catch (error) {
      console.error("Error saving raag name:", error);
      alert("Failed to save name. Please try again.");
    }
  };

  const handleCancelEditName = () => {
    setEditingName(false);
    setNameValue('');
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    if (!id) return;

    setHeroImageUploading(true);
    setHeroImageProgress(null);

    try {
      await handleFileUploadService(
        file,
        (progress) => {
          setHeroImageProgress(progress);
        },
        async (url, type) => {
          try {
            await updateRaagInfo(id, undefined, url, undefined, collectionName);
            if (raagData) {
              setRaagData({ ...raagData, heroImage: url });
            }
            setHeroImageUploading(false);
            setHeroImageProgress(null);
            if (heroImageFileInputRef.current) {
              heroImageFileInputRef.current.value = '';
            }
            setEditingHeroImage(false);
          } catch (error) {
            console.error("Error saving hero image:", error);
            alert("Image uploaded but failed to save. Please try again.");
            setHeroImageUploading(false);
            setHeroImageProgress(null);
          }
        },
        (error) => {
          alert(`Upload failed: ${error}`);
          setHeroImageUploading(false);
          setHeroImageProgress(null);
        }
      );
    } catch (err) {
      console.error('Error uploading hero image:', err);
      alert('Failed to upload image. Please try again.');
      setHeroImageUploading(false);
      setHeroImageProgress(null);
    }
  };

  const handleUpdateHeroImageUrl = async (url: string) => {
    if (!id) return;

    try {
      await updateRaagInfo(id, undefined, url, undefined, collectionName);
      if (raagData) {
        setRaagData({ ...raagData, heroImage: url });
      }
      setEditingHeroImage(false);
    } catch (error) {
      console.error("Error saving hero image URL:", error);
      alert("Failed to save image URL. Please try again.");
    }
  };

  const handleAddUploadRow = () => {
    const newRow: RaagUploadItem = {
      type: 'youtube',
      url: '',
      notes: '',
      youtubeId: ''
    };
    setUploadRows([...uploadRows, newRow]);
  };

  const openAddReferenceModal = () => {
    setAddReferenceForm({ 
      type: 'link', 
      url: '', 
      title: '', 
      notes: '', 
      fileResult: null, 
      fileUploading: false, 
      shareInCommunity: true,
      uploadType: (isInstructor || isSuperAdmin) ? 'Instruction' : 'Practice'
    });
    setAddReferenceModalOpen(true);
  };

  const handleAddReferenceCancel = () => {
    cleanupReferenceModalCamera();
    setAddReferenceModalOpen(false);
    setIsFullScreenRecording(false);
    refRecordingIdRef.current = null;
    setAddReferenceTargetId(null);
    addReferenceFileInputRef.current && (addReferenceFileInputRef.current.value = '');
    setRefPermissionsGranted({ video: false, audio: false });
  };

  const handleAddReferenceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      alert('File size exceeds 50MB limit');
      e.target.value = '';
      return;
    }
    const t = addReferenceForm.type;
    const wantType = t === 'audio' ? 'audio' : t === 'video' ? 'video' : t === 'pdf' ? 'pdf' : 'image';
    const uploadId = 'add_reference_modal';
    setAddReferenceForm(f => ({ ...f, fileUploading: true }));
    try {
      await handleFileUploadService(
        file,
        (progress) => {
          setUploadingFiles(prev => new Map(prev).set(uploadId, progress));
        },
        (url, fileType) => {
          if (wantType === 'video' || wantType === 'audio' || wantType === 'pdf') {
            cleanupReferenceModalCamera();
          }
          setAddReferenceForm(f => ({
            ...f,
            fileResult: { url, fileName: file.name },
            fileUploading: false,
          }));
          setUploadingFiles(prev => {
            const updated = new Map(prev);
            updated.delete(uploadId);
            return updated;
          });
        },
        (err) => {
          alert(err || 'Upload failed');
          setAddReferenceForm(f => ({ ...f, fileUploading: false }));
          setUploadingFiles(prev => {
            const updated = new Map(prev);
            updated.delete(uploadId);
            return updated;
          });
        }
      );
    } catch {
      setAddReferenceForm(f => ({ ...f, fileUploading: false }));
      setUploadingFiles(prev => {
        const updated = new Map(prev);
        updated.delete(uploadId);
        return updated;
      });
    }
    e.target.value = '';
  };

  const handleAddReferenceSave = async () => {
    if (!id) return;
    const f = addReferenceForm;

    if (addReferenceTargetId) {
      if (f.type !== 'link' && !f.fileResult) {
        alert('Please upload a file or verify it finished uploading');
        return;
      }
      if (isLinkType(f.type) && !parseSocialVideo(f.url)) {
        alert('Please enter a valid YouTube, Facebook, Instagram, or TikTok URL');
        return;
      }

      try {
        const payload: any = {
          type: f.type === 'link' ? (parseSocialVideo(f.url)?.type || 'youtube') : f.type,
          url: f.type === 'link' ? (f.url.trim() || '') : (f.fileResult?.url || ''),
          title: f.title || '',
          notes: f.notes || '',
          fileName: f.type !== 'link' ? (f.fileResult?.fileName || '') : undefined,
          youtubeId: f.type === 'link' ? (parseSocialVideo(f.url)?.type === 'youtube' ? parseSocialVideo(f.url)?.id : undefined) : undefined,
          uploadedBy: currentUser?.uid,
          uploadedByName: userDisplayName,
          uploadedAt: new Date().toISOString(),
          uploadType: f.uploadType || 'Performance'
        };

        const mediaId = await addGatBandishMedia(id, addReferenceTargetId, payload, collectionName);

        // Community sharing logic - Only for instructors or SuperAdmins
        if ((isInstructor || isSuperAdmin) && f.shareInCommunity && (f.type === 'video' || f.type === 'audio')) {
          try {
            if (currentUser) {
              await shareInstructorMediaToCommunity(
                currentUser.uid,
                payload.url,
                f.type as 'video' | 'audio',
                payload.fileName || 'Reference',
                0,
                payload.youtubeId,
                mediaId,
                payload.uploadType || 'Instruction',
                payload.title,
                payload.notes,
                `${collectionName}/${id}/gatBandish/${addReferenceTargetId}/media`
              );
              
              setSharedSubmissionIds(prev => {
                const updated = new Set(prev);
                updated.add(mediaId);
                return updated;
              });
            }
          } catch (shareErr) {
            console.error('Error sharing to community:', shareErr);
          }
        }

        setLoadingGatBandishMedia(prev => ({ ...prev, [addReferenceTargetId]: true }));
        const items = await getGatBandishMedia(id, addReferenceTargetId, collectionName);
        setGatBandishMediaById(prev => ({ ...prev, [addReferenceTargetId]: items }));
        setLoadingGatBandishMedia(prev => ({ ...prev, [addReferenceTargetId]: false }));

        alert('Reference added successfully!');
      } catch (e) {
        console.error('Error saving Composition reference:', e);
        alert('Failed to save reference. Please try again.');
      }
    } else {
      if (isLinkType(f.type)) {
        const parsed = parseSocialVideo(f.url);
        if (!parsed) {
          alert('Please enter a valid YouTube, Facebook, Instagram, or TikTok URL');
          return;
        }
        const url = f.url.trim() || (parsed.type === 'youtube' ? `https://www.youtube.com/watch?v=${parsed.id}` : f.url.trim());
        try {
          await addRaagUpload(id, {
            type: parsed.type,
            url,
            youtubeId: parsed.type === 'youtube' ? parsed.id : undefined,
            title: f.title || '',
            notes: f.notes || '',
            uploadedBy: currentUser?.uid,
            uploadedByName: userDisplayName,
            uploadedAt: new Date().toISOString(),
            uploadType: f.uploadType || 'Performance'
          }, collectionName);
        } catch (e) {
          console.error(e);
          alert('Failed to save. Please try again.');
          return;
        }
      } else {
        if (!f.fileResult) {
          alert('Please upload a file');
          return;
        }
        try {
          const mediaId = await addRaagUpload(id, {
            type: f.type,
            url: f.fileResult.url,
            title: f.title || '',
            notes: f.notes || '',
            fileName: f.fileResult.fileName,
            uploadedBy: currentUser?.uid,
            uploadedByName: userDisplayName,
            uploadedAt: new Date().toISOString(),
            uploadType: f.uploadType || 'Performance'
          }, collectionName);

          // Community sharing logic for Raag upload - Only for instructors or SuperAdmins
          if ((isInstructor || isSuperAdmin) && f.shareInCommunity && (f.type === 'video' || f.type === 'audio')) {
            try {
              if (currentUser) {
                await shareInstructorMediaToCommunity(
                  currentUser.uid,
                  f.fileResult.url,
                  f.type as 'video' | 'audio',
                  f.fileResult.fileName,
                  0,
                  undefined,
                  mediaId,
                  f.uploadType || 'Instruction',
                  f.title,
                  f.notes,
                  `${collectionName}/${id}/uploads`
                );
                
                setSharedSubmissionIds(prev => {
                  const updated = new Set(prev);
                  updated.add(mediaId);
                  return updated;
                });
              }
            } catch (shareErr) {
              console.error('Error sharing to community:', shareErr);
            }
          }
        } catch (e) {
          console.error(e);
          alert('Failed to save. Please try again.');
          return;
        }
      }

      cleanupReferenceModalCamera();

      try {
        const uploads = await getRaagUploads(id, collectionName);
        const last = uploads[uploads.length - 1];
        if (!last || last.id || last.url || last.youtubeId) {
          uploads.push({ type: 'youtube', url: '', notes: '', youtubeId: '', fileName: '' });
        }
        setUploadRows(uploads);
        alert('Saved successfully!');
      } catch (err) {
        console.error('Error reloading uploads:', err);
      }
    }

    cleanupReferenceModalCamera();
    setAddReferenceModalOpen(false);
    setIsFullScreenRecording(false);
    refRecordingIdRef.current = null;
    setAddReferenceTargetId(null);
    setAddReferenceForm({ 
      type: 'link', 
      url: '', 
      title: '', 
      notes: '', 
      fileResult: null, 
      fileUploading: false, 
      shareInCommunity: true,
      uploadType: (isInstructor || isSuperAdmin) ? 'Instruction' : 'Practice'
    });
    addReferenceFileInputRef.current && (addReferenceFileInputRef.current.value = '');
    setRefPermissionsGranted({ video: false, audio: false });
  };

  const handleSelectFromMediaLibrary = (uploadItem: RaagUploadItem) => {
    if (uploadItem.url || (uploadItem.type === 'youtube' && uploadItem.youtubeId)) {
      setSelectedMedia(uploadItem);
    }
  };

  const handleLikeGbMedia = async (entryId: string, mediaItem: any) => {
    if (!currentUser || !mediaItem.id) return;

    const isLiked = !!mediaItem.likes?.[currentUser.uid];
    const newLikes = { ...(mediaItem.likes || {}) };
    if (isLiked) {
      delete newLikes[currentUser.uid];
    } else {
      newLikes[currentUser.uid] = true;
    }
    const newLikesCount = Object.keys(newLikes).length;

    setGatBandishMediaById(prev => {
      const items = prev[entryId] || [];
      const updatedItems = items.map(item => 
        item.id === mediaItem.id ? { ...item, likes: newLikes, likesCount: newLikesCount } : item
      );
      return { ...prev, [entryId]: updatedItems };
    });

    try {
      const parentPath = [collectionName, id, 'gatBandish', entryId];
      await toggleLike('media', mediaItem.id, currentUser.uid, parentPath);
    } catch (error) {
      console.error('Error liking composition media:', error);
      // Revert on error
      setGatBandishMediaById(prev => {
        const items = prev[entryId] || [];
        const updatedItems = items.map(item => 
          item.id === mediaItem.id ? mediaItem : item
        );
        return { ...prev, [entryId]: updatedItems };
      });
    }
  };

  const handleLikeSavedMedia = async (mediaItem: any) => {
    if (!currentUser || !mediaItem.id) return;

    const isLiked = !!mediaItem.likes?.[currentUser.uid];
    const newLikes = { ...(mediaItem.likes || {}) };
    if (isLiked) {
      delete newLikes[currentUser.uid];
    } else {
      newLikes[currentUser.uid] = true;
    }
    const newLikesCount = Object.keys(newLikes).length;

    setUploadRows(prev => prev.map(row => 
      row.id === mediaItem.id ? { ...row, likes: newLikes, likesCount: newLikesCount } : row
    ));

    try {
      await toggleLike('uploads', mediaItem.id, currentUser.uid, [collectionName, id!]);
    } catch (error) {
      console.error('Error liking saved media:', error);
      setUploadRows(prev => prev.map(row => row.id === mediaItem.id ? mediaItem : row));
    }
  };

  const handleRemovePreview = (previewId: string) => {
    setPreviewItems(previewItems.filter(item => item.id !== previewId));
  };

  const handleUploadChange = (index: number, field: keyof RaagUploadItem, value: any) => {
    const updated = [...uploadRows];
    updated[index] = { ...updated[index], [field]: value };


    if (field === 'url' && value) {
      const youtubeId = extractYouTubeId(value);
      if (youtubeId) {
        updated[index].type = 'youtube';
        updated[index].youtubeId = youtubeId;
      }
    }

    setUploadRows(updated);
  };


  const isRowUploading = (index: number): boolean => {
    return Array.from(uploadingFiles.values()).some(file =>
      file.id.startsWith(`${index}_`) ||
      file.id.startsWith(`recording_${index}_`) ||
      file.id.startsWith(`photo_${index}_`)
    );
  };

  const handleSaveUpload = async (index: number) => {
    if (!id) return;

    const upload = uploadRows[index];

    if (isRowUploading(index)) {
      alert("Please wait for the upload to complete before saving.");
      return;
    }

    if (!upload.url && !upload.youtubeId) {
      alert("Please upload a file, record media, or provide a YouTube link");
      return;
    }

    try {
      const url =
        upload.url ||
        (upload.type === 'youtube' && upload.youtubeId
          ? `https://www.youtube.com/watch?v=${upload.youtubeId}`
          : '');

      const uploadData: RaagUploadItem = {
        type: upload.type,
        url,
        notes: upload.notes || '',
        ...(upload.youtubeId ? { youtubeId: upload.youtubeId } : {}),
        ...(upload.fileName ? { fileName: upload.fileName } : {}),
        uploadedBy: currentUser?.uid,
        uploadedByName: userDisplayName,
        uploadedAt: new Date().toISOString()
      };

      if (upload.id) {
        await updateRaagUpload(id, upload.id, uploadData, collectionName);
      } else {
        await addRaagUpload(id, uploadData, collectionName);
      }


      if (streamRefs.current.has(index)) {
        streamRefs.current.get(index)?.getTracks().forEach(track => track.stop());
        streamRefs.current.delete(index);
      }
      mediaRecorderRefs.current.delete(index);
      chunksRefs.current.delete(index);
      setCameraActive(prev => {
        const updated = new Map(prev);
        updated.delete(index);
        return updated;
      });
      setIsRecording(prev => {
        const updated = new Map(prev);
        updated.delete(index);
        return updated;
      });
      setMediaType(prev => {
        const updated = new Map(prev);
        updated.delete(index);
        return updated;
      });

      try {
        const uploads = await getRaagUploads(id, collectionName);
        const lastRow = uploads[uploads.length - 1];
        if (!lastRow || lastRow.id || lastRow.url || lastRow.youtubeId) {
          uploads.push({
            type: 'youtube',
            url: '',
            notes: '',
            youtubeId: '',
            fileName: ''
          });
        }
        setUploadRows(uploads);
      } catch (error) {
        console.error("Error reloading uploads:", error);
        const updated = [...uploadRows];
        updated[index] = {
          type: 'youtube',
          url: '',
          notes: '',
          youtubeId: '',
          fileName: ''
        };
        setUploadRows(updated);
      }

      alert("Saved successfully!");
    } catch (error) {
      console.error("Error saving upload:", error);
      alert("Failed to save. Please try again.");
    }
  };

  const handleDeleteUpload = async (index: number) => {
    if (!id) return;

    const upload = uploadRows[index];
    if (upload.id) {
      try {
        await deleteRaagUpload(id, upload.id, collectionName);
      } catch (error) {
        console.error("Error deleting upload:", error);
      }
    }


    if (streamRefs.current.has(index)) {
      streamRefs.current.get(index)?.getTracks().forEach(track => track.stop());
      streamRefs.current.delete(index);
    }
    mediaRecorderRefs.current.delete(index);
    chunksRefs.current.delete(index);
    setCameraActive(prev => {
      const updated = new Map(prev);
      updated.delete(index);
      return updated;
    });
    setIsRecording(prev => {
      const updated = new Map(prev);
      updated.delete(index);
      return updated;
    });

    const updated = uploadRows.filter((_, i) => i !== index);
    setUploadRows(updated);
  };



  const startCamera = async (index: number, type: 'video' | 'audio' | 'image') => {
    try {
      let videoRef = videoPreviewRefs.current.get(index);
      if (!videoRef && (type === 'video' || type === 'image')) {
        await new Promise(resolve => setTimeout(resolve, 100));
        videoRef = videoPreviewRefs.current.get(index);
      }

      const stream = await startCameraService(type, videoRef || undefined);
      streamRefs.current.set(index, stream);

      if (videoRef && (type === 'video' || type === 'image')) {
        videoRef.srcObject = stream;
        videoRef.muted = true;
        videoRef.play().catch(err => {
          console.error('Video play error:', err);
        });
      }

      setCameraActive(prev => {
        const updated = new Map(prev);
        updated.set(index, true);
        return updated;
      });
      setMediaType(prev => {
        const updated = new Map(prev);
        updated.set(index, type);
        return updated;
      });
    } catch (err: any) {
      console.error('Media access error:', err);
      const message = err?.message || `Unable to access ${type}. Please check permissions.`;
      alert(message);
      setCameraActive(prev => {
        const updated = new Map(prev);
        updated.set(index, false);
        return updated;
      });
      throw err;
    }
  };

  const stopCamera = (index: number) => {
    const stream = streamRefs.current.get(index);
    const videoRef = videoPreviewRefs.current.get(index);
    stopCameraService(stream || null, videoRef || undefined);
    streamRefs.current.delete(index);
    setCameraActive(prev => {
      const updated = new Map(prev);
      updated.set(index, false);
      return updated;
    });
  };

  const capturePhoto = async (index: number) => {
    const videoRef = videoPreviewRefs.current.get(index);
    if (!videoRef) {
      alert('Camera not ready');
      return;
    }

    const uploadId = `photo_${index}_${Date.now()}`;

    await capturePhotoService(
      videoRef,
      (progress) => {
        setUploadingFiles(prev => new Map(prev).set(uploadId, progress));
      },
      (url) => {
        const updated = [...uploadRows];
        updated[index].type = 'image';
        updated[index].url = url;
        updated[index].fileName = `photo_${Date.now()}.png`;
        setUploadRows(updated);
        setTimeout(() => {
          setUploadingFiles(prev => {
            const updated = new Map(prev);
            updated.delete(uploadId);
            return updated;
          });
        }, 2000);
      },
      (error) => {
        setUploadingFiles(prev => {
          const updated = new Map(prev);
          const item = updated.get(uploadId);
          if (item) {
            item.status = 'failed';
            item.error = error;
          }
          return updated;
        });
      }
    );
  };

  const startRecording = async (index: number, type: 'video' | 'audio') => {
    const isCamActive = cameraActive.get(index);
    if (!isCamActive) {
      await startCamera(index, type);
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    try {
      const stream = streamRefs.current.get(index);
      if (!stream) {
        console.error('No stream available');
        return;
      }

      const recordingId = `recording_${index}_${Date.now()}`;
      const fileName = createRecordingFileName(type);

      if (index === 998) {
        refRecordingIdRef.current = recordingId;
      }

      const mediaRecorder = await startChunkedRecording(stream, {
        recordingId,
        fileName,
        mediaType: type,
        onChunkAvailable: (chunk, chunkIndex) => {
          const chunks = chunksRefs.current.get(index) || [];
          chunks.push(chunk);
          chunksRefs.current.set(index, chunks);
        },
        onProgress: (progress) => {
          setUploadingFiles(prev => new Map(prev).set(recordingId, progress));
        },
        onComplete: async (url) => {
          console.log('✅ Recording uploaded to Cloudinary:', url);


          if (index === 999) {
            setInlineFormData(prev => ({
              ...prev,
              audioUrl: url,
              audioFileName: fileName
            }));
            setTimeout(() => {
              setUploadingFiles(prev => {
                const updated = new Map(prev);
                updated.delete(recordingId);
                return updated;
              });
            }, 2000);
            alert('Audio recording uploaded! Fill in the details and click Save.');
          } else if (index === 998) {
            setAddReferenceForm(prev => ({
              ...prev,
              fileResult: { url, fileName },
              fileUploading: false
            }));
            setTimeout(() => {
              setUploadingFiles(prev => {
                const updated = new Map(prev);
                updated.delete(recordingId);
                return updated;
              });
              setIsFullScreenRecording(false);
              refRecordingIdRef.current = null;
            }, 500);
          } else {
            const updated = [...uploadRows];
            updated[index].type = type;
            updated[index].url = url;
            updated[index].fileName = fileName;
            setUploadRows(updated);

            setTimeout(() => {
              setUploadingFiles(prev => {
                const updated = new Map(prev);
                updated.delete(recordingId);
                return updated;
              });
            }, 2000);

            alert('Recording uploaded! Click Save to save with notes.');
          }
        },
        onError: (error) => {
          console.error('Recording error:', error);
          setUploadingFiles(prev => {
            const updated = new Map(prev);
            const item = updated.get(recordingId);
            if (item) {
              item.status = 'failed';
              item.error = error;
            }
            return updated;
          });
          alert(`Recording failed: ${error}`);
        }
      });

      mediaRecorderRefs.current.set(index, mediaRecorder);
      setIsRecording(prev => {
        const updated = new Map(prev);
        updated.set(index, true);
        return updated;
      });

    } catch (err) {
      console.error('Recording error:', err);
      alert('Unable to start recording');
    }
  };

  const stopRecording = (index: number) => {
    const mediaRecorder = mediaRecorderRefs.current.get(index);
    if (mediaRecorder && isRecording.get(index)) {
      console.log('⏹️ Stopping recording...');
      stopRecordingService(mediaRecorder);
      setIsRecording(prev => {
        const updated = new Map(prev);
        updated.set(index, false);
        return updated;
      });
    }
  };

  const handleFileUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const uploadId = `${index}_${Date.now()}_${file.name}`;

    await handleFileUploadService(
      file,
      (progress) => {
        setUploadingFiles(prev => new Map(prev).set(uploadId, progress));
      },
      (url, fileType) => {
        const updated = [...uploadRows];
        updated[index].type = fileType as 'video' | 'audio' | 'image';
        updated[index].url = url;
        const urlParts = url.split('/');
        const fileNameFromUrl = urlParts[urlParts.length - 1].split('?')[0];
        updated[index].fileName = fileNameFromUrl || `${fileType}_${Date.now()}.${fileType === 'image' ? 'png' : 'webm'}`;
        setUploadRows(updated);
        setTimeout(() => {
          setUploadingFiles(prev => {
            const updated = new Map(prev);
            updated.delete(uploadId);
            return updated;
          });
        }, 2000);
      },
      (error) => {
        setUploadingFiles(prev => {
          const updated = new Map(prev);
          const item = updated.get(uploadId);
          if (item) {
            item.status = 'failed';
            item.error = error;
          }
          return updated;
        });
      }
    );

    e.target.value = '';
  };

  const handleShareToCommunity = async (item: RaagUploadItem | GatBandishMediaItem) => {
    if (!currentUser || !id) return;

    if (!(isInstructor || isSuperAdmin)) return;

    if (!(item.type === 'video' || item.type === 'audio' || item.type === 'youtube')) {
      alert('Only video and audio media can be shared to the community.');
      return;
    }

    try {
      if (item.uploadedBy && item.uploadedBy !== currentUser.uid) {
        await shareRecordingToCommunity(
          item.id || `manual_${Date.now()}`,
          item.uploadedBy,
          currentUser.uid,
          item.url || '',
          (item.type === 'youtube' ? 'video' : item.type) as 'video' | 'audio',
          item.fileName || item.title || 'Shared Media',
          item.fileSize || 0,
          raagData?.name || '',
          id,
          item.uploadType,
          item.title || '',
          item.notes || '',
          item.parentCategoryId 
            ? `${collectionName}/${id}/gatBandish/${item.parentCategoryId}/media`
            : `${collectionName}/${id}/uploads`
        );
      } else {
        await shareInstructorMediaToCommunity(
          currentUser.uid,
          item.url || '',
          (item.type === 'youtube' ? 'video' : item.type) as 'video' | 'audio',
          item.fileName || item.title || 'Shared Media',
          item.fileSize || 0,
          item.youtubeId,
          item.id || `manual_${Date.now()}`,
          item.uploadType || 'Instruction',
          item.title || '',
          item.notes || '',
          item.parentCategoryId 
            ? `${collectionName}/${id}/gatBandish/${item.parentCategoryId}/media`
            : `${collectionName}/${id}/uploads`
        );
      }
      if (item.id) {
        setSharedSubmissionIds(prev => {
          const updated = new Set(prev);
          updated.add(item.id!);
          return updated;
        });
      }
      alert('Media shared to Community successfully!');
    } catch (error) {
      console.error('Error sharing to community:', error);
      alert('Failed to share media. Please try again.');
    }
  };

  const handleUnshareFromCommunity = async (item: RaagUploadItem | GatBandishMediaItem) => {
    if (!currentUser || !id || !item.id) return;

    if (!(isInstructor || isSuperAdmin)) return;

    try {
      await unshareFromCommunity(item.id);

      setSharedSubmissionIds(prev => {
        const updated = new Set(prev);
        updated.delete(item.id!);
        return updated;
      });

      alert('Media removed from Community successfully!');
    } catch (error) {
      console.error('Error unsharing from community:', error);
      alert('Failed to remove media from Community. Please try again.');
    }
  };

  const handleAddNotation = () => {
    const currentTabPath = activeTab === 'bandish' ? '/notation' : '/details';
    const basePath = isSongRoute ? '/song' : isTaalRoute ? '/taal' : '/raag';
    const route = isSongRoute ? ROUTES.ADD_SONG_NOTATION_NEW : isTaalRoute ? ROUTES.ADD_TAAL_NOTATION_NEW : ROUTES.ADD_NOTATION_NEW;
    navigate(route.replace(':raagId', id || ''), {
      replace: true,
      state: {
        ...(location.state as object),
        returnTo: `${basePath}/${id || ''}${currentTabPath}`,
        raagId: id,
        collectionName: collectionName
      },
    });
  };

  const handleAddNotationForGatBandish = (gatBandishEntryId: string) => {
    const currentTabPath = activeTab === 'bandish' ? '/notation' : '/details';
    const basePath = isSongRoute ? '/song' : isTaalRoute ? '/taal' : '/raag';
    const route = isSongRoute ? ROUTES.ADD_SONG_NOTATION_NEW : isTaalRoute ? ROUTES.ADD_TAAL_NOTATION_NEW : ROUTES.ADD_NOTATION_NEW;
    navigate(route.replace(':raagId', id || ''), {
      replace: true,
      state: {
        ...(location.state as object),
        returnTo: `${basePath}/${id || ''}${currentTabPath}`,
        raagId: id,
        gatBandishEntryId,
        collectionName: collectionName
      },
    });
  };

  const handleShowInlineForm = () => {
    setShowInlineForm(true);
    setInlineFormData({
      type: '',
      name: '',
      taal: '',
      taala: '',
      jati: '',
      laya: '',
      prasang: '',
      audioUrl: '',
      audioFileName: '',
      category: 'gat_bandish',
    });
    setEditingGatBandishId(null);
    audioRecorderIndex.current = -1;
  };

  const handleEditGatBandish = (entry: GatBandishEntry) => {
    setInlineFormData({
      type: entry.type || '',
      name: entry.name || '',
      taal: entry.taal || '',
      taala: '',
      jati: '',
      laya: entry.laya || '',
      prasang: entry.prasang || '',
      audioUrl: entry.audioUrl || '',
      audioFileName: entry.audioFileName || '',
      category: entry.type === 'Aalap' ? 'aalap' : 'gat_bandish',
    });
    setEditingGatBandishId(entry.id!);
    setShowInlineForm(true);
    audioRecorderIndex.current = -1;
  };

  const handleCloseInlineForm = () => {
    setShowInlineForm(false);
    setEditingGatBandishId(null);
    if (audioRecorderIndex.current >= 0) {
      const index = audioRecorderIndex.current;
      if (streamRefs.current.has(index)) {
        streamRefs.current.get(index)?.getTracks().forEach(track => track.stop());
        streamRefs.current.delete(index);
      }
      mediaRecorderRefs.current.delete(index);
      chunksRefs.current.delete(index);
      setCameraActive(prev => {
        const updated = new Map(prev);
        updated.delete(index);
        return updated;
      });
      setIsRecording(prev => {
        const updated = new Map(prev);
        updated.delete(index);
        return updated;
      });
    }
  };

  const handleSaveGatBandish = async () => {
    if (!id) return;
    if (!inlineFormData.type || !inlineFormData.name) {
      alert('Please enter Type and Name');
      return;
    }
    if (SHOW_AUDIO_FIELD && !inlineFormData.audioUrl) {
      alert('Please upload or record audio');
      return;
    }

    setSavingGatBandish(true);
    try {
      let taalValue = inlineFormData.taal;

      if (isCarnatic && inlineFormData.category === 'gat_bandish') {
        const taala = inlineFormData.taala;
        const jatiId = inlineFormData.jati;
        const jati = CARNATIC_JATI_OPTIONS.find(j => j.id === jatiId) || CARNATIC_JATI_OPTIONS[1]; // default Chatusra

        if (taala) {
          const totalBeats = getCarnaticTotalBeats(taala, jati.beats);
          taalValue = `${taala} - ${jati.label} Jati — ${totalBeats} beats`;
        }
      }

      const entryToSave: any = {
        type: inlineFormData.category === 'aalap' ? 'Aalap' : inlineFormData.type,
        name: inlineFormData.name,
        ...(taalValue ? { taal: taalValue } : {}),
        ...(inlineFormData.laya ? { laya: inlineFormData.laya } : {}),
        ...(SHOW_PRASANG_FIELD && inlineFormData.prasang ? { prasang: inlineFormData.prasang } : {}),
        ...(SHOW_AUDIO_FIELD && inlineFormData.audioUrl ? { audioUrl: inlineFormData.audioUrl } : {}),
        ...(SHOW_AUDIO_FIELD && inlineFormData.audioFileName ? { audioFileName: inlineFormData.audioFileName } : {}),
      };

      if (editingGatBandishId) {
        await updateGatBandishEntry(id, editingGatBandishId, entryToSave, collectionName);
        const notationId = `gatBandish_${editingGatBandishId}`;
        const beatsMatch = taalValue && (taalValue.match(/(\d+)\s*beats?/i) || taalValue.match(/\((\d+)\)$/));
        const newBeats = beatsMatch ? parseInt(beatsMatch[1], 10) : null;
        if (newBeats != null) {
          try {
            const existingNotation = await getRaagNotationById(id, notationId, collectionName);
            if (existingNotation?.notationData) {
              await updateRaagNotation(id, notationId, {
                ...existingNotation.notationData,
                beatsPerCycle: newBeats,
              }, collectionName);
            }
          } catch (err) {
            console.warn('Could not update notation beats after composition taal change:', err);
          }
        }
        await loadGatBandishEntries();
        await loadNotationEntries();
        handleCloseInlineForm();
        alert('Composition updated successfully!');
      } else {
        await addGatBandishEntry(id, entryToSave, collectionName);
        await loadGatBandishEntries();
        handleCloseInlineForm();
        alert('Composition saved successfully!');
      }
    } catch (error) {
      console.error('Error saving Composition:', error);
      alert('Failed to save Composition. Please try again.');
    } finally {
      setSavingGatBandish(false);
    }
  };

  const handleDeleteGatBandish = async (entryId: string, entryName?: string) => {
    if (!id) return;

    setDeleteConfirmation({
      isOpen: true,
      title: t('deleteComposition.title'),
      message: t('deleteComposition.confirmMessage') + ' ' + t('deleteComposition.cannotUndo'),
      itemName: entryName,
      onConfirm: async () => {
        try {
          await deleteGatBandishEntry(id, entryId, collectionName);
          await loadGatBandishEntries();
          // alert('Composition deleted successfully!');
        } catch (error) {
          console.error('Error deleting composition:', error);
          alert('Failed to delete composition. Please try again.');
        }
      }
    });
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
      alert('Please select an audio file');
      return;
    }

    setAudioUploading(true);
    setAudioProgress(null);

    const uploadId = `gatbandish_audio_${Date.now()}`;

    try {
      await handleFileUploadService(
        file,
        (progress) => {
          setAudioProgress(progress);
        },
        (url, fileType) => {
          setInlineFormData(prev => ({
            ...prev,
            audioUrl: url,
            audioFileName: file.name
          }));
          setAudioUploading(false);
          setAudioProgress(null);
          if (audioFileInputRef.current) {
            audioFileInputRef.current.value = '';
          }
        },
        (error) => {
          alert(`Upload failed: ${error}`);
          setAudioUploading(false);
          setAudioProgress(null);
        }
      );
    } catch (err) {
      console.error('Error uploading audio:', err);
      alert('Failed to upload audio. Please try again.');
      setAudioUploading(false);
      setAudioProgress(null);
    }
  };

  const handleStartAudioRecording = async () => {
    const index = 999;
    audioRecorderIndex.current = index;
    await startCamera(index, 'audio');
    await new Promise(resolve => setTimeout(resolve, 500));
    await startRecording(index, 'audio');
  };

  const handleStopAudioRecording = () => {
    if (audioRecorderIndex.current >= 0) {
      stopRecording(audioRecorderIndex.current);
    }
  };

  const initiateRefRecordingPermissions = async (type: 'audio' | 'video'): Promise<boolean> => {
    try {
      const index = 998;
      await startCamera(index, type);

      setRefPermissionsGranted(prev => ({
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

  const handleStartAddRefRecording = async (type: 'audio' | 'video') => {
    const index = 998;

    if (!refPermissionsGranted[type]) {
      const granted = await initiateRefRecordingPermissions(type);
      if (!granted) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
      await startRecording(index, type);
    } else {
      if (!cameraActive.get(index)) {
        await startCamera(index, type);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      await startRecording(index, type);
    }

    setIsFullScreenRecording(true);
  };

  const handleStopAddRefRecording = () => {
    stopRecording(998);
  };

  const handleDuplicateNotation = async (notationId: string, rowIndex?: number) => {
    if (!id) return;

    const entry = notationEntries.find(n => n.id === notationId);
    let sectionLabel: string | undefined;
    if (rowIndex !== undefined && entry && entry.notationData && entry.notationData.notationRows) {
      const row = entry.notationData.notationRows[rowIndex];
      if (row && row.sectionLabel) {
        sectionLabel = row.sectionLabel;
      }
    }

    try {
      if (rowIndex !== undefined && sectionLabel) {
        await duplicateRaagNotationSection(id, notationId, sectionLabel, collectionName);
        alert(`Section "${sectionLabel}" duplicated successfully!`);
      } else {
        await duplicateRaagNotation(id, notationId, collectionName);
        alert('Notation entry duplicated successfully!');
      }
      await loadNotationEntries();
      setOpenActionMenu(null);
    } catch (error) {
      console.error('Error duplicating notation:', error);
      alert('Failed to duplicate notation. Please try again.');
    }
  };

  const [duplicatingSystemRaag, setDuplicatingSystemRaag] = useState(false);
  const handleDuplicateSystemRaag = async () => {
    if (!id || !currentUser) return;
    try {
      setDuplicatingSystemRaag(true);
      const newId = await duplicateRaag(id, currentUser.uid, collectionName);
      const detailRoute = isSongRoute
        ? ROUTES.SONG_DETAIL.replace(':id', newId)
        : ROUTES.RAAG_DETAIL.replace(':id', newId);
      navigate(detailRoute, {
        replace: true,
        state: location.state,
      });
      alert(`Duplicated to your library. You can edit this copy.`);
    } catch (error) {
      console.error('Error duplicating system raag:', error);
      alert('Failed to duplicate. Please try again.');
    } finally {
      setDuplicatingSystemRaag(false);
    }
  };

  const [hidingSystemRaag, setHidingSystemRaag] = useState(false);
  const handleHideSystemRaag = async () => {
    if (!id || !currentUser) return;
    try {
      setHidingSystemRaag(true);
      await hideSystemDefaultItemForUser(currentUser.uid, isSongRoute ? 'song' : isTaalRoute ? 'taal' : 'raag', id);
      const category = (location.state as any)?.category || 'raag';
      navigate(`${ROUTES.LIBRARY}/${category}`);
    } catch (error) {
      console.error('Error hiding system raag:', error);
      alert('Failed to hide. Please try again.');
    } finally {
      setHidingSystemRaag(false);
    }
  };

  const [unhidingSystemRaag, setUnhidingSystemRaag] = useState(false);
  const handleUnhideSystemRaag = async () => {
    if (!id || !currentUser) return;
    try {
      setUnhidingSystemRaag(true);
      await unhideSystemDefaultItemForUser(currentUser.uid, isSongRoute ? 'song' : isTaalRoute ? 'taal' : 'raag', id);
      setUserData((prev) => {
        if (!prev) return prev;
        const typeKey = isSongRoute ? 'song' : isTaalRoute ? 'taal' : 'raag';
        const hidden = prev.hiddenSystemDefaults || {};
        const existing = hidden[typeKey] || [];
        return {
          ...prev,
          hiddenSystemDefaults: {
            ...hidden,
            [typeKey]: existing.filter((x) => x !== id),
          },
        } as User;
      });
      alert(`Unhidden. This system ${isSongRoute ? 'song' : isTaalRoute ? 'taal' : 'raag'} will appear in your Library again.`);
    } catch (error) {
      console.error('Error unhiding system raag:', error);
      alert('Failed to unhide. Please try again.');
    } finally {
      setUnhidingSystemRaag(false);
    }
  };

  const handleEditNotation = (entry: any, rowIndex?: number, row?: any) => {
    if (!id) return;
    const currentTabPath = activeTab === 'bandish' ? '/notation' : '/details';
    const basePath = isSongRoute ? '/song' : isTaalRoute ? '/taal' : '/raag';
    const route = isSongRoute ? ROUTES.ADD_SONG_NOTATION_NEW : isTaalRoute ? ROUTES.ADD_TAAL_NOTATION_NEW : ROUTES.ADD_NOTATION_NEW;
    navigate(route.replace(':raagId', id || ''), {
      replace: true,
      state: {
        ...(location.state as object),
        returnTo: `${basePath}/${id || ''}${currentTabPath}`,
        raagId: id,
        collectionName: collectionName,
        editNotation: entry,
        editRowIndex: rowIndex,
        editRow: row
      }
    });
    setOpenActionMenu(null);
  };

  const handleDeleteNotation = async (notationId: string, rowIndex?: number) => {
    if (!id) return;

    const entry = notationEntries.find(n => n.id === notationId);
    let sectionLabel: string | undefined;
    if (rowIndex !== undefined && entry && entry.notationData && entry.notationData.notationRows) {
      const row = entry.notationData.notationRows[rowIndex];
      if (row && row.sectionLabel) {
        sectionLabel = row.sectionLabel;
      }
    }

    const title = rowIndex !== undefined ? (sectionLabel ? 'Delete Section' : 'Delete Row') : 'Delete Notation';
    const message = rowIndex !== undefined
      ? (sectionLabel ? `Are you sure you want to delete the entire section "${sectionLabel}"?` : 'Are you sure you want to delete this notation row?')
      : 'Are you sure you want to delete this notation entry?';

    setDeleteConfirmation({
      isOpen: true,
      title,
      message,
      itemName: sectionLabel,
      onConfirm: async () => {
        try {
          if (rowIndex !== undefined && sectionLabel) {
            await deleteRaagNotationSection(id, notationId, sectionLabel, collectionName);
          } else {
            await deleteRaagNotation(id, notationId, rowIndex, collectionName);
          }
          await loadNotationEntries();
          setOpenActionMenu(null);
          // alert(rowIndex !== undefined ? (sectionLabel ? 'Section deleted successfully!' : 'Notation row deleted successfully!') : 'Notation deleted successfully!');
        } catch (error) {
          console.error('Error deleting notation:', error);
          alert('Failed to delete notation. Please try again.');
        }
      }
    });
  };

  const mergeNotationEntries = (entries: any[]): any | null => {
    if (entries.length === 0) return null;

    const mergedNotation: Record<string, any> = {};
    const mergedSectionLabels: Record<string, string> = {};
    let beatsPerCycle = 16;

    entries.forEach((entry, index) => {
      const notationData = entry.notationData;
      if (!notationData) return;

      if (index === 0 && notationData.beatsPerCycle) {
        beatsPerCycle = notationData.beatsPerCycle;
      }

      if (notationData.notation) {
        Object.keys(notationData.notation).forEach((key) => {
          if (mergedNotation[key]) {
            const uniqueKey = `${index}_${key}`;
            mergedNotation[uniqueKey] = { ...notationData.notation[key] };
          } else {
            mergedNotation[key] = { ...notationData.notation[key] };
          }
        });
      }

      if (notationData.sectionLabels) {
        Object.keys(notationData.sectionLabels).forEach((phraseId) => {
          if (!mergedSectionLabels[phraseId]) {
            mergedSectionLabels[phraseId] = notationData.sectionLabels[phraseId];
          }
        });
      }
    });

    return {
      notationId: 'merged-notation',
      notation: mergedNotation,
      sectionLabels: mergedSectionLabels,
      beatsPerCycle: beatsPerCycle
    };
  };

  if (loading) {
    return <SkeletonLoader type="detail-page" />;
  }

  if (!raagData) {
    return <div className="raag-detail-error">Item not found</div>;
  }

  const isSong = raagData.musicSubStyleTypes?.some(t => t.toLowerCase() === 'songs') || (location.state as any)?.category === 'songs';
  const isTaal = isTaalRoute || (location.state as any)?.category === 'taal';


  const mergedNotation = mergeNotationEntries(notationEntries);

  const formatDuration = (seconds: number): string => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const savedMediaItems = uploadRows.filter(item =>
    item.id && (item.url || item.youtubeId)
  );

  const handleBack = () => {
    const s = location.state as { collectionId?: string; category?: string; from?: string; fromAddNotation?: boolean } | undefined;

    if (s?.fromAddNotation && !s?.collectionId && !s?.from && !s?.category) {
      navigate(`${ROUTES.LIBRARY}/${routePrefix}${routePrefix === 'raag' ? '' : 's'}`);
      return;
    }
    if (s?.collectionId) {
      navigate(ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', s.collectionId), {
        state: { from: s.from, category: s.category },
      });
      return;
    }
    if (s?.category) {
      navigate(`${ROUTES.LIBRARY}/${s.category}`);
      return;
    }
    if (typeof s?.from === 'string') {
      navigate(s.from);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(`${ROUTES.LIBRARY}/${routePrefix}${routePrefix === 'raag' ? '' : 's'}`);
  };

  return (
    <div className="raag-detail-enhanced">
      <header className="raag-detail-header">
        <div className="header-left">
          <button
            type="button"
            className="back-button"
            onClick={handleBack}
            aria-label="Back"
          >
            <FiChevronLeft />
          </button>
          <div className="header-title-wrapper">
            <h1 className="header-title">{raagData.name}</h1>
            {isSystemDefault && (
              <>
                <div
                  className="header-badge"
                  ref={systemBadgeRef}
                  onClick={() => setShowSystemContentTooltip(!showSystemContentTooltip)}
                  style={{ cursor: 'pointer' }}
                >
                  M
                </div>
                {showSystemContentTooltip && systemBadgeRef.current && createPortal(
                  <div
                    className="system-content-tooltip-portal"
                    style={{
                      position: 'fixed',
                      top: systemBadgeRef.current.getBoundingClientRect().bottom + 8,
                      left: systemBadgeRef.current.getBoundingClientRect().left + (systemBadgeRef.current.getBoundingClientRect().width / 2),
                      transform: 'translateX(-50%)',
                      zIndex: 10001,
                      pointerEvents: 'none'
                    }}
                  >
                    <div className="system-content-tooltip-content">
                      <p>This is a system content.</p>
                      <p>It can't be edited or removed.</p>
                    </div>
                  </div>,
                  document.body
                )}
              </>
            )}
            {canEdit && (
              <div className="header-menu-wrapper">
                <button
                  className="header-more-btn"
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  aria-label="Toggle edit mode"
                >
                  <FiMoreHorizontal />
                </button>
                {isMenuOpen && (
                  <div className="header-menu-dropdown">
                    <button
                      className="header-menu-item"
                      onClick={() => {
                        if (isCompositionRoute) {
                          setIsWesternModalOpen(true);
                          setIsMenuOpen(false);
                          return;
                        }
                        const editRoute = isSong
                          ? ROUTES.EDIT_SONG.replace(':songId', id)
                          : isTaal
                            ? ROUTES.EDIT_TAAL.replace(':taalId', id)
                            : isLayaRoute
                              ? `/edit-laya/${id}`
                              : isTihaiRoute
                                ? `/edit-tihai/${id}`
                                : ROUTES.EDIT_RAAG.replace(':raagId', id);
                        navigate(editRoute, {
                          state: {
                            returnTo: location.pathname,
                            category: isSong ? 'songs' : isTaal ? 'taal' : 'raag'
                          }
                        });
                        setIsMenuOpen(false);
                      }}
                    >
                      <FiEdit2 size={16} />
                      <span>
                        {isSong ? t('library.editSong') :
                          isTaal ? t('library.editTaal') :
                            isLayaRoute ? t('library.editLaya') :
                              isTihaiRoute ? t('library.editTihai') :
                                isCompositionRoute ? t('library.editComposition') :
                                  t('library.editRaag')}
                      </span>
                    </button>
                    {isInstructor && (
                      <button
                        className="header-menu-item"
                        onClick={() => {
                          setIsShareModalOpen(true);
                          setIsMenuOpen(false);
                        }}
                      >
                        <MdShare size={16} />
                        <span>{t('share.shareWithStudents')}</span>
                      </button>
                    )}
                    {isStudent && isOwnRaag && userData?.instructorIds && userData.instructorIds.length > 0 && (
                      <button
                        className="header-menu-item"
                        onClick={() => {
                          setIsShareWithInstructorModalOpen(true);
                          setIsMenuOpen(false);
                        }}
                      >
                        <MdShare size={16} />
                        <span>Share with instructors</span>
                      </button>
                    )}
                    {canDeleteRaag && (
                      <button
                        className="header-menu-item"
                        style={{ color: '#ef4444' }}
                        onClick={() => {
                          const raagName = raagData?.name || `this ${isSongRoute ? 'song' : isTaalRoute ? 'taal' : 'raag'}`;
                          const category = (location.state as any)?.category || (isSongRoute ? 'songs' : isTaalRoute ? 'taal' : 'raag');
                          setDeleteConfirmation({
                            isOpen: true,
                            title: isSongRoute ? t('library.deleteSong') :
                              isTaalRoute ? t('library.deleteTaal') :
                                isLayaRoute ? t('library.deleteLaya') :
                                  isTihaiRoute ? t('library.deleteTihai') :
                                    isCompositionRoute ? t('library.deleteComposition') :
                                      t('library.deleteRaag'),
                            message: `Are you sure you want to delete this ${isSongRoute ? 'song' : isTaalRoute ? 'taal' : isLayaRoute ? 'laya' : isTihaiRoute ? 'tihai' : isCompositionRoute ? 'composition' : 'raag'}? This action cannot be undone.`,
                            itemName: raagName,
                            onConfirm: async () => {
                              try {
                                await deleteRaag(id!, collectionName);
                                setIsMenuOpen(false);
                                navigate(`${ROUTES.LIBRARY}/${category}`);
                              } catch (error) {
                                console.error('Error deleting:', error);
                                alert(`Failed to delete ${isSongRoute ? 'song' : isTaalRoute ? 'taal' : isCompositionRoute ? 'composition' : 'raag'}. Please try again.`);
                              }
                            },
                          });
                        }}
                      >
                        <FiTrash2 size={16} />
                        <span>
                          {isSongRoute ? t('library.deleteSong') :
                            isTaalRoute ? t('library.deleteTaal') :
                              isLayaRoute ? t('library.deleteLaya') :
                                isTihaiRoute ? t('library.deleteTihai') :
                                  isCompositionRoute ? t('library.deleteComposition') :
                                    t('library.deleteRaag')}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {/* TAB COMMENTED OUT FOR NOW */
          <div className="raag-tabs-and-share-section">
            <div className="raag-toggle-group">
              <button
                type="button"
                className={`toggle-btn ${activeTab === 'bandish' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('bandish');
                  navigate(`/${routePrefix}/${id}/notation`, { replace: true });
                }}
              >
                {t('raagDetail.notation')}
              </button>
              <button
                type="button"
                className={`toggle-btn ${activeTab === 'details' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('details');
                  navigate(`/${routePrefix}/${id}/details`, { replace: true });
                }}
              >
                {t('raagDetail.details')}
              </button>
            </div>
          </div>
          /* */
        }
      </header >


      <div className="raag-detail-layout">
        {/* Commeting out left panel as requested
        <aside className="raag-left-panel">
          ...
        </aside>
        */}

        <main className="raag-main-content">
          <div className="raag-tab-container">
            {activeTab === "details" && (
              <div className="details-view-layout">
                {/* Detail Table */}
                <div className="detail-table-section">
                  <div
                    className="raag-features-header"
                    style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    onClick={() => setIsRaagFeaturesOpen(!isRaagFeaturesOpen)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <FiChevronDown
                        style={{
                          transform: isRaagFeaturesOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                          transition: 'transform 0.2s ease'
                        }}
                      />
                      <span>{isSong ? t('raagDetail.songDetails') : isTaal ? t('raagDetail.taalDetails') : isLayaRoute ? t('raagDetail.layaDetails') : isTihaiRoute ? t('raagDetail.tihaiDetails') : isCompositionRoute ? t('raagDetail.compositionDetails') : t('raagDetail.raagFeatures')}</span>
                    </div>
                    {canEdit && (
                      <div className="features-menu-wrapper" style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                        <button
                          className="header-more-btn"
                          onClick={() => setIsFeaturesMenuOpen(!isFeaturesMenuOpen)}
                          aria-label={t('raagDetail.toggleEditMode')}
                          style={{ color: 'inherit', padding: '4px' }}
                        >
                          <FiMoreHorizontal />
                        </button>
                        {isFeaturesMenuOpen && (
                          <div className="header-menu-dropdown" style={{ right: 0, top: '100%' }}>
                            <button
                              className="header-menu-item"
                              onClick={() => {
                                setIsEditMode(!isEditMode);
                                setIsFeaturesMenuOpen(false);
                              }}
                            >
                              <FiEdit2 size={16} />
                              <span>{isEditMode ? t('raagDetail.done') : t('raagDetail.edit')}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {isRaagFeaturesOpen && (
                    <div className="detail-table-wrapper">
                      <table className="detail-table">
                        <thead>
                          <tr>
                            <th>{t('raagDetail.feature')}</th>
                            <th>{t('raagDetail.detail')}</th>
                            {/* <th>Notes</th> */}
                            {/* Trash/Actions column: only for SuperAdmin */}
                            {isSuperAdmin && <th className="action-cell">{t('raagDetail.actions')}</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {(raagData.detailTable || defaultDetailTable).map((row, index) => (
                            <tr key={index}>
                              <td className="feature-cell">
                                {editingCell?.rowIndex === index && editingCell?.field === 'feature' ? (
                                  <div className="cell-editor">
                                    <input
                                      type="text"
                                      value={editValue}
                                      onChange={(e) => setEditValue(e.target.value)}
                                      onBlur={async () => {
                                        if (!id || !raagData) return;
                                        try {
                                          const updatedTable = [...(raagData.detailTable || [])];
                                          updatedTable[index].feature = editValue;
                                          await saveRaagDetailTable(id, updatedTable);
                                          setRaagData({ ...raagData, detailTable: updatedTable });
                                          setEditingCell(null);
                                          setEditValue("");
                                        } catch (error) {
                                          console.error("Error saving feature:", error);
                                          alert("Failed to save. Please try again.");
                                        }
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.currentTarget.blur();
                                        } else if (e.key === 'Escape') {
                                          setEditingCell(null);
                                          setEditValue("");
                                        }
                                      }}
                                      autoFocus
                                      className="cell-input"
                                    />
                                  </div>
                                ) : (
                                  <span
                                    className={`cell-content ${canEdit ? 'editable' : ''}`}
                                    onClick={canEdit && isEditMode ? () => {
                                      setEditingCell({ rowIndex: index, field: 'feature' });
                                      setEditValue(row.feature);
                                    } : undefined}
                                  >
                                    {row.feature || (canEdit && isEditMode ? <em>{t('raagDetail.clickToEdit')}</em> : '')}
                                  </span>
                                )}
                              </td>
                              <td
                                className={`editable-cell ${canEdit && isEditMode ? '' : 'read-only'} ${editingCell?.rowIndex === index && editingCell?.field === 'detail' && !isComboboxField(row.feature) ? 'editing' : ''}`}
                                data-label="Detail"
                              >
                                {isComboboxField(row.feature) && canEdit && isEditMode ? (
                                  <Combobox
                                    id={`detail-combobox-${index}`}
                                    value={row.detail}
                                    options={getComboboxOptions(row.feature)}
                                    onChange={(value) => handleComboboxChange(index, value)}
                                    onSaveCustom={(value) => handleComboboxChange(index, value)}
                                    placeholder={t('raagDetail.typeOrSelect')}
                                    className="detail-combobox"
                                  />
                                ) : editingCell?.rowIndex === index && editingCell?.field === 'detail' ? (
                                  <div className="cell-editor">
                                    {isSwarNotationField(row.feature) && (
                                      <div className="swar-ornament-pill-row">
                                        {swarOrnamentPills.map((pill) => (
                                          <button
                                            key={pill.label}
                                            type="button"
                                            className="swar-ornament-pill"
                                            onMouseDown={(e) => {
                                              e.preventDefault();
                                              suppressBlurSaveRef.current = true;
                                            }}
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();

                                              const el = detailTextareaRef.current;
                                              if (!el) return;

                                              el.focus();

                                              const start = el.selectionStart ?? editValue.length;
                                              const end = el.selectionEnd ?? editValue.length;
                                              const next = editValue.slice(0, start) + pill.insert + editValue.slice(end);

                                              setEditValue(next);

                                              setTimeout(() => {
                                                if (detailTextareaRef.current) {
                                                  const cursor = start + pill.insert.length;
                                                  detailTextareaRef.current.setSelectionRange(cursor, cursor);
                                                  detailTextareaRef.current.focus();

                                                  setTimeout(() => {
                                                    suppressBlurSaveRef.current = false;
                                                  }, 100);
                                                }
                                              }, 0);
                                            }}
                                          >
                                            {pill.label}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                    <textarea
                                      value={editValue}
                                      onChange={(e) => setEditValue(e.target.value)}
                                      onBlur={handleCellSave}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' && e.ctrlKey) {
                                          handleCellSave();
                                        } else if (e.key === 'Escape') {
                                          handleCellCancel();
                                        }
                                      }}
                                      autoFocus
                                      ref={isSwarNotationField(row.feature) ? detailTextareaRef : undefined}
                                      className={`cell-input ${isSwarNotationField(row.feature) ? 'cell-input-notation' : ''} ${isSwarNotationField(row.feature) &&
                                        ((!swarLetterValidation.isValid) || (!swarUnderscoreValidation.isValid))
                                        ? 'cell-input-notation-invalid'
                                        : ''
                                        }`}
                                    />
                                    {isSwarNotationField(row.feature) && !swarLetterValidation.isValid && (
                                      <div className="cell-notation-warning">
                                        <strong>Warning:</strong> Unrecognized letters:{' '}
                                        <span className="cell-notation-invalid-letters">
                                          {swarLetterValidation.invalidLetters.join(', ')}
                                        </span>
                                        <br />
                                        <small>Allowed letters: S, R, G, M, P, D, N</small>
                                      </div>
                                    )}
                                    {isSwarNotationField(row.feature) &&
                                      !swarUnderscoreValidation.isValid &&
                                      swarUnderscoreValidation.warnings.length > 0 && (
                                        <div className="cell-notation-warning" style={{ marginTop: '8px' }}>
                                          <strong>Warning:</strong>
                                          <ul style={{ margin: '4px 0', paddingLeft: '20px' }}>
                                            {swarUnderscoreValidation.warnings.map((warning, wIndex) => (
                                              <li key={wIndex}>{warning}</li>
                                            ))}
                                          </ul>
                                          <small>
                                            Note: Only R, G, D, N can have underlines (use underscore _ or lowercase r, g, d, n)
                                          </small>
                                        </div>
                                      )}
                                    <div className="cell-editor-hints">
                                      <span>Ctrl+Enter to save, Esc to cancel</span>
                                    </div>
                                  </div>
                                ) : (
                                  <span
                                    className="cell-content"
                                    onClick={canEdit && isEditMode ? () => handleCellClick(index, 'detail', row.detail) : undefined}
                                  >
                                    {row.detail
                                      ? (isSwarNotationField(row.feature) ? renderSwarDetailValue(row.detail) : <span style={{ whiteSpace: 'pre-wrap' }}>{row.detail}</span>)
                                      : (canEdit && isEditMode ? <em>Click to edit</em> : '')}
                                  </span>
                                )}
                              </td>
                              {/* Notes column hidden */}
                              {/* Trash icon: only for SuperAdmin */}
                              {isSuperAdmin && (
                                <td className="action-cell" data-label="Actions">
                                  <button
                                    onClick={() => handleDeleteDetailRow(index)}
                                    className="delete-row-btn"
                                    title="Delete this row"
                                  >
                                    <FiTrash2 />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {canEdit && isEditMode && (
                        <div className="center-add-row">
                          <button
                            type="button"
                            onClick={handleAddDetailRow}
                            className="circle-add-btn"
                            title="Add row"
                            aria-label="Add row"
                          >
                            <FiPlus />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* References Sidebar */}
                <aside className="raag-references-sidebar">
                  <div className="uploader-section">
                    <div className="section-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <h2 className="section-title">{t('composition.media')}</h2>
                      {canEdit && (
                        <button
                          type="button"
                          className="circle-add-btn"
                          onClick={openAddReferenceModal}
                          title={t('addMedia.title')}
                          aria-label={t('addMedia.title')}
                        >
                          <FiPlus />
                        </button>
                      )}
                    </div>

                    {(() => {



                      const typeLabel = (type?: string) => {
                        if (!type) return t('composition.media');
                        if (type === 'youtube') return t('addMedia.typeYouTube');
                        if (type === 'video') return t('addMedia.typeVideo');
                        if (type === 'audio') return t('addMedia.typeAudio');
                        if (type === 'image') return t('addMedia.typeImage');
                        return t('composition.media');
                      };

                      const iconForType = (t?: string) => {
                        if (t === 'youtube' || t === 'video') return <MdVideocam />;
                        if (t === 'audio') return <MdAudiotrack />;
                        return <MdImage />;
                      };

                      return (
                        <>
                          {(savedMediaItems.length > 0 || canEdit) && (
                            <div className="references-inner">
                              {(() => {
                                const visibleItems = savedMediaItems.filter(item => {
                                  if (item.uploadType !== 'Practice') return true;
                                  if (!currentUser) return false;
                                  return item.uploadedBy === currentUser.uid || isInstructor || isSuperAdmin;
                                });

                                if (visibleItems.length === 0) return null;

                                return (
                                  <div className="references-strip" aria-label="Saved media">
                                    {visibleItems.map((item, index) => {
                                      const displayName =
                                        item.fileName || (item.url ? extractFileNameFromUrl(item.url) : 'Untitled');

                                    return (
                                      <div
                                        key={item.id || index}
                                        role="button"
                                        tabIndex={0}
                                        className={`reference-card reference-card--${item.type || 'media'}`}
                                        onClick={() => handleSelectFromMediaLibrary(item)}
                                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectFromMediaLibrary(item); } }}
                                        title="Open"
                                      >
                                        {canEdit && item.id && (
                                          <>
                                            <button
                                              type="button"
                                              className="reference-menu-btn reference-menu-btn--overlay"
                                              aria-label="Reference options"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                if (openReferenceMenuId === item.id) {
                                                  setOpenReferenceMenuId(null);
                                                  setReferenceMenuPosition(null);
                                                } else {
                                                  const rect = e.currentTarget.getBoundingClientRect();
                                                  setReferenceMenuPosition({
                                                    x: rect.right - 140,
                                                    y: rect.bottom + 4,
                                                  });
                                                  setOpenReferenceMenuId(item.id!);
                                                }
                                              }}
                                            >
                                              <FiMoreVertical />
                                            </button>
                                            {openReferenceMenuId === item.id && referenceMenuPosition && typeof document !== 'undefined' && createPortal(
                                              <div
                                                className="reference-menu-popover"
                                                role="menu"
                                                onClick={(e) => e.stopPropagation()}
                                                style={{
                                                  position: 'fixed',
                                                  top: referenceMenuPosition.y,
                                                  left: referenceMenuPosition.x,
                                                  zIndex: 9999,
                                                }}
                                              >
                                                <button
                                                  type="button"
                                                  className="reference-menu-item"
                                                  role="menuitem"
                                                  onClick={() => {
                                                    openEditReferenceModal(item);
                                                    setOpenReferenceMenuId(null);
                                                    setReferenceMenuPosition(null);
                                                  }}
                                                >
                                                  <FiEdit2 /> Edit
                                                </button>
                                                {(isInstructor || isSuperAdmin) && (item.type === 'video' || item.type === 'audio' || item.type === 'youtube') && (
                                                  <button
                                                    type="button"
                                                    className="reference-menu-item"
                                                    role="menuitem"
                                                    onClick={() => {
                                                      if (item.id && sharedSubmissionIds.has(item.id)) {
                                                        handleUnshareFromCommunity(item);
                                                      } else {
                                                        handleShareToCommunity(item);
                                                      }
                                                      setOpenReferenceMenuId(null);
                                                      setReferenceMenuPosition(null);
                                                    }}
                                                  >
                                                    <MdShare /> {item.id && sharedSubmissionIds.has(item.id) ? t('share.unshareFromCommunity') : t('share.shareToCommunity')}
                                                  </button>
                                                )}
                                                <button
                                                  type="button"
                                                  className="reference-menu-item"
                                                  role="menuitem"
                                                  onClick={() => {
                                                    setDeleteConfirmation({
                                                      isOpen: true,
                                                      title: 'Delete Media',
                                                      message: 'Are you sure you want to delete this media? This action cannot be undone.',
                                                      itemName: item.title || item.fileName || 'this media',
                                                      onConfirm: async () => {
                                                        try {
                                                          await deleteRaagUpload(id!, item.id!);
                                                          await refreshUploads();
                                                          setOpenReferenceMenuId(null);
                                                          setReferenceMenuPosition(null);
                                                          alert('Media deleted successfully!');
                                                        } catch (e) {
                                                          console.error('Error deleting media:', e);
                                                          alert('Failed to delete media. Please try again.');
                                                        }
                                                      },
                                                    });
                                                    setOpenReferenceMenuId(null);
                                                    setReferenceMenuPosition(null);
                                                  }}
                                                >
                                                  <FiTrash2 /> Delete
                                                </button>
                                              </div>,
                                              document.body
                                            )}
                                          </>
                                        )}

                                        {item.type === 'youtube' ? (
                                          <>
                                            <div className="reference-thumb">
                                              {item.youtubeId && (
                                                <img
                                                  src={`https://img.youtube.com/vi/${item.youtubeId}/mqdefault.jpg`}
                                                  alt=""
                                                  className="reference-thumb-img"
                                                />
                                              )}
                                              <button
                                                className="reference-thumb-play"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}
                                                aria-label="Play video"
                                              >
                                                <FiPlay />
                                              </button>
                                            </div>
                                            <div className="reference-body">
                                              <div className="reference-title-row">
                                                <div className="reference-title">{item.title || displayName}</div>
                                                {item.uploadType && (
                                                  <span className="video-upload-item-category-tag">
                                                    {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                                  </span>
                                                )}
                                              </div>
                                              {item.uploadedByName && (
                                                <div className="reference-uploader" style={{ fontSize: '0.75rem', color: '#888', marginTop: '2px' }}>
                                                  Added by: {item.uploadedByName} {item.uploadedAt ? `on ${new Date(item.uploadedAt).toLocaleDateString()}` : ''}
                                                </div>
                                              )}
                                              <div className="reference-notes">
                                                {item.notes || 'No additional notes.'}
                                              </div>
                                              <div className="reference-social">
                                                <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeSavedMedia(item); }}>
                                                  {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                  <span>{item.likesCount || 0}</span>
                                                </div>
                                                <div className="social-action" onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}>
                                                  {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                  <span>{item.commentsCount || 0}</span>
                                                </div>
                                              </div>
                                            </div>
                                          </>
                                        ) : item.type === 'video' && item.url ? (
                                          <>
                                            <div className="reference-thumb reference-thumb--video">
                                              <video
                                                src={item.url}
                                                className="reference-thumb-img"
                                                preload="metadata"
                                                muted
                                                playsInline
                                                onLoadedMetadata={(e) => {
                                                  const video = e.target as HTMLVideoElement;
                                                  if (video.readyState >= 2) {
                                                    video.currentTime = 1;
                                                  }
                                                }}
                                              />
                                              <button
                                                className="reference-thumb-play"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}
                                                aria-label="Play video"
                                              >
                                                <FiPlay />
                                              </button>
                                            </div>
                                            <div className="reference-body">
                                              <div className="reference-title-row">
                                                <div className="reference-title">{item.title || displayName}</div>
                                                {item.uploadType && (
                                                  <span className="video-upload-item-category-tag">
                                                    {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                                  </span>
                                                )}
                                              </div>
                                              {item.uploadedByName && (
                                                <div className="reference-uploader" style={{ fontSize: '0.75rem', color: '#888', marginTop: '2px' }}>
                                                  Added by: {item.uploadedByName} {item.uploadedAt ? `on ${new Date(item.uploadedAt).toLocaleDateString()}` : ''}
                                                </div>
                                              )}
                                              <div className="reference-notes">
                                                {item.notes || 'No additional notes.'}
                                              </div>
                                              <div className="reference-social">
                                                <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeSavedMedia(item); }}>
                                                  {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                  <span>{item.likesCount || 0}</span>
                                                </div>
                                                <div className="social-action" onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}>
                                                  {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                  <span>{item.commentsCount || 0}</span>
                                                </div>
                                              </div>
                                            </div>
                                          </>
                                        ) : item.type === 'image' && item.url ? (
                                          <>
                                            <div className="reference-thumb reference-thumb--image">
                                              <img
                                                src={item.url}
                                                alt={item.title || displayName || 'Image'}
                                                className="reference-thumb-img"
                                              />
                                              <button
                                                className="reference-thumb-view"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}
                                                aria-label="View image"
                                              >
                                                <MdImage />
                                              </button>
                                            </div>
                                            <div className="reference-body">
                                              <div className="reference-title-row">
                                                <div className="reference-title">{item.title || displayName}</div>
                                                {item.uploadType && (
                                                  <span className="video-upload-item-category-tag">
                                                    {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                                  </span>
                                                )}
                                              </div>
                                              {item.uploadedByName && (
                                                <div className="reference-uploader" style={{ fontSize: '0.75rem', color: '#888', marginTop: '2px' }}>
                                                  Added by: {item.uploadedByName} {item.uploadedAt ? `on ${new Date(item.uploadedAt).toLocaleDateString()}` : ''}
                                                </div>
                                              )}
                                              <div className="reference-notes">
                                                {item.notes || 'No additional notes.'}
                                              </div>
                                              <div className="reference-social">
                                                <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeSavedMedia(item); }}>
                                                  {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                  <span>{item.likesCount || 0}</span>
                                                </div>
                                                <div className="social-action" onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}>
                                                  {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                  <span>{item.commentsCount || 0}</span>
                                                </div>
                                              </div>
                                            </div>
                                          </>
                                        ) : item.type === 'pdf' && item.url ? (
                                          <>
                                            <div className="reference-thumb reference-thumb--pdf" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fdf0f0' }}>
                                              <FiFileText style={{ fontSize: '2.5rem', color: '#e74c3c' }} />
                                            </div>
                                            <div className="reference-body">
                                              <div className="reference-title-row">
                                                <div className="reference-title">{item.title || displayName}</div>
                                                {item.uploadType && (
                                                  <span className="video-upload-item-category-tag">
                                                    {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                                  </span>
                                                )}
                                              </div>
                                              {item.uploadedByName && (
                                                <div className="reference-uploader" style={{ fontSize: '0.75rem', color: '#888', marginTop: '2px' }}>
                                                  Added by: {item.uploadedByName} {item.uploadedAt ? `on ${new Date(item.uploadedAt).toLocaleDateString()}` : ''}
                                                </div>
                                              )}
                                              <div className="reference-notes">
                                                {item.notes || 'No additional notes.'}
                                              </div>
                                              <div className="reference-social">
                                                <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeSavedMedia(item); }}>
                                                  {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                  <span>{item.likesCount || 0}</span>
                                                </div>
                                                <div className="social-action" onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}>
                                                  {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                  <span>{item.commentsCount || 0}</span>
                                                </div>
                                              </div>
                                            </div>
                                          </>
                                        ) : (
                                          <>
                                            <div className="reference-icon-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '48px', height: '48px', borderRadius: '8px', backgroundColor: '#f0f4f8' }}>
                                              {item.type === 'audio' ? <MdAudiotrack style={{ fontSize: '1.5rem', color: '#2980b9' }} /> : <FiPlay style={{ fontSize: '1.5rem', color: '#2980b9' }} />}
                                            </div>
                                            <div className="reference-body">
                                              <div className="reference-title-row">
                                                <div className="reference-title">{item.title || displayName}</div>
                                                {item.uploadType && (
                                                  <span className="video-upload-item-category-tag">
                                                    {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                                  </span>
                                                )}
                                              </div>
                                              {item.uploadedByName && (
                                                <div className="reference-uploader" style={{ fontSize: '0.75rem', color: '#888', marginTop: '2px' }}>
                                                  Added by: {item.uploadedByName} {item.uploadedAt ? `on ${new Date(item.uploadedAt).toLocaleDateString()}` : ''}
                                                </div>
                                              )}
                                              {item.notes && <div className="reference-notes">{item.notes}</div>}
                                              <div className="reference-social">
                                                <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeSavedMedia(item); }}>
                                                  {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                  <span>{item.likesCount || 0}</span>
                                                </div>
                                                <div className="social-action" onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}>
                                                  {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                  <span>{item.commentsCount || 0}</span>
                                                </div>
                                              </div>
                                            </div>
                                          </>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {/* Preview Items  */}
                    {(showReferenceEditor || uploadRows.some((u) => !u.id) || previewItems.length > 0) &&
                      previewItems.length > 0 && (
                        <div className="preview-items-section">
                          <h3 className="preview-items-title">Preview</h3>
                          {previewItems.map((item, index) => (
                            <div key={item.id || index} className="preview-row">
                              <button
                                onClick={() => handleRemovePreview(item.id!)}
                                className="preview-close-btn"
                                title="Close preview"
                              >
                                <MdClose />
                              </button>
                              <div className="preview-left">
                                {item.type === 'youtube' && item.youtubeId ? (
                                  <div className="youtube-preview">
                                    <iframe
                                      width="100%"
                                      height="200"
                                      src={`https://www.youtube.com/embed/${item.youtubeId}`}
                                      frameBorder="0"
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                      allowFullScreen
                                    />
                                  </div>
                                ) : item.type === 'video' && item.url ? (
                                  <VideoPlayer controls src={item.url} className="preview-video-player" />
                                ) : item.type === 'audio' && item.url ? (
                                  <audio controls src={item.url} className="preview-audio-player" />
                                ) : item.type === 'image' && item.url ? (
                                  <img src={item.url} alt={item.fileName || 'Preview'} className="preview-image" />
                                ) : null}
                              </div>
                              <div className="preview-right">
                                <div className="preview-notes-section">
                                  <h4 className="preview-notes-heading">Notes</h4>
                                  <p className="preview-notes">{item.notes || <em>No notes</em>}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                    {(showReferenceEditor || uploadRows.some((u) => !u.id) || previewItems.length > 0) && SHOW_REFERENCE_ROW && (
                      <div className="upload-rows">
                        {uploadRows.map((upload, index) => {
                          if (upload.id) return null;
                          return (
                            <div key={index} className="upload-row">
                              <div className="upload-left">
                                <select
                                  value={upload.type}
                                  onChange={(e) => {
                                    handleUploadChange(index, 'type', e.target.value as 'audio' | 'video' | 'image' | 'youtube');
                                    const newType = e.target.value as 'audio' | 'video' | 'image' | 'youtube';
                                    if (newType !== 'youtube') {
                                      setMediaType(prev => {
                                        const updated = new Map(prev);
                                        updated.set(index, newType as 'video' | 'audio' | 'image');
                                        return updated;
                                      });
                                    }
                                  }}
                                  className="upload-type-select"
                                >
                                  <option value="youtube">YouTube</option>
                                  <option value="audio">Audio</option>
                                  <option value="video">Video</option>
                                  <option value="image">Image</option>
                                </select>

                                {upload.type === 'youtube' ? (
                                  <input
                                    type="text"
                                    placeholder="YouTube URL"
                                    value={upload.url}
                                    onChange={(e) => handleUploadChange(index, 'url', e.target.value)}
                                    className="upload-url-input"
                                  />
                                ) : (
                                  <>
                                    {/* File Upload Button */}
                                    <div className="upload-file-controls">
                                      <input
                                        ref={(el) => {
                                          if (el) fileInputRefs.current.set(index, el);
                                        }}
                                        type="file"
                                        accept={upload.type === 'video' ? 'video/*' : upload.type === 'audio' ? 'audio/*' : 'image/*'}
                                        onChange={(e) => handleFileUpload(index, e)}
                                        className="upload-file-input"
                                        id={`file-input-${index}`}
                                      />
                                      <label htmlFor={`file-input-${index}`} className="upload-file-label">
                                        <MdCloudUpload /> Upload
                                      </label>

                                      {/* Record/Camera Buttons */}
                                      <>
                                        {!cameraActive.get(index) ? (
                                          <button
                                            onClick={() => {
                                              const type = upload.type === 'image' ? 'image' : upload.type === 'audio' ? 'audio' : 'video';
                                              startCamera(index, type);
                                            }}
                                            className="upload-record-btn"
                                            disabled={isRecording.get(index)}
                                          >
                                            {upload.type === 'image' ? <MdCamera /> : upload.type === 'audio' ? <MdAudiotrack /> : <MdVideocam />}
                                            {upload.type === 'image' ? 'Camera' : upload.type === 'audio' ? 'Mic' : 'Camera'}
                                          </button>
                                        ) : (
                                          <>
                                            {upload.type === 'image' ? (
                                              <button
                                                onClick={() => capturePhoto(index)}
                                                className="upload-record-btn capture"
                                              >
                                                <MdCamera /> Capture
                                              </button>
                                            ) : isRecording.get(index) ? (
                                              <button
                                                onClick={() => stopRecording(index)}
                                                className="upload-record-btn stop"
                                              >
                                                <MdStop /> Stop
                                              </button>
                                            ) : (
                                              <button
                                                onClick={() => {
                                                  const type = upload.type === 'audio' ? 'audio' : 'video';
                                                  startRecording(index, type);
                                                }}
                                                className="upload-record-btn"
                                              >
                                                {upload.type === 'audio' ? <MdAudiotrack /> : <MdVideocam />}
                                                Record
                                              </button>
                                            )}
                                            <button
                                              onClick={() => stopCamera(index)}
                                              className="upload-record-btn close"
                                            >
                                              <MdClose /> Close
                                            </button>
                                          </>
                                        )}
                                      </>
                                    </div>

                                    {/* Camera Preview */}
                                    {cameraActive.get(index) && (upload.type === 'video' || upload.type === 'image') && (
                                      <div className="upload-camera-preview-wrapper">
                                        <video
                                          ref={(el) => {
                                            if (el) {
                                              videoPreviewRefs.current.set(index, el);
                                              // Set stream if it exists
                                              const stream = streamRefs.current.get(index);
                                              if (stream && el.srcObject !== stream) {
                                                el.srcObject = stream;
                                                el.muted = true;
                                                el.play().catch(err => {
                                                  console.error('Video play error:', err);
                                                });
                                              }
                                            }
                                          }}
                                          className="upload-camera-preview"
                                          autoPlay
                                          playsInline
                                          muted
                                        />
                                        {isRecording.get(index) && (
                                          <div className="upload-recording-indicator">
                                            <div className="upload-recording-dot" />
                                            Recording...
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {cameraActive.get(index) && upload.type === 'audio' && (
                                      <div className="upload-audio-preview">
                                        <MdAudiotrack style={{ fontSize: '48px', color: '#667eea' }} />
                                        {isRecording.get(index) && (
                                          <div className="upload-recording-indicator">
                                            <div className="upload-recording-dot" />
                                            Recording...
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </>
                                )}

                                {/* Upload Progress */}
                                {Array.from(uploadingFiles.values())
                                  .filter(file => file.id.startsWith(`${index}_`))
                                  .map((file) => (
                                    <div key={file.id} className="upload-progress-item">
                                      <div className="upload-progress-info">
                                        <span>{file.chunkInfo || file.name}</span>
                                        <span>{Math.round(file.progress)}%</span>
                                      </div>
                                      <div className="upload-progress-bar-container">
                                        <div
                                          className={`upload-progress-bar ${file.status}`}
                                          style={{ width: `${file.progress}%` }}
                                        />
                                      </div>
                                      {file.status === 'failed' && file.error && (
                                        <div className="upload-progress-error">{file.error}</div>
                                      )}
                                    </div>
                                  ))}

                                {/* Media Previews - Show saved media from Firebase */}
                                {upload.url && !cameraActive.get(index) && (
                                  <>
                                    {upload.type === 'youtube' && upload.youtubeId && (
                                      <div className="youtube-preview">
                                        <iframe
                                          width="100%"
                                          height="200"
                                          src={`https://www.youtube.com/embed/${upload.youtubeId}`}
                                          frameBorder="0"
                                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                          allowFullScreen
                                        />
                                      </div>
                                    )}

                                    {upload.type === 'audio' && (
                                      <audio controls src={upload.url} className="audio-player" />
                                    )}

                                    {upload.type === 'video' && (
                                      <VideoPlayer controls src={upload.url} className="video-player" />
                                    )}

                                    {upload.type === 'image' && (
                                      <img src={upload.url} alt="Uploaded" className="upload-image-preview" />
                                    )}
                                  </>
                                )}
                              </div>

                              <div className="upload-right">
                                <div className="upload-right-top-row">
                                  <textarea
                                    placeholder="Notes"
                                    value={upload.notes}
                                    onChange={(e) => {
                                      handleUploadChange(index, 'notes', e.target.value);
                                      const target = e.target as HTMLTextAreaElement;
                                      target.style.height = 'auto';
                                      target.style.height = Math.min(target.scrollHeight, 200) + 'px';
                                    }}
                                    onInput={(e) => {
                                      const target = e.target as HTMLTextAreaElement;
                                      target.style.height = 'auto';
                                      target.style.height = Math.min(target.scrollHeight, 200) + 'px';
                                    }}
                                    ref={(el) => {
                                      if (el) {
                                        el.style.height = 'auto';
                                        el.style.height = Math.min(el.scrollHeight, 200) + 'px';
                                      }
                                    }}
                                    className="upload-notes-input"
                                    rows={1}
                                  />
                                  <button
                                    onClick={() => handleDeleteUpload(index)}
                                    className="delete-upload-btn"
                                    title="Delete this row"
                                    aria-label="Delete row"
                                  >
                                    <FiTrash2 />
                                  </button>
                                  {(() => {
                                    const unsavedRows = uploadRows.filter(u => !u.id);
                                    const isLastUnsaved = unsavedRows.length > 0 && upload === unsavedRows[unsavedRows.length - 1];
                                    if (!isLastUnsaved) return false;

                                    const isUploading = isRowUploading(index);
                                    return (
                                      <>
                                        <button
                                          onClick={() => handleSaveUpload(index)}
                                          className="save-upload-btn"
                                          disabled={isUploading}
                                          style={{
                                            opacity: isUploading ? 0.6 : 1,
                                            cursor: isUploading ? 'not-allowed' : 'pointer'
                                          }}
                                        >
                                          {isUploading ? (
                                            <>
                                              <span className="upload-spinner"></span>
                                              Uploading...
                                            </>
                                          ) : (
                                            'Save'
                                          )}
                                        </button>
                                        <button
                                          onClick={handleAddUploadRow}
                                          className="add-upload-row-btn"
                                          disabled={isUploading}
                                          style={{
                                            opacity: isUploading ? 0.6 : 1,
                                            cursor: isUploading ? 'not-allowed' : 'pointer'
                                          }}
                                        >
                                          <FiPlus /> Add Row
                                        </button>
                                      </>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {uploadRows.filter(u => !u.id).length === 0 && (
                          <div className="upload-row">
                            <div className="upload-left"></div>
                            <div className="upload-right">
                              <button
                                onClick={handleAddUploadRow}
                                className="add-upload-row-btn"
                              >
                                <FiPlus /> Add Row
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </aside>
              </div>
            )}

            {/* {activeTab === "aalap" && (
          <div className="aalap-tab">
            <p>Aalap section - Coming soon</p>
          </div>
        )} */}

            {activeTab === "bandish" && (
              <div className="bandish-tab">
                <div className="notation-header-styled">
                  <div className="notation-header-left">
                    <h2 className="section-title" style={{ margin: 0 }}>{t('raagDetail.compositionCollection')}</h2>
                    {canEdit && !showInlineForm && !isSong && !isCompositionRoute && (
                      <button
                        onClick={handleShowInlineForm}
                        className="add-notation-btn-circle"
                        title={t('raagDetail.addComposition')}
                      >
                        <FiPlus />
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => setIsSymbolModalOpen(true)}
                    className="gb-symbol-link"
                    type="button"
                  >
                    {t('raagDetail.symbols')}
                  </button>
                </div>
                {activeTab === "bandish" && (
                  <NotationSymbolModal
                    isOpen={isSymbolModalOpen}
                    onClose={() => setIsSymbolModalOpen(false)}
                    isSitar={musicSubStyleTypes?.some((style) => style.toLowerCase() === 'sitar')}
                  />
                )}

                {gatBandishEntries.length > 0 && (
                  <div className="gb-accordion">
                    {gatBandishEntries.map((entry, index) => {
                      const entryId = entry.id || `idx_${index}`;
                      const isOpen = openGatBandishEntryId === entryId;
                      const notationDocId = entry.id ? `gatBandish_${entry.id}` : null;
                      const notationEntry = notationDocId
                        ? notationEntries.find((n: any) => n.id === notationDocId)
                        : null;
                      const notation = notationEntry?.notationData;

                      // Debug logging
                      if (isOpen && notationDocId) {
                        console.log('Looking for notation with ID:', notationDocId);
                        console.log('Available notation entries:', notationEntries.map((n: any) => n.id));
                        console.log('Found notation entry:', notationEntry);
                        console.log('Notation data:', notation);
                      }

                      return (
                        <div key={entryId} className={`gb-accordion-item ${isOpen ? 'open' : ''}`}>
                          <div
                            className="gb-accordion-header"
                            role="button"
                            tabIndex={0}
                            onClick={() => setOpenGatBandishEntryId(isOpen ? null : entryId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setOpenGatBandishEntryId(isOpen ? null : entryId);
                              }
                            }}
                          >
                            <div className="gb-accordion-left">
                              <div className="entry-serial-circle">{index + 1}</div>
                              <div className="entry-details">
                                <div className="entry-type-name">
                                  {entry.name}
                                </div>
                                <div className="entry-taal">
                                  {(COMPOSITION_TYPE_TO_KEY[entry.type] ? t(`composition.types.${COMPOSITION_TYPE_TO_KEY[entry.type]}`) : (GAT_BANDISH_TYPE_LABELS[entry.type] || entry.type))} • {entry.taal ? (TAAL_DISPLAY_TO_KEY[entry.taal.split(/\s*[—–-]\s*/)[0].trim()] ? t(`taal.${TAAL_DISPLAY_TO_KEY[entry.taal.split(/\s*[—–-]\s*/)[0].trim()]}`) : entry.taal) : t('raagDetail.noTaal')}{entry.type !== 'Aalap' && entry.laya ? ` • ${entry.laya}` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="gb-accordion-right">
                              {entry.id && (
                                <div className="gb-accordion-actions" onClick={(e) => e.stopPropagation()}>
                                  <div className="gb-action-menu-wrapper">
                                    <button
                                      ref={(el) => {
                                        if (el) {
                                          actionMenuButtonRef.current.set(entryId, el);
                                        } else {
                                          actionMenuButtonRef.current.delete(entryId);
                                        }
                                      }}
                                      type="button"
                                      className="gb-action-menu-btn"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenActionMenu(openActionMenu === entryId ? null : entryId);
                                      }}
                                    >
                                      <FiMoreHorizontal />
                                    </button>
                                    {openActionMenu === entryId && (
                                      <div
                                        ref={actionMenuRef}
                                        className="gb-action-dropdown"
                                      >
                                        {entry.id && canEditGatBandish(entry) && (
                                          <button
                                            type="button"
                                            className="gb-dropdown-item"
                                            onClick={() => {
                                              handleAddNotationForGatBandish(entry.id!);
                                              setOpenActionMenu(null);
                                            }}
                                          >
                                            <FiPlus size={14} /> {t('raagDetail.addNotation')}
                                          </button>
                                        )}
                                        {canEditGatBandish(entry) && entry.id && (
                                          <button
                                            type="button"
                                            className="gb-dropdown-item"
                                            onClick={() => {
                                              handleEditGatBandish(entry);
                                              setOpenActionMenu(null);
                                            }}
                                          >
                                            <FiEdit2 size={14} /> {t('raagDetail.editComposition')}
                                          </button>
                                        )}
                                        {canEdit && entry.id && (
                                          <button
                                            type="button"
                                            className="gb-dropdown-item"
                                            onClick={() => {
                                              setEditAccessGatBandishEntry({ id: entry.id!, name: entry.name || t('raagDetail.addComposition') });
                                              setEditAccessModalOpen(true);
                                              setOpenActionMenu(null);
                                            }}
                                          >
                                            <FiEdit2 size={14} /> {t('raagDetail.editAccess')}
                                          </button>
                                        )}
                                        {entry.id && (
                                          <button
                                            type="button"
                                            className="gb-dropdown-item"
                                            onClick={() => {
                                              handleDownloadNotationPdf(entry);
                                              setOpenActionMenu(null);
                                            }}
                                          >
                                            <MdDownload size={14} /> Download PDF
                                          </button>
                                        )}
                                        {isInstructor && entry.id && (
                                          <button
                                            type="button"
                                            className="gb-dropdown-item delete"
                                            onClick={() => {
                                              handleDeleteGatBandish(entry.id!, entry.name);
                                              setOpenActionMenu(null);
                                            }}
                                          >
                                            <FiTrash2 size={14} /> {t('deleteComposition.title')}
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}

                              <button
                                type="button"
                                className={`gb-accordion-toggle-circle ${isOpen ? 'open' : ''}`}
                                aria-label={isOpen ? 'Collapse' : 'Expand'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenGatBandishEntryId(isOpen ? null : entryId);
                                }}
                              >
                                <FiChevronDown />
                              </button>
                            </div>
                          </div>

                          {isOpen && (
                            <div className="gb-accordion-body">
                              {notation ? (
                                (() => {
                                  const rows = (notation.notationRows || []).map((r: any, i: number) => ({ ...r, index: i }));

                                  if (rows.length === 0) {
                                    return (
                                      <div className="empty-state" style={{ marginTop: 12 }}>
                                        <p className="empty-state-message">{t('composition.noNotationYet')}</p>
                                      </div>
                                    );
                                  }

                                  const phrases: { phraseId: string; sectionLabel: string; rows: any[] }[] = [];

                                  rows.forEach((row: any) => {
                                    const pId = row.phraseId || 'default';
                                    const lastPhrase = phrases[phrases.length - 1];
                                    if (lastPhrase && lastPhrase.phraseId === pId) {
                                      lastPhrase.rows.push(row);
                                    } else {
                                      phrases.push({
                                        phraseId: pId,
                                        sectionLabel: row.sectionLabel || 'Sthayi',
                                        rows: [row]
                                      });
                                    }
                                  });

                                  const sections = phrases.map(phrase => {
                                    const tableProps = convertNotationDataToTableProps(phrase.rows, phrase.sectionLabel);
                                    return {
                                      label: phrase.sectionLabel,
                                      rows: tableProps ? tableProps.rows : []
                                    };
                                  }).filter(s => s.rows.length > 0);

                                  return (
                                    <NotationTableNew
                                      key={`${notationEntry?.id}-${rows.length}-${notationRefreshKey}-${JSON.stringify(rows.map((r: any) => r.index))}`}
                                      sections={sections}
                                      beatsPerCycle={notation.beatsPerCycle || 16}
                                      notationSystem={notationSystem}
                                      taalName={entry.taal || ''}
                                      isAalap={entry.type === 'Aalap'}
                                      onSectionReorder={canEditGatBandish(entry) ? async (fromIndex, toIndex) => {
                                        if (!notationEntry?.id) return;

                                        const allRows = (notation.notationRows || []).map((r: any, i: number) => ({ ...r, originalIndex: i }));
                                        const allPhrases: { phraseId: string; sectionLabel: string; list: typeof allRows }[] = [];

                                        allRows.forEach((row: any) => {
                                          const pId = row.phraseId || 'default';
                                          const last = allPhrases[allPhrases.length - 1];
                                          if (last && last.phraseId === pId) {
                                            last.list.push(row);
                                          } else {
                                            allPhrases.push({
                                              phraseId: pId,
                                              sectionLabel: row.sectionLabel || 'Sthayi',
                                              list: [row]
                                            });
                                          }
                                        });

                                        const visiblePhrases = allPhrases.filter(phrase => {
                                          const tableProps = convertNotationDataToTableProps(phrase.list, phrase.sectionLabel);
                                          return tableProps && tableProps.rows.length > 0;
                                        });

                                        if (fromIndex < 0 || fromIndex >= visiblePhrases.length || toIndex < 0 || toIndex >= visiblePhrases.length) return;

                                        const movedPhrase = visiblePhrases[fromIndex];
                                        const targetPhrase = visiblePhrases[toIndex];

                                        const allPhrasesFromIndex = allPhrases.indexOf(movedPhrase);
                                        const allPhrasesToIndex = allPhrases.indexOf(targetPhrase);

                                        if (allPhrasesFromIndex === -1 || allPhrasesToIndex === -1) return;
                                        const currentEntries = [...notationEntries];
                                        const entryIndex = currentEntries.findIndex(e => e.id === notationEntry.id);
                                        if (entryIndex === -1) return;

                                        const newAllPhrases = [...allPhrases];
                                        newAllPhrases.splice(allPhrasesFromIndex, 1);
                                        newAllPhrases.splice(allPhrasesToIndex, 0, movedPhrase);

                                        const newRows: any[] = [];
                                        const newOrder: number[] = [];

                                        newAllPhrases.forEach(p => {
                                          p.list.forEach(r => {
                                            const { originalIndex, ...row } = r;
                                            newRows.push(row);
                                            newOrder.push(originalIndex);
                                          });
                                        });
                                        const updatedEntry = {
                                          ...currentEntries[entryIndex],
                                          notationData: {
                                            ...currentEntries[entryIndex].notationData,
                                            notationRows: newRows.map((r, i) => ({ ...r, index: i }))
                                          }
                                        };

                                        const optimisticEntries = [...currentEntries];
                                        optimisticEntries[entryIndex] = updatedEntry;
                                        setNotationEntries(optimisticEntries);

                                        try {
                                          await reorderRaagNotationRows(id!, notationEntry.id, newOrder, collectionName);
                                        } catch (err) {
                                          console.error("Reorder failed", err);
                                          alert("Failed to reorder sections. Reverting change.");
                                          setNotationEntries(currentEntries);
                                        }
                                      } : undefined}
                                      renderSectionAction={(sectionLabel, sectionIndex) => (canEditGatBandish(entry) && typeof sectionIndex === 'number') ? (
                                        <div className="notation-action-menu-trigger" style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                                          <button
                                            type="button"
                                            className="gb-action-menu-btn"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const rect = e.currentTarget.getBoundingClientRect();
                                              setMenuPosition({
                                                x: rect.left,
                                                y: rect.bottom,
                                              });
                                              const menuId = `${notationEntry?.id}-${sectionIndex}`;
                                              setOpenActionMenu(openActionMenu === menuId ? null : menuId);
                                            }}
                                            style={{ padding: '4px', background: 'transparent', border: 'none', cursor: 'pointer' }}
                                          >
                                            <FiMoreVertical size={16} />
                                          </button>
                                          {openActionMenu === `${notationEntry?.id}-${sectionIndex}` && createPortal(
                                            <div
                                              className="gb-action-dropdown"
                                              onClick={e => e.stopPropagation()}
                                              style={{
                                                position: 'fixed',
                                                top: menuPosition.y + 4,
                                                left: menuPosition.x - 140,
                                                width: '140px',
                                                zIndex: 9999,
                                                backgroundColor: 'white',
                                                borderRadius: '4px',
                                                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                                                padding: '4px 0',
                                                border: '1px solid #e5e7eb'
                                              }}
                                            >
                                              <button type="button" className="gb-dropdown-item" onClick={async () => {
                                                if (notationEntry?.id) {
                                                  try {
                                                    const phrase = phrases[sectionIndex];
                                                    await duplicateRaagNotationPhrase(id!, notationEntry.id, phrase.phraseId, collectionName);
                                                    loadNotationEntries();
                                                  } catch (err) {
                                                    console.error("Error duplicating phrase", err);
                                                  }
                                                }
                                                setOpenActionMenu(null);
                                              }}>
                                                <FiCopy size={14} style={{ marginRight: 8 }} /> Duplicate
                                              </button>
                                              <button type="button" className="gb-dropdown-item" onClick={() => {
                                                const phrase = phrases[sectionIndex];
                                                const row = phrase.rows[0];
                                                const idx = row?.index ?? -1;
                                                if (notationEntry && idx !== -1) handleEditNotation(notationEntry, idx, row);
                                                setOpenActionMenu(null);
                                              }}>
                                                <FiEdit2 size={14} style={{ marginRight: 8 }} /> Edit
                                              </button>
                                              <button type="button" className="gb-dropdown-item delete" onClick={async () => {
                                                if (notationEntry?.id) {
                                                  setDeleteConfirmation({
                                                    isOpen: true,
                                                    title: 'Delete Section',
                                                    message: 'Are you sure you want to delete this notation row/section? This action cannot be undone.',
                                                    itemName: phrases[sectionIndex]?.sectionLabel,
                                                    onConfirm: async () => {
                                                      try {
                                                        const phrase = phrases[sectionIndex];
                                                        await deleteRaagNotationPhrase(id!, notationEntry.id, phrase.phraseId, collectionName);
                                                        loadNotationEntries();
                                                      } catch (err) {
                                                        console.error("Error deleting phrase", err);
                                                      }
                                                    }
                                                  });
                                                }
                                                setOpenActionMenu(null);
                                              }}>
                                                <FiTrash2 size={14} style={{ marginRight: 8 }} /> Delete
                                              </button>
                                            </div>,
                                            document.body
                                          )}
                                        </div>
                                      ) : undefined}
                                    />
                                  );
                                })()
                              ) : (
                                <div className="empty-state" style={{ marginTop: 12 }}>
                                  <p className="empty-state-message">{t('composition.noNotationYet')}</p>
                                </div>
                              )}

                              {entry.id && (
                                <div className="gb-media-section" style={{ marginTop: '24px' }}>
                                  <div className="gb-media-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                      <h4 className="gb-media-title" style={{ margin: 0 }}>{t('composition.media')}</h4>
                                      {canEditGatBandish(entry) && (
                                        <button
                                          type="button"
                                          className="circle-add-btn"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setAddReferenceTargetId(entry.id!);
                                            setAddReferenceForm({ 
                                              type: 'link', 
                                              url: '', 
                                              title: '', 
                                              notes: '', 
                                              fileResult: null, 
                                              fileUploading: false, 
                                              shareInCommunity: true,
                                              uploadType: (isInstructor || isSuperAdmin) ? 'Instruction' : 'Practice'
                                            });
                                            setAddReferenceModalOpen(true);
                                          }}
                                          title={t('addMedia.title')}
                                          aria-label={t('addMedia.title')}
                                        >
                                          <FiPlus />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div className="gb-media-list">
                                    {(() => {
                                      const rawItems = gatBandishMediaById[entry.id!] || [];
                                      const isLoading = !!loadingGatBandishMedia[entry.id!];
                                    
                                      const items = rawItems.filter(item => {
                                        if (item.uploadType !== 'Practice') return true;
                                        if (!currentUser) return false;
                                        const isOwner = item.uploadedBy === currentUser.uid;
                                        return isOwner || isInstructor || isSuperAdmin;
                                      });

                                      if (isLoading) {
                                        return <div className="gb-media-empty">{t('composition.loadingMedia')}</div>;
                                      }
                                      if (!items || items.length === 0) {
                                        return <div className="gb-media-empty">{rawItems.length > 0 ? t('composition.noPublicMedia') || 'No public media available' : t('composition.noMediaYet')}</div>;
                                      }

                                      return (
                                        <div className="references-strip">
                                          {items.map((item) => {
                                            const displayName = item.title || item.fileName || (item.url ? extractFileNameFromUrl(item.url) : 'Media');
                                            const gbMenuId = `gb-${entry.id}-${item.id}`;

                                            return (
                                              <div
                                                key={item.id}
                                                className={`reference-card gb-reference-card reference-card--${item.type || 'media'}`}
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => {
                                                  handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                }}
                                                tabIndex={0}
                                                role="button"
                                              >
                                                {canEditGatBandish(entry) && item.id && (
                                                  <>
                                                    <button
                                                      type="button"
                                                      className="reference-menu-btn reference-menu-btn--overlay"
                                                      aria-label="Media options"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        setOpenReferenceMenuId((prev) => (prev === gbMenuId ? null : gbMenuId));
                                                      }}
                                                    >
                                                      <FiMoreVertical />
                                                    </button>
                                                    {openReferenceMenuId === gbMenuId && (
                                                      <div
                                                        className="reference-menu-popover"
                                                        role="menu"
                                                        onClick={(e) => e.stopPropagation()}
                                                      >
                                                        <button
                                                          type="button"
                                                          className="reference-menu-item"
                                                          role="menuitem"
                                                          onClick={() => openEditReferenceModal({ ...item, notes: item.notes || '' } as RaagUploadItem, entry.id!)}
                                                        >
                                                          <FiEdit2 /> Edit
                                                        </button>
                                                        {(isInstructor || isSuperAdmin) && (item.type === 'video' || item.type === 'audio' || item.type === 'youtube') && (
                                                          <button
                                                            type="button"
                                                            className="reference-menu-item"
                                                            role="menuitem"
                                                            onClick={() => {
                                                              if (item.id && sharedSubmissionIds.has(item.id)) {
                                                                handleUnshareFromCommunity(item as RaagUploadItem);
                                                              } else {
                                                                handleShareToCommunity(item as RaagUploadItem);
                                                              }
                                                              setOpenReferenceMenuId(null);
                                                            }}
                                                          >
                                                            <MdShare /> {item.id && sharedSubmissionIds.has(item.id) ? t('share.unshareFromCommunity') : t('share.shareToCommunity')}
                                                          </button>
                                                        )}
                                                        <button
                                                          type="button"
                                                          className="reference-menu-item delete"
                                                          role="menuitem"
                                                          onClick={() => {
                                                            setDeleteConfirmation({
                                                              isOpen: true,
                                                              title: 'Delete Media',
                                                              message: 'Are you sure you want to delete this media? This action cannot be undone.',
                                                              itemName: item.title || item.fileName || 'this media',
                                                              onConfirm: async () => {
                                                                await deleteGbMedia(entry.id!, item.id!);
                                                                setOpenReferenceMenuId(null);
                                                              },
                                                            });
                                                          }}
                                                        >
                                                          <FiTrash2 /> Delete
                                                        </button>
                                                      </div>
                                                    )}
                                                  </>
                                                )}
                                                {item.type === 'youtube' ? (
                                                  <>
                                                    <div className="reference-thumb">
                                                      {item.youtubeId && (
                                                        <img
                                                          src={`https://img.youtube.com/vi/${item.youtubeId}/mqdefault.jpg`}
                                                          alt=""
                                                          className="reference-thumb-img"
                                                        />
                                                      )}
                                                      <button
                                                        className="reference-thumb-play"
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}
                                                        aria-label="Play video"
                                                      >
                                                        <FiPlay />
                                                      </button>
                                                    </div>
                                                    <div className="reference-body">
                                                      <div className="reference-title">{displayName}</div>
                                                      {item.uploadType && (
                                                        <div style={{ marginTop: '4px' }}>
                                                          <span className="video-upload-item-category-tag" style={{ margin: 0 }}>
                                                            {t(`categories.${item.uploadType.toLowerCase()}`).toUpperCase()}
                                                          </span>
                                                        </div>
                                                      )}
                                                      <div className="reference-notes">
                                                        {item.notes || 'No notes'}
                                                      </div>
                                                      <div className="reference-social">
                                                        <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeGbMedia(entry.id!, item); }}>
                                                          {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                          <span>{item.likesCount || 0}</span>
                                                        </div>
                                                        <div className="social-action" onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}>
                                                          {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                          <span>{item.commentsCount || 0}</span>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </>
                                                ) : item.type === 'video' && item.url ? (
                                                  <>
                                                    <div className="reference-thumb reference-thumb--video">
                                                      <video
                                                        src={`${item.url}#t=0.5`}
                                                        className="reference-thumb-img"
                                                        preload="metadata"
                                                        muted
                                                        playsInline
                                                      />
                                                      <button
                                                        className="reference-thumb-play"
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}
                                                        aria-label="Play video"
                                                      >
                                                        <FiPlay />
                                                      </button>
                                                    </div>
                                                    <div className="reference-body">
                                                      <div className="reference-title-row">
                                                        <div className="reference-title">{displayName}</div>
                                                      {item.uploadType && (
                                                        <div style={{ marginTop: '4px' }}>
                                                          <span style={{ 
                                                            fontSize: '12px', 
                                                            fontWeight: '700', 
                                                            color: '#3b82f6', 
                                                            backgroundColor: '#eff6ff', 
                                                            padding: '2px 6px', 
                                                            borderRadius: '4px',
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.025em',
                                                            border: '1px solid #dbeafe'
                                                          }}>
                                                            {t(`categories.${item.uploadType.toLowerCase()}`)}
                                                          </span>
                                                        </div>
                                                      )}
                                                      </div>
                                                      <div className="reference-notes">
                                                        {item.notes || 'No notes'}
                                                      </div>
                                                      <div className="reference-social">
                                                        <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeGbMedia(entry.id!, item); }}>
                                                          {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                          <span>{item.likesCount || 0}</span>
                                                        </div>
                                                        <div className="social-action" onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}>
                                                          {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                          <span>{item.commentsCount || 0}</span>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </>
                                                ) : item.type === 'image' && item.url ? (
                                                  <>
                                                    <div className="reference-thumb reference-thumb--image">
                                                      <img
                                                        src={item.url}
                                                        alt={item.title || displayName || 'Image'}
                                                        className="reference-thumb-img"
                                                        onError={(e) => {
                                                          const target = e.target as HTMLImageElement;
                                                          target.style.display = 'none';
                                                        }}
                                                      />
                                                      <button
                                                        className="reference-thumb-view"
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}
                                                        aria-label="View image"
                                                      >
                                                        <MdImage />
                                                      </button>
                                                    </div>
                                                    <div className="reference-body">
                                                      <div className="reference-title">{displayName}</div>
                                                      {item.uploadType && (
                                                        <div style={{ marginTop: '4px' }}>
                                                          <span style={{ 
                                                            fontSize: '12px', 
                                                            fontWeight: '700', 
                                                            color: '#3b82f6', 
                                                            backgroundColor: '#eff6ff', 
                                                            padding: '2px 6px', 
                                                            borderRadius: '4px',
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.025em',
                                                            border: '1px solid #dbeafe'
                                                          }}>
                                                            {t(`categories.${item.uploadType.toLowerCase()}`)}
                                                          </span>
                                                        </div>
                                                      )}
                                                      <div className="reference-notes">
                                                        {item.notes || 'No notes'}
                                                      </div>
                                                      <div className="reference-social">
                                                        <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeGbMedia(entry.id!, item); }}>
                                                          {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                          <span>{item.likesCount || 0}</span>
                                                        </div>
                                                        <div className="social-action" onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}>
                                                          {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                          <span>{item.commentsCount || 0}</span>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </>
                                                ) : item.type === 'pdf' && item.url ? (
                                                  <>
                                                    <div className="reference-icon-wrap" style={{ background: '#fef2f2', color: '#ef4444' }}>
                                                      <FiFileText style={{ fontSize: '20px' }} />
                                                    </div>
                                                    <div className="reference-info">
                                                      <div className="reference-title-row">
                                                        <span className="reference-name">{displayName}</span>
                                                        {item.uploadType && (
                                                          <div style={{ marginTop: '4px' }}>
                                                            <span style={{ 
                                                              fontSize: '12px', 
                                                              fontWeight: '700', 
                                                              color: '#3b82f6', 
                                                              backgroundColor: '#eff6ff', 
                                                              padding: '2px 6px', 
                                                              borderRadius: '4px',
                                                              textTransform: 'uppercase',
                                                              letterSpacing: '0.025em',
                                                              border: '1px solid #dbeafe'
                                                            }}>
                                                              {t(`categories.${item.uploadType.toLowerCase()}`)}
                                                            </span>
                                                          </div>
                                                        )}
                                                      </div>
                                                      <div className="reference-subtext">{item.notes || 'PDF Document'}</div>
                                                      <div className="reference-social">
                                                        <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeGbMedia(entry.id!, item); }}>
                                                          {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                          <span>{item.likesCount || 0}</span>
                                                        </div>
                                                        <div className="social-action" onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}>
                                                          {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                          <span>{item.commentsCount || 0}</span>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </>
                                                ) : (
                                                  <>
                                                    <div className="reference-icon-wrap">
                                                      <FiPlay className="media-play-icon" />
                                                    </div>
                                                    <div className="reference-info">
                                                      <div className="reference-title-row">
                                                        <span className="reference-name">{displayName}</span>
                                                        {item.uploadType && (
                                                          <div style={{ marginTop: '4px' }}>
                                                            <span style={{ 
                                                              fontSize: '12px', 
                                                              fontWeight: '700', 
                                                              color: '#3b82f6', 
                                                              backgroundColor: '#eff6ff', 
                                                              padding: '2px 6px', 
                                                              borderRadius: '4px',
                                                              textTransform: 'uppercase',
                                                              letterSpacing: '0.025em',
                                                              border: '1px solid #dbeafe'
                                                            }}>
                                                              {t(`categories.${item.uploadType.toLowerCase()}`)}
                                                            </span>
                                                          </div>
                                                        )}
                                                        {/* {item.id && ((item.type as any) === 'video' || (item.type as any) === 'audio') && (
                                                          <div className="reference-comment-trigger" onClick={(e) => { e.stopPropagation(); handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem); }}>
                                                            <FiMessageSquare />
                                                          </div>
                                                        )}
                                                        {item.type === 'audio' && (
                                                          <span className="reference-duration">1:17</span>
                                                        )} */}
                                                      </div>
                                                      {item.notes && (
                                                        <div className="reference-subtext">{item.notes}</div>
                                                      )}
                                                      <div className="reference-social">
                                                        <div className="social-action" onClick={(e) => { e.stopPropagation(); handleLikeGbMedia(entry.id!, item); }}>
                                                          {item.likes?.[currentUser?.uid || ''] ? <MdFavorite className="liked" /> : <MdFavoriteBorder />}
                                                          <span>{item.likesCount || 0}</span>
                                                        </div>
                                                        <div className="social-action" onClick={(e) => {
                                                          e.stopPropagation();
                                                          handleSelectFromMediaLibrary({ ...item, notes: item.notes || '' } as RaagUploadItem);
                                                        }}>
                                                          {(item.commentsCount || 0) > 0 ? <FaMessage className="filled" /> : <FaRegMessage />}
                                                          <span>{item.commentsCount || 0}</span>
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      );
                                    })()}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {gatBandishEntries.length === 0 && !showInlineForm && (
                  <div className="empty-state">
                    <p className="empty-state-message">No composition found.</p>
                  </div>
                )}

                {canEdit &&
                  showInlineForm &&
                  (typeof document !== 'undefined'
                    ? createPortal(
                      <div
                        className="rd-modal-overlay"
                        role="presentation"
                        onMouseDown={(e) => {
                          if (e.target === e.currentTarget) handleCloseInlineForm();
                        }}
                      >
                        <div
                          className="rd-modal-dialog"
                          role="dialog"
                          aria-modal="true"
                          aria-label={t('composition.addNewComposition')}
                          onMouseDown={(e) => e.stopPropagation()}
                        >
                          <div className="inline-notation-form rd-modal-content">
                            <div className="inline-form-header">
                              <h3>{editingGatBandishId ? t('composition.editComposition') : t('composition.addNewComposition')}</h3>
                              <button
                                onClick={handleCloseInlineForm}
                                className="close-inline-form-btn"
                                aria-label={t('common.close')}
                              >
                                <MdClose />
                              </button>
                            </div>
                            <div className="inline-form-content">
                              {!isPercussion && (
                                <div className="form-group category-selection">
                                  <label>{t('composition.category')}</label>
                                  <div className="category-radio-group">
                                    <label className={`category-radio-option ${inlineFormData.category === 'aalap' ? 'active' : ''}`}>
                                      <input
                                        type="radio"
                                        name="category"
                                        value="aalap"
                                        checked={inlineFormData.category === 'aalap'}
                                        onChange={() => setInlineFormData({ ...inlineFormData, category: 'aalap', type: isCarnatic ? 'Aalapana' : 'Aalap' })}
                                      />
                                      <span className="radio-custom"></span>
                                      <span className="radio-label">{isCarnatic ? t('composition.aalapanaRhythmFree') : t('composition.aalapRhythmFree')}</span>
                                    </label>
                                    <label className={`category-radio-option ${inlineFormData.category === 'gat_bandish' ? 'active' : ''}`}>
                                      <input
                                        type="radio"
                                        name="category"
                                        value="gat_bandish"
                                        checked={inlineFormData.category === 'gat_bandish'}
                                        onChange={() => setInlineFormData({ ...inlineFormData, category: 'gat_bandish', type: '' })}
                                      />
                                      <span className="radio-custom"></span>
                                      <span className="radio-label">{t('composition.rhythmBased')}</span>
                                    </label>
                                  </div>
                                </div>
                              )}
                              <div className="form-group form-group-row">
                                {isTabla && isPakhawaj && (
                                  <div className="form-field-inline">
                                    <label>Add Composition For:</label>
                                    <div className="instrument-radio-group category-radio-group">
                                      <label className={`category-radio-option ${selectedPercussion === 'tabla' ? 'active' : ''}`}>
                                        <input
                                          type="radio"
                                          name="instrument-select"
                                          value="tabla"
                                          checked={selectedPercussion === 'tabla'}
                                          onChange={() => setSelectedPercussion('tabla')}
                                        />
                                        <span className="radio-custom"></span>
                                        <span className="radio-label">Tabla</span>
                                      </label>
                                      <label className={`category-radio-option ${selectedPercussion === 'pakhawaj' ? 'active' : ''}`}>
                                        <input
                                          type="radio"
                                          name="instrument-select"
                                          value="pakhawaj"
                                          checked={selectedPercussion === 'pakhawaj'}
                                          onChange={() => setSelectedPercussion('pakhawaj')}
                                        />
                                        <span className="radio-custom"></span>
                                        <span className="radio-label">Pakhawaj</span>
                                      </label>
                                    </div>
                                  </div>
                                )}
                                {inlineFormData.category === 'gat_bandish' && (
                                  <div className="form-field-inline">
                                    <label htmlFor="type-new">{t('composition.type')}</label>
                                    <select
                                      id="type-new"
                                      value={inlineFormData.type}
                                      onChange={(e) =>
                                        setInlineFormData({ ...inlineFormData, type: e.target.value })
                                      }
                                      className="form-control"
                                      required
                                    >
                                      <option value="">{t('composition.selectType')}</option>
                                      {gatBandishTypeOptionsList.map((typeOpt) => (
                                        <option key={typeOpt} value={typeOpt}>
                                          {COMPOSITION_TYPE_TO_KEY[typeOpt] ? t(`composition.types.${COMPOSITION_TYPE_TO_KEY[typeOpt]}`) : typeOpt}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )}
                                <div className="form-field-inline">
                                  <label htmlFor="name-new">{t('composition.name')}</label>
                                  <input
                                    id="name-new"
                                    type="text"
                                    value={inlineFormData.name}
                                    onChange={(e) =>
                                      setInlineFormData({ ...inlineFormData, name: e.target.value })
                                    }
                                    placeholder={t('composition.enterCompositionName')}
                                    className="form-control"
                                    required
                                  />
                                </div>
                              </div>

                              {inlineFormData.category === 'gat_bandish' && (
                                <div className="form-group form-group-row">
                                  {isCarnatic ? (
                                    <>
                                      <div className="form-field-inline">
                                        <label htmlFor="taala-new">{t('composition.taala')}</label>
                                        <select
                                          id="taala-new"
                                          value={inlineFormData.taala}
                                          onChange={(e) =>
                                            setInlineFormData(prev => ({
                                              ...prev,
                                              taala: e.target.value,
                                              jati: prev.jati || CARNATIC_JATI_OPTIONS[1].id,
                                            }))
                                          }
                                          className="form-control"
                                        >
                                          <option value="">{t('composition.selectTaala')}</option>
                                          {CARNATIC_TAALA_OPTIONS.map((opt) => (
                                            <option key={opt} value={opt}>
                                              {opt}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="form-field-inline">
                                        <label htmlFor="jati-new">{t('composition.jati')}</label>
                                        <select
                                          id="jati-new"
                                          value={inlineFormData.jati}
                                          onChange={(e) =>
                                            setInlineFormData(prev => ({
                                              ...prev,
                                              jati: e.target.value,
                                              taala: prev.taala,
                                            }))
                                          }
                                          className="form-control"
                                        >
                                          <option value="">{t('composition.selectJati')}</option>
                                          {CARNATIC_JATI_OPTIONS.map((opt) => (
                                            <option key={opt.id} value={opt.id}>
                                              {opt.label} ({opt.beats} beats)
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </>
                                  ) : (
                                    <div className="form-field-inline">
                                      <label htmlFor="taal-new">{t('composition.taal')}</label>
                                      <Combobox
                                        id="taal-new"
                                        value={inlineFormData.taal}
                                        options={taalDisplayOptions}
                                        optionLabels={taalDisplayOptions.map((opt) => {
                                          const fullKey = TAAL_DISPLAY_TO_KEY[opt];
                                          if (fullKey) return t(`taal.${fullKey}`);

                                          const firstPart = opt.split(/\s*[—–-]\s*/)[0].trim();
                                          const key = TAAL_DISPLAY_TO_KEY[firstPart];
                                          return key ? t(`taal.${key}`) : opt;
                                        })}
                                        onChange={(value) =>
                                          setInlineFormData((prev) => ({ ...prev, taal: value }))
                                        }
                                        onSaveCustom={handleSaveCustomTaalType}
                                        placeholder={t('composition.typeOrSelectTaal')}
                                      />
                                    </div>
                                  )}
                                  <div className="form-field-inline">
                                    <label htmlFor="laya-new">{t('composition.laya')}</label>
                                    <select
                                      id="laya-new"
                                      value={inlineFormData.laya}
                                      onChange={(e) =>
                                        setInlineFormData({ ...inlineFormData, laya: e.target.value })
                                      }
                                      className="form-control"
                                    >
                                      <option value="">{t('composition.selectLaya')}</option>
                                      {LAYA_OPTIONS.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              )}

                              {SHOW_PRASANG_FIELD && (
                                <div className="form-group form-group-row">
                                  <div className="form-field-inline">
                                    <label htmlFor="prasang-new">Prasang:</label>
                                    <input
                                      id="prasang-new"
                                      type="text"
                                      value={inlineFormData.prasang}
                                      onChange={(e) =>
                                        setInlineFormData({
                                          ...inlineFormData,
                                          prasang: e.target.value,
                                        })
                                      }
                                      placeholder="e.g., Virah Ras, Bhakti Ras"
                                      className="form-control"
                                    />
                                  </div>
                                </div>
                              )}

                              {SHOW_AUDIO_FIELD && (
                                <div className="form-group">
                                  <label>Audio:</label>
                                  <div className="audio-upload-section">
                                    <div className="audio-upload-controls">
                                      <div className="audio-controls-left">
                                        <input
                                          ref={audioFileInputRef}
                                          type="file"
                                          accept="audio/*"
                                          onChange={handleAudioFileUpload}
                                          className="file-input"
                                          id="audio-file-input"
                                        />
                                        <label htmlFor="audio-file-input" className="upload-file-label">
                                          <MdCloudUpload /> Upload Audio
                                        </label>
                                        {!cameraActive.get(999) ? (
                                          <button
                                            onClick={handleStartAudioRecording}
                                            className="upload-record-btn"
                                            disabled={isRecording.get(999)}
                                          >
                                            <MdAudiotrack /> Record Audio
                                          </button>
                                        ) : (
                                          <>
                                            {isRecording.get(999) ? (
                                              <button
                                                onClick={handleStopAudioRecording}
                                                className="upload-record-btn stop"
                                              >
                                                <MdStop /> Stop Recording
                                              </button>
                                            ) : (
                                              <button
                                                onClick={handleStartAudioRecording}
                                                className="upload-record-btn"
                                              >
                                                <MdAudiotrack /> Start Recording
                                              </button>
                                            )}
                                            <button
                                              onClick={() => stopCamera(999)}
                                              className="upload-record-btn close"
                                            >
                                              <MdClose /> Close
                                            </button>
                                          </>
                                        )}
                                      </div>
                                      {inlineFormData.audioUrl && (
                                        <div className="audio-preview">
                                          <span className="audio-preview-label">Preview:</span>
                                          <audio controls src={inlineFormData.audioUrl} className="audio-player" />
                                        </div>
                                      )}
                                    </div>
                                    {audioUploading && audioProgress && (
                                      <div className="upload-progress-container">
                                        <div className="upload-progress-info">
                                          <span>Uploading audio...</span>
                                          <span>{Math.round(audioProgress.progress)}%</span>
                                        </div>
                                        <div className="upload-progress-bar-container">
                                          <div
                                            className="upload-progress-bar"
                                            style={{ width: `${audioProgress.progress}%` }}
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                              <div className="inline-form-actions">
                                <button
                                  onClick={handleSaveGatBandish}
                                  disabled={
                                    savingGatBandish ||
                                    !inlineFormData.type ||
                                    !inlineFormData.name ||
                                    (SHOW_AUDIO_FIELD && !inlineFormData.audioUrl)
                                  }
                                  className="btn btn-primary"
                                >
                                  {savingGatBandish ? (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span className="saving-spinner-small" />
                                      {t('profile.saving')}
                                    </div>
                                  ) : t('common.save')}
                                </button>
                                <button
                                  onClick={handleCloseInlineForm}
                                  className="btn btn-secondary"
                                  disabled={savingGatBandish}
                                >
                                  {t('common.cancel')}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>,
                      document.body
                    )
                    : null)}

              </div>
            )}
          </div>
        </main >
      </div >
      {
        addReferenceModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="add-reference-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-reference-title"
            onMouseDown={(e) => { if (e.target === e.currentTarget) handleAddReferenceCancel(); }}
          >
            <div className="add-reference-modal" onMouseDown={(e) => e.stopPropagation()}>
              <header className="add-reference-header">
                <span className="add-reference-header-icon" aria-hidden="true"><FiPlus /></span>
                <h2 id="add-reference-title" className="add-reference-title">{t('addMedia.title')}</h2>
              </header>

              <div className="add-reference-body">
                {!((addReferenceForm.type === 'video' || addReferenceForm.type === 'audio') && addReferenceForm.fileResult) && (
                  <div className="add-reference-field">
                    <label className="add-reference-label">Media type</label>
                    <div className="add-reference-select-wrap">
                      <select
                        className="add-reference-select"
                        value={addReferenceForm.type}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, type: e.target.value as any, fileResult: null }))}
                      >
                        <option value="link">Link (YouTube / Instagram / Facebook / TikTok)</option>
                        <option value="video">Video</option>
                        <option value="audio">Audio</option>
                        <option value="image">Image</option>
                        <option value="pdf">Document (PDF)</option>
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
                    value={addReferenceForm.title}
                    onChange={(e) => setAddReferenceForm(f => ({ ...f, title: e.target.value }))}
                  />
                </div>

                <div className="add-reference-field">
                  <label className="add-reference-label">{t('addMedia.uploadType') || 'Upload Category'}</label>
                  <div className="add-reference-select-wrap">
                    <select
                      className="add-reference-select"
                      value={addReferenceForm.uploadType || 'Performance'}
                      onChange={(e) => setAddReferenceForm(f => ({ ...f, uploadType: e.target.value as any }))}
                    >
                      {(isInstructor || isSuperAdmin) ? (
                        <>
                          <option value="Instruction">{t('categories.instruction') || 'Instruction'}</option>
                          <option value="Performance">{t('categories.performance') || 'Performance'}</option>
                          <option value="Feedback">{t('categories.feedback') || 'Feedback'}</option>
                        </>
                      ) : (
                        <>
                          <option value="Practice">{t('categories.practice') || 'Practice'}</option>
                          <option value="Performance">{t('categories.performance') || 'Performance'}</option>
                        </>
                      )}
                    </select>
                    <FiChevronDown className="add-reference-chevron" aria-hidden="true" />
                  </div>
                </div>

                {isLinkType(addReferenceForm.type) && (
                  <>
                    <div className="add-reference-field">
                      <label className="add-reference-label">Link URL</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Paste YouTube / Instagram / Facebook / TikTok URL"
                        value={addReferenceForm.url}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, url: e.target.value }))}
                      />
                    </div>
                    {(() => {
                      const parsed = parseSocialVideo(addReferenceForm.url);
                      if (addReferenceForm.url.trim() && !parsed) {
                        return (
                          <div className="add-reference-field" style={{ marginBottom: '16px' }}>
                            <div className="youtube-preview-error">
                              Invalid social video URL
                            </div>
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
                        value={addReferenceForm.notes}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addReferenceForm.type === 'video' && (
                  <>
                    {!addReferenceForm.fileResult ? (
                      <div className="add-reference-field">
                        <input
                          ref={addReferenceFileInputRef}
                          type="file"
                          accept="video/*"
                          onChange={handleAddReferenceFileChange}
                          className="add-reference-file-input"
                        />
                        <div
                          className="add-reference-upload-zone"
                          onClick={() => addReferenceFileInputRef.current?.click()}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') addReferenceFileInputRef.current?.click(); }}
                        >
                          <MdCloudUpload className="add-reference-upload-icon" />
                          <p><span className="add-reference-upload-link">Upload</span> your video or drag & drop here</p>
                        </div>
                        {/* Recording for Video */}
                        <div className="add-reference-recording-section" style={{ width: '100%', marginTop: '0px' }}>
                          {!cameraActive.get(998) ? (
                            <>
                              <div className="add-reference-or"><span>Or</span></div>
                              <div className="add-reference-record-zone" onClick={() => handleStartAddRefRecording('video')}>
                                <MdVideocam className="add-reference-record-icon" />
                                <p><span className="add-reference-upload-link">Initiate video recording</span></p>
                              </div>
                            </>
                          ) : (
                            <div className="add-reference-active-camera-container" style={{ width: '100%' }}>
                              <div className="add-reference-video-preview-container" style={{ marginBottom: '12px', minHeight: '150px' }}>
                                <video
                                  ref={(el) => { if (el) videoPreviewRefs.current.set(998, el); }}
                                  autoPlay
                                  muted
                                  playsInline
                                  className="add-reference-video-preview"
                                />
                                {isRecording.get(998) && (
                                  <div className="add-reference-recording-indicator">
                                    <div className="recording-dot-small" />
                                    <span>Recording...</span>
                                  </div>
                                )}
                              </div>
                              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                                {!isRecording.get(998) ? (
                                  <button type="button" onClick={() => startRecording(998, 'video')} className="add-reference-btn-save" style={{ background: '#dc2626', border: 'none' }}>
                                    <MdFiberManualRecord style={{ marginRight: '8px' }} /> Start recording
                                  </button>
                                ) : (
                                  <button type="button" onClick={() => stopRecording(998)} className="add-reference-btn-save" style={{ background: '#000', border: 'none' }}>
                                    <MdStop style={{ marginRight: '8px' }} /> Stop recording
                                  </button>
                                )}
                                <button type="button" onClick={() => stopCamera(998)} className="add-reference-btn-cancel">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="add-reference-field">
                        <label className="add-reference-label">Preview</label>
                        <VideoPlayer
                          className="add-reference-uploaded-media"
                          src={addReferenceForm.fileResult.url}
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
                        value={addReferenceForm.notes}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addReferenceForm.type === 'audio' && (
                  <>
                    {!addReferenceForm.fileResult ? (
                      <div className="add-reference-field">
                        <input
                          ref={addReferenceFileInputRef}
                          type="file"
                          accept="audio/*"
                          onChange={handleAddReferenceFileChange}
                          className="add-reference-file-input"
                        />
                        <div
                          className="add-reference-upload-zone"
                          onClick={() => addReferenceFileInputRef.current?.click()}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') addReferenceFileInputRef.current?.click(); }}
                        >
                          <MdCloudUpload className="add-reference-upload-icon" />
                          <p><span className="add-reference-upload-link">Upload</span> your audio or drag & drop here</p>
                        </div>
                        {/* Recording for Audio */}
                        <div className="add-reference-recording-section" style={{ width: '100%', marginTop: '0px' }}>
                          {!cameraActive.get(998) ? (
                            <>
                              <div className="add-reference-or"><span>Or</span></div>
                              <div className="add-reference-record-zone" onClick={() => handleStartAddRefRecording('audio')}>
                                <MdAudiotrack className="add-reference-record-icon" />
                                <p><span className="add-reference-upload-link">Initiate audio recording</span></p>
                              </div>
                            </>
                          ) : (
                            <div className="add-reference-active-camera-container" style={{ width: '100%' }}>
                              <div className="add-reference-audio-preview-container" style={{ marginBottom: '16px', textAlign: 'center', padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '48px', color: isRecording.get(998) ? '#dc2626' : '#64748b', marginBottom: '8px' }}>
                                  <MdAudiotrack />
                                </div>
                                <p style={{ fontWeight: 500, color: '#334155' }}>
                                  {isRecording.get(998) ? 'Recording...' : 'Audio source active'}
                                </p>
                              </div>
                              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                                {!isRecording.get(998) ? (
                                  <button type="button" onClick={() => startRecording(998, 'audio')} className="add-reference-btn-save" style={{ background: '#dc2626', border: 'none' }}>
                                    <MdFiberManualRecord style={{ marginRight: '8px' }} /> Start recording
                                  </button>
                                ) : (
                                  <button type="button" onClick={() => stopRecording(998)} className="add-reference-btn-save" style={{ background: '#000', border: 'none' }}>
                                    <MdStop style={{ marginRight: '8px' }} /> Stop recording
                                  </button>
                                )}
                                <button type="button" onClick={() => stopCamera(998)} className="add-reference-btn-cancel">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="add-reference-field">
                        <label className="add-reference-label">Preview</label>
                        <audio
                          className="add-reference-uploaded-media"
                          src={addReferenceForm.fileResult.url}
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
                        value={addReferenceForm.notes}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addReferenceForm.type === 'image' && (
                  <>
                    {!addReferenceForm.fileResult ? (
                      <div className="add-reference-field">
                        <input
                          ref={addReferenceFileInputRef}
                          type="file"
                          accept="image/*,.webp,image/webp"
                          onChange={handleAddReferenceFileChange}
                          className="add-reference-file-input"
                        />
                        <div
                          className="add-reference-upload-zone"
                          onClick={() => addReferenceFileInputRef.current?.click()}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') addReferenceFileInputRef.current?.click(); }}
                        >
                          <MdCloudUpload className="add-reference-upload-icon" />
                          <p><span className="add-reference-upload-link">Upload your image</span> or drag & drop here</p>
                        </div>
                      </div>
                    ) : (
                      <div className="add-reference-field">
                        <label className="add-reference-label">Preview</label>
                        <div className="add-reference-uploaded-image-preview">
                          <img
                            src={addReferenceForm.fileResult.url}
                            alt="Preview"
                            className="add-reference-uploaded-media"
                          />
                          <button
                            className="remove-uploaded-file-btn"
                            onClick={() => setAddReferenceForm(f => ({ ...f, fileResult: null }))}
                          >
                            <MdClose />
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="add-reference-field">
                      <label className="add-reference-label">Notes</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Notes"
                        value={addReferenceForm.notes}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addReferenceForm.type === 'pdf' && (
                  <>
                    {!addReferenceForm.fileResult ? (
                      <div className="add-reference-field">
                        <input
                          ref={addReferenceFileInputRef}
                          type="file"
                          accept="application/pdf"
                          onChange={handleAddReferenceFileChange}
                          className="add-reference-file-input"
                        />
                        <div
                          className="add-reference-upload-zone"
                          onClick={() => addReferenceFileInputRef.current?.click()}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') addReferenceFileInputRef.current?.click(); }}
                        >
                          <MdCloudUpload className="add-reference-upload-icon" />
                          <p><span className="add-reference-upload-link">Upload your PDF</span> or drag & drop here</p>
                        </div>
                      </div>
                    ) : (
                      <div className="add-reference-field">
                        <label className="add-reference-label">Uploaded File</label>
                        <div className="add-reference-uploaded-pdf-status">
                          <div className="pdf-preview-icon">
                            <FiFileText />
                          </div>
                          <div className="pdf-preview-info">
                            <span className="pdf-preview-filename">{addReferenceForm.fileResult.fileName}</span>
                            <span className="pdf-preview-ready">File ready for saving</span>
                          </div>
                          <button
                            className="remove-uploaded-file-btn"
                            onClick={() => setAddReferenceForm(f => ({ ...f, fileResult: null }))}
                          >
                            <MdClose />
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="add-reference-field">
                      <label className="add-reference-label">Notes</label>
                      <input
                        type="text"
                        className="add-reference-input"
                        placeholder="Notes"
                        value={addReferenceForm.notes}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, notes: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                {addReferenceForm.fileUploading && (
                  <div className="add-reference-uploading-container" style={{ marginTop: '16px' }}>
                    <div className="add-reference-uploading-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '13px' }}>
                      <span className="upload-status">Uploading…</span>
                      <span className="upload-progress">{uploadingFiles.get('add_reference_modal')?.progress || 0}%</span>
                    </div>
                    <div className="add-reference-progress-bar-bg" style={{ height: '6px', backgroundColor: '#f1f5f9', borderRadius: '3px', overflow: 'hidden' }}>
                      <div
                        className="add-reference-progress-bar-fill"
                        style={{
                          height: '100%',
                          width: `${uploadingFiles.get('add_reference_modal')?.progress || 0}%`,
                          backgroundColor: '#3b82f6',
                          transition: 'width 0.3s ease'
                        }}
                      />
                    </div>
                  </div>
                )}


                {(isInstructor || isSuperAdmin) && (addReferenceForm.type === 'video' || addReferenceForm.type === 'audio') && (
                  <div className="add-reference-field">
                    <label className={`add-reference-checkbox-container ${addReferenceForm.shareInCommunity ? 'checked' : ''}`}>
                      <input
                        type="checkbox"
                        checked={addReferenceForm.shareInCommunity}
                        onChange={(e) => setAddReferenceForm(f => ({ ...f, shareInCommunity: e.target.checked }))}
                        className="add-reference-checkbox-input"
                      />
                      <div className="custom-checkbox">
                        <FiCheck className="custom-checkbox-icon" />
                      </div>
                      <span className="add-reference-checkbox-label">{t('addMedia.shareInCommunityPage')}</span>
                    </label>
                  </div>
                )}
              </div>

              <footer className="add-reference-footer">
                <button type="button" className="add-reference-btn-cancel" onClick={handleAddReferenceCancel}>{t('common.cancel')}</button>
                <button type="button" className="add-reference-btn-save" onClick={handleAddReferenceSave} disabled={addReferenceForm.fileUploading}>
                  {addReferenceForm.fileUploading ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="saving-spinner-small" />
                      {t('common.saving')}
                    </div>
                  ) : t('common.save')}
                </button>
              </footer>
            </div>
          </div>,
          document.body
        )
      }

      {
        editReferenceModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="add-reference-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-reference-title"
            onMouseDown={(e) => { if (e.target === e.currentTarget) closeEditReferenceModal(); }}
          >
            <div className="add-reference-modal" onMouseDown={(e) => e.stopPropagation()}>
              <header className="add-reference-header">
                <span className="add-reference-header-icon" aria-hidden="true"><FiEdit2 /></span>
                <h2 id="edit-reference-title" className="add-reference-title">{t('common.update')}</h2>
              </header>

              <div className="add-reference-body">
                {editReferenceItem && (
                  <div className="add-reference-field">
                    <label className="add-reference-label">{t('addMedia.preview')}</label>
                    {editReferenceItem.type === 'youtube' ? (
                      (() => {
                        const ytId = editReferenceItem.youtubeId || extractYouTubeId(editReferenceItem.url || '');
                        if (!ytId) return <div className="add-reference-upload-done">{t('addMedia.preview')}</div>;
                        return (
                          <div className="youtube-preview-container">
                            <div className="youtube-preview-wrapper">
                              <img
                                src={`https://img.youtube.com/vi/${ytId}/mqdefault.jpg`}
                                alt="Video thumbnail"
                                className="youtube-preview-img"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                  (e.target as HTMLImageElement).parentElement?.classList.add('error');
                                }}
                              />
                              <div className="youtube-play-icon">
                                <FiPlay />
                              </div>
                            </div>
                            <div className="youtube-preview-info">
                              <span className="youtube-preview-valid">YouTube</span>
                            </div>
                          </div>
                        );
                      })()
                    ) : (editReferenceItem.type === 'facebook' || editReferenceItem.type === 'instagram' || editReferenceItem.type === 'tiktok') && editReferenceItem.url ? (
                      (() => {
                        const parsed = parseSocialVideo(editReferenceItem.url || '', editReferenceItem.type);
                        if (!parsed) return <div className="add-reference-upload-done">{t('addMedia.preview')}</div>;
                        return (
                          <div className="youtube-preview-container">
                            <div className="youtube-preview-wrapper">
                              <iframe
                                src={parsed.embedUrl}
                                title={`${getSocialTypeLabel(parsed.type)} preview`}
                                className="youtube-preview-img"
                                style={{ border: 0 }}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                allowFullScreen
                              />
                            </div>
                            <div className="youtube-preview-info">
                              <span className="youtube-preview-valid">{getSocialTypeLabel(parsed.type)}</span>
                            </div>
                          </div>
                        );
                      })()
                    ) : editReferenceItem.type === 'video' && editReferenceItem.url ? (
                      <VideoPlayer
                        className="add-reference-uploaded-media"
                        src={editReferenceItem.url}
                        controls
                        playsInline
                      />
                    ) : editReferenceItem.type === 'audio' && editReferenceItem.url ? (
                      <audio
                        className="add-reference-uploaded-media"
                        src={editReferenceItem.url}
                        controls
                      />
                    ) : editReferenceItem.type === 'image' && editReferenceItem.url ? (
                      <img
                        className="add-reference-uploaded-media add-reference-uploaded-media--image"
                        src={editReferenceItem.url}
                        alt={editReferenceItem.title || 'Image'}
                      />
                    ) : editReferenceItem.type === 'pdf' && editReferenceItem.url ? (
                      <div className="add-reference-uploaded-pdf-status">
                        <div className="pdf-preview-icon">
                          <FiFileText />
                        </div>
                        <div className="pdf-preview-info">
                          <span className="pdf-preview-filename">{editReferenceItem.fileName || 'Document.pdf'}</span>
                          <span className="pdf-preview-ready">{t('addMedia.typePdf')}</span>
                        </div>
                      </div>
                    ) : editReferenceItem.url ? (
                      <img
                        className="add-reference-uploaded-media add-reference-uploaded-media--image"
                        src={editReferenceItem.url}
                        alt={editReferenceItem.title || 'Preview'}
                      />
                    ) : (
                      <div className="add-reference-upload-done">{t('addMedia.preview')}</div>
                    )}
                  </div>
                )}

                <div className="add-reference-field">
                  <label className="add-reference-label">{t('addMedia.titleLabel')}</label>
                  <input
                    type="text"
                    className="add-reference-input"
                    placeholder={t('addMedia.enterTitle')}
                    value={editReferenceForm?.title || ''}
                    onChange={(e) => setEditReferenceForm((f) => (f ? { ...f, title: e.target.value } : f))}
                  />
                </div>

                <div className="add-reference-field">
                  <label className="add-reference-label">{t('addMedia.notes')}</label>
                  <input
                    type="text"
                    className="add-reference-input"
                    placeholder={t('addMedia.notes')}
                    value={editReferenceForm?.notes || ''}
                    onChange={(e) => setEditReferenceForm((f) => (f ? { ...f, notes: e.target.value } : f))}
                  />
                </div>

                <div className="add-reference-field">
                  <label className="add-reference-label">{t('addMedia.uploadType')}</label>
                  <div className="add-reference-select-wrap">
                    <select
                      className="add-reference-select"
                      value={editReferenceForm?.uploadType || 'Performance'}
                      onChange={(e) => setEditReferenceForm(f => (f ? { ...f, uploadType: e.target.value } : f))}
                    >
                      {(isInstructor || isSuperAdmin) ? (
                        <>
                          <option value="Instruction">{t('categories.instruction')}</option>
                          <option value="Performance">{t('categories.performance')}</option>
                          <option value="Feedback">{t('categories.feedback')}</option>
                        </>
                      ) : (
                        <>
                          <option value="Practice">{t('categories.practice')}</option>
                          <option value="Performance">{t('categories.performance')}</option>
                        </>
                      )}
                    </select>
                    <FiChevronDown className="add-reference-chevron" aria-hidden="true" />
                  </div>
                </div>
              </div>

              <footer className="add-reference-footer">
                <button
                  type="button"
                  className="add-reference-btn-delete"
                  onClick={() => editReferenceItem && handleDeleteReference(editReferenceItem)}
                  disabled={editReferenceSaving || !editReferenceItem?.id}
                  title="Delete"
                  aria-label="Delete reference"
                >
                  <FiTrash2 />
                </button>
                <div className="add-reference-footer-right">
                  <button type="button" className="add-reference-btn-cancel" onClick={closeEditReferenceModal} disabled={editReferenceSaving}>
                    {t('common.cancel')}
                  </button>
                  <button 
                    type="button" 
                    className="add-reference-btn-save" 
                    onClick={handleSaveEditReference} 
                    disabled={editReferenceSaving}
                    style={{ minWidth: '100px' }}
                  >
                    {editReferenceSaving ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                        <span className="saving-spinner-small" />
                        {t('common.saving')}
                      </div>
                    ) : t('common.save')}
                  </button>
                </div>
              </footer>
            </div>
          </div>,
          document.body
        )
      }

      {
        isFullScreenRecording && (addReferenceForm.type === 'video' || addReferenceForm.type === 'audio') && (isRecording.get(998) || refRecordingIdRef.current) &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fullscreen-recording-overlay">
            <div className="fullscreen-recording-container">
              {isRecording.get(998) ? (
                <>
                  <div className="fullscreen-recording-indicator">
                    <div className="recording-dot"></div>
                    <span>Recording</span>
                  </div>
                  {addReferenceForm.type === 'video' ? (
                    <video
                      ref={(el) => {
                        if (el) {
                          videoPreviewRefs.current.set(998, el);
                        }
                      }}
                      autoPlay
                      muted
                      playsInline
                      className="fullscreen-recording-video"
                      key="fullscreen-video-998"
                    />
                  ) : (
                    <div className="fullscreen-audio-recording-container">
                      <div className="fullscreen-audio-icon">
                        <MdAudiotrack />
                      </div>
                      <div className="fullscreen-audio-waveform">
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                      </div>
                    </div>
                  )}
                  <div className="fullscreen-recording-controls">
                    <button onClick={handleStopAddRefRecording} className="fullscreen-stop-btn">
                      <MdStop /> Stop Recording
                    </button>
                  </div>
                </>
              ) : refRecordingIdRef.current ? (
                <>
                  <div className="fullscreen-upload-container">
                    <div className="fullscreen-upload-icon">
                      <MdCloudUpload />
                    </div>
                    <h2 className="fullscreen-upload-title">
                      Uploading {addReferenceForm.type === 'video' ? 'Video' : 'Audio'}
                    </h2>
                    {uploadingFiles.has(refRecordingIdRef.current) ? (
                      <>
                        <div className="fullscreen-upload-progress-container">
                          <div className="fullscreen-upload-progress-bar">
                            <div
                              className="fullscreen-upload-progress-fill"
                              style={{
                                width: `${uploadingFiles.get(refRecordingIdRef.current)?.progress || 0}%`
                              }}
                            />
                          </div>
                          <div className="fullscreen-upload-progress-text">
                            {uploadingFiles.get(refRecordingIdRef.current)?.progress || 0}%
                          </div>
                        </div>
                        <p className="fullscreen-upload-status">
                          {uploadingFiles.get(refRecordingIdRef.current)?.chunkInfo || 'Uploading...'}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="fullscreen-upload-progress-container">
                          <div className="fullscreen-upload-progress-bar">
                            <div className="fullscreen-upload-progress-fill" style={{ width: '0%' }} />
                          </div>
                          <div className="fullscreen-upload-progress-text">0%</div>
                        </div>
                        <p className="fullscreen-upload-status">Preparing upload...</p>
                      </>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>,
          document.body
        )
      }

      {
        isInstructor && currentUser && (
          <ShareWithStudentsModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            instructorId={currentUser.uid}
            itemType={shareItemType}
            itemId={id || ''}
            itemTitle={raagData.name}
          />
        )
      }
      {
        isInstructor && currentUser && id && editAccessGatBandishEntry && (
          <EditAccessModal
            isOpen={editAccessModalOpen}
            onClose={() => {
              setEditAccessModalOpen(false);
              setEditAccessGatBandishEntry(null);
            }}
            instructorId={currentUser.uid}
            itemType={shareItemType}
            itemId={id}
            gatBandishId={editAccessGatBandishEntry.id}
            itemTitle={editAccessGatBandishEntry.name}
          />
        )
      }
      {
        isStudent && currentUser && userData && (
          <ShareWithInstructorModal
            isOpen={isShareWithInstructorModalOpen}
            onClose={() => setIsShareWithInstructorModalOpen(false)}
            studentId={currentUser.uid}
            itemType={shareItemType}
            itemId={id || ''}
            itemTitle={raagData.name}
            instructorIds={userData.instructorIds}
          />
        )
      }



      <DeleteConfirmationModal
        isOpen={deleteConfirmation.isOpen}
        onClose={closeDeleteConfirmation}
        onConfirm={deleteConfirmation.onConfirm}
        title={deleteConfirmation.title}
        message={deleteConfirmation.message}
        itemName={deleteConfirmation.itemName}
      />

      {
        selectedMedia && (
          <div className="raag-media-preview-overlay" onClick={() => setSelectedMedia(null)}>
            <div className="raag-media-preview-content" onClick={(e) => e.stopPropagation()}>
              <button
                className="raag-media-preview-close"
                onClick={() => setSelectedMedia(null)}
                aria-label="Close preview"
              >
                <MdClose />
              </button>
              <div className="raag-media-preview-header">
                <h2>{selectedMedia.title || selectedMedia.fileName || (selectedMedia.url ? (() => {
                  try {
                    const urlObj = new URL(selectedMedia.url!);
                    const pathname = urlObj.pathname;
                    return decodeURIComponent(pathname.split('/').pop()?.split('?')[0] || 'Media');
                  } catch {
                    return selectedMedia.url!.split('/').pop()?.split('?')[0] || 'Media';
                  }
                })() : 'Media')}</h2>
                {(selectedMedia.uploadedBy || selectedMedia.uploadedByName) && (
                  <div style={{ fontSize: '14px', color: '#666', marginTop: '6px' }}>
                    <span>Uploaded by: <span style={{ fontWeight: 500 }}>{selectedMedia.uploadedByName || 'System'}</span></span>
                    {selectedMedia.uploadedAt && (
                      <>
                        <span style={{ margin: '0 8px' }}>•</span>
                        <span>{new Date(selectedMedia.uploadedAt).toLocaleDateString()}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
              
              <div className="raag-media-preview-scroll-area">
                <div className="raag-media-preview-body">
                  {selectedMedia.type === 'youtube' && (selectedMedia.youtubeId || extractYouTubeId(selectedMedia.url || '')) ? (
                    <div className="raag-media-preview-youtube">
                      <iframe
                        src={buildYoutubeEmbedSrc(
                          String(selectedMedia.youtubeId || extractYouTubeId(selectedMedia.url || '')),
                          mediaPreviewLoop
                        )}
                        title={selectedMedia.title || selectedMedia.fileName || 'YouTube video'}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        frameBorder="0"
                      />
                    </div>
                  ) : (selectedMedia.type === 'facebook' || selectedMedia.type === 'instagram' || selectedMedia.type === 'tiktok') && selectedMedia.url ? (
                    (() => {
                      const parsed = parseSocialVideo(selectedMedia.url || '', selectedMedia.type);
                      if (!parsed) return <p className="raag-media-preview-unavailable">{`Invalid ${getSocialTypeLabel(selectedMedia.type)} URL`}</p>;
                      return (
                        <div className="raag-media-preview-youtube">
                          <iframe
                            src={parsed.embedUrl}
                            title={selectedMedia.title || `${getSocialTypeLabel(parsed.type)} video`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            frameBorder="0"
                          />
                        </div>
                      );
                    })()
                  ) : selectedMedia.type === 'video' && selectedMedia.url ? (
                    <VideoPlayer
                      src={selectedMedia.url}
                      controls
                      className="raag-media-preview-video"
                      autoPlay
                      loop={mediaPreviewLoop}
                    />
                  ) : selectedMedia.type === 'pdf' && selectedMedia.url ? (
                    <div className="raag-media-preview-pdf-wrapper">
                      <PdfViewer url={selectedMedia.url} />
                    </div>
                  ) : selectedMedia.type === 'audio' && selectedMedia.url ? (
                    <div className="raag-media-preview-audio-container">
                      <div className="raag-media-preview-audio-icon">
                        <MdAudiotrack />
                      </div>
                      <audio
                        src={selectedMedia.url}
                        controls
                        className="raag-media-preview-audio"
                        autoPlay
                      />
                    </div>
                  ) : selectedMedia.url ? (
                    <img
                      src={selectedMedia.url}
                      alt={selectedMedia.title || selectedMedia.fileName || 'Preview'}
                      className="raag-media-preview-image"
                    />
                  ) : (
                    <p className="raag-media-preview-unavailable">Preview not available</p>
                  )}
                </div>

                <div className="raag-media-preview-footer">
                  {((selectedMedia.type === 'video' && selectedMedia.url) ||
                    (selectedMedia.type === 'youtube' &&
                      !!(selectedMedia.youtubeId || extractYouTubeId(selectedMedia.url || '')))) && (
                    <MediaLoopToggle
                      enabled={mediaPreviewLoop}
                      onToggle={() => setMediaPreviewLoop((v) => !v)}
                      label={t('common.loop')}
                    />
                  )}
                  <a
                    href={selectedMedia.url || (selectedMedia.type === 'youtube' ? `https://www.youtube.com/watch?v=${selectedMedia.youtubeId}` : '#')}
                    onClick={(e) => {
                      if (selectedMedia.type === 'youtube') {
                        return;
                      }
                      e.preventDefault();
                      if (selectedMedia.url) {
                        downloadFile(selectedMedia.url, selectedMedia.fileName || 'media');
                      }
                    }}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="raag-media-preview-download"
                  >
                    {selectedMedia.type === 'youtube' ? (
                      <>
                        <FiPlay /> Open in YouTube
                      </>
                    ) : (
                      <>
                        <MdDownload size={18} /> Download
                      </>
                    )}
                  </a>
                </div>

                {(selectedMedia.type === 'video' || selectedMedia.type === 'audio' || (selectedMedia as any).mediaType === 'video' || (selectedMedia as any).mediaType === 'audio' || selectedMedia.type === 'youtube' || selectedMedia.type === 'image' || selectedMedia.type === 'pdf') && selectedMedia.id && (
                  <MediaComments 
                    mediaId={selectedMedia.id} 
                    authorName={userDisplayName}
                    targetCollection={selectedMedia.parentCategoryId ? "media" : "uploads"}
                    parentPath={
                      selectedMedia.parentCategoryId
                        ? [collectionName, id, 'gatBandish', selectedMedia.parentCategoryId]
                        : [collectionName, id]
                    }
                    onCommentAdded={() => {
                      console.log('Comment added for media:', selectedMedia.id);
                      // Real-time subscription will update the count automatically.
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        )
      }
      {/* Hidden PDF Export Container - Only visible during capturing */}
      <div className="pdf-export-outer-container" style={{ position: 'absolute', left: '-9999px', top: '0', width: '1100px', backgroundColor: '#fff', color: '#000' }}>
        <style>
          {`
            .pdf-export-container .notation-grid-table {
              width: 100% !important;
              table-layout: fixed !important;
              border-collapse: collapse !important;
              border-radius: 0 !important;
            }
            .pdf-export-container .notation-grid-table thead th,
            .pdf-export-container .notation-grid-table tbody td {
              border-radius: 0 !important;
            }
            .pdf-export-container .notation-col-beat-header,
            .pdf-export-container .notation-grid-table tbody td {
              min-width: 40px !important;
              width: auto !important;
              padding: 8px 4px !important;
              font-size: 14px !important;
            }
            .pdf-export-container .notation-col-section-header,
            .pdf-export-container .notation-col-section-label {
              min-width: 60px !important;
              width: 60px !important;
              font-size: 14px !important;
            }
            .pdf-export-container .notation-col-swar {
              font-size: 16px !important;
              letter-spacing: 0.3em !important;
            }
            .pdf-export-container .beat-header-container .beat-marker-small {
              font-size: 12px !important;
            }
            .pdf-export-container .notation-meend-style > div {
              position: relative !important;
              z-index: 1 !important;
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              border-top: 2px solid #333 !important;
              border-top-left-radius: 50% 25px !important;
              border-top-right-radius: 50% 25px !important;
              border-bottom-left-radius: 0 !important;
              border-bottom-right-radius: 0 !important;
              padding-top: 16px !important;
              letter-spacing: normal !important;
            }
            .pdf-export-container .notation-meend-style.notation-meend-compact > div {
              border-top-left-radius: 50% 10px !important;
              border-top-right-radius: 50% 10px !important;
              padding-top: 9px !important;
            }
            .pdf-export-container .notation-meend-style.notation-meend-compact.notation-meend-notes-2 > div {
              border-top-left-radius: 50% 7px !important;
              border-top-right-radius: 50% 7px !important;
              padding-top: 7px !important;
            }
            .pdf-export-container .notation-meend-style.notation-meend-compact.notation-meend-notes-3 > div {
              border-top-left-radius: 50% 8px !important;
              border-top-right-radius: 50% 8px !important;
              padding-top: 8px !important;
            }
            .pdf-export-container .notation-phrases-style > div {
              position: relative !important;
              z-index: 1 !important;
              display: inline-flex !important;
              align-items: center !important;
              justify-content: center !important;
              border-bottom: 2px solid #333 !important;
              border-bottom-left-radius: 50% 25px !important;
              border-bottom-right-radius: 50% 25px !important;
              border-top-left-radius: 0 !important;
              border-top-right-radius: 0 !important;
              padding-bottom: 12px !important;
              letter-spacing: normal !important;
            }
            .pdf-export-container .notation-meend-style > div,
            .pdf-export-container .notation-phrases-style > div {
              padding-left: 8px !important;
              padding-right: 8px !important;
              gap: 4px !important;
            }
            .pdf-export-container .notation-meend-style.notation-meend-span-width > div {
              width: 100% !important;
              display: flex !important;
              justify-content: space-between !important;
            }
            .pdf-export-container .notation-phrases-style.notation-phrases-span-width > div {
              width: 100% !important;
              display: flex !important;
              justify-content: space-between !important;
            }

            .pdf-export-container .notation-grid-table tbody tr:last-child td:last-child {
                border-bottom-right-radius: 0 !important;
            }

            .pdf-export-container .notation-grid-table tbody:last-child tr:last-child td:last-child {
              border-bottom-right-radius: 0 !important;
            }

            .pdf-export-container .notation-grid-table tbody:last-child tr:last-child td.notation-col-label:first-child {
              border-bottom-left-radius: 0 !important;
            }

            .pdf-export-container .notation-grid-table tbody:last-child tr:last-child td.notation-col-section-label:first-child {
              border-bottom-left-radius: 0 !important;
            }

             .pdf-export-container .notation-grid-table tbody:last-child tr:last-child td.notation-col-section-label {
              border-bottom-left-radius: 0 !important;
              border-top-left-radius: 0 !important;
            }

            .pdf-export-container .notation-grid-table tbody tr:last-child td.notation-col-section-label:first-child {
              border-bottom-left-radius: 0 !important;
              border-top-left-radius: 0 !important;
            }

            .pdf-export-container .notation-grid-table tbody tr:last-child td.notation-col-section-label {
              border-bottom-left-radius: 0 !important;
              border-top-left-radius: 0 !important;
            }

            .pdf-export-container .notation-grid-table tbody:last-child tr:last-child td.notation-col-swar:last-child {
              border-bottom-right-radius: 0 !important;
            }

            .pdf-export-container .notation-grid-table tbody:last-child tr:last-child td.notation-col-actions:last-child {
              border-bottom-right-radius: 0 !important;
            }
            .pdf-export-container .pdf-export-container .notation-header-fullscreen-button {
              display: none !important;
            }

            .pdf-export-container .detail-table tr td:last-child {
              border-top-right-radius: 0 !important;
              border-bottom-right-radius: 0 !important;
            }

            .pdf-export-container .komal-underline {
              left: 2px !important;
              width: calc(100% - 4px) !important;
              bottom: -1px !important;
            }

            .pdf-export-container .teevra-ma-marker {
              left: 50% !important;
              transform: translateX(-50%) !important;
            }

            .pdf-export-container .notation-octave-dot-lower,
            .pdf-export-container .notation-octave-dot-higher {
              left: 0 !important;
              width: 100% !important;
              text-align: center !important;
              transform: none !important;
            }
          `}
        </style>
        {exportingEntry && (
          <div ref={pdfExportRef} className="pdf-export-container" style={{ padding: '20px 0', backgroundColor: '#fff' }}>
            {(() => {
              const notationDocId = `gatBandish_${exportingEntry.id}`;
              const notationEntry = notationEntries.find((n: any) => n.id === notationDocId);
              if (!notationEntry) return <p>Loading notation data...</p>;
              
              const { notationData } = notationEntry;
              const rows = (notationData.notationRows || []).map((r: any, i: number) => ({ ...r, index: i }));
              if (rows.length === 0) return <p>No notation data available.</p>;

              const phrases: { phraseId: string; sectionLabel: string; rows: any[] }[] = [];
              rows.forEach((row: any) => {
                const pId = row.phraseId || 'default';
                const lastPhrase = phrases[phrases.length - 1];
                if (lastPhrase && lastPhrase.phraseId === pId) {
                  lastPhrase.rows.push(row);
                } else {
                  phrases.push({
                    phraseId: pId,
                    sectionLabel: row.sectionLabel || 'Sthayi',
                    rows: [row]
                  });
                }
              });

              const sections = phrases.map(phrase => {
                const { rows: tableRows } = convertNotationDataToTableProps(phrase.rows, phrase.sectionLabel);
                return { label: phrase.sectionLabel, rows: tableRows };
              }).filter(s => s.rows.length > 0);

              return (
                <div className="pdf-full-content">
                  <div style={{ marginBottom: '30px', borderBottom: '2px solid #1a1a1a', paddingBottom: '15px' }}>
                    <h1 style={{ fontSize: '28px', margin: '0 0 10px 0', color: '#1a1a1a' }}>
                      {exportingEntry.name}
                    </h1>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', fontSize: '13px', color: '#555' }}>
                      <span><strong>Raag:</strong> {raagData?.name}</span>
                      <span><strong>Type:</strong> {COMPOSITION_TYPE_TO_KEY[exportingEntry.type] ? t(`composition.types.${COMPOSITION_TYPE_TO_KEY[exportingEntry.type]}`) : (GAT_BANDISH_TYPE_LABELS[exportingEntry.type] || exportingEntry.type)}</span>
                      <span><strong>Taal:</strong> {exportingEntry.taal ? (TAAL_DISPLAY_TO_KEY[exportingEntry.taal.split(/\s*[—–-]\s*/)[0].trim()] ? t(`taal.${TAAL_DISPLAY_TO_KEY[exportingEntry.taal.split(/\s*[—–-]\s*/)[0].trim()]}`) : exportingEntry.taal) : 'N/A'}</span>
                      {exportingEntry.laya && <span><strong>Laya:</strong> {exportingEntry.laya}</span>}
                    </div>
                  </div>

                  <div className="pdf-notation-table-wrapper" style={{ overflow: 'visible' }}>
                    <NotationTableNew
                      sections={sections}
                      beatsPerCycle={notationData.beatsPerCycle || 16}
                      notationSystem={notationSystem}
                      taalName={exportingEntry.taal || ''}
                      isAalap={exportingEntry.type === 'Aalap'}
                      hideHeader={false}
                      containerStyle={{ boxShadow: 'none', border: '1px solid #eee' }}
                      isFullscreenMode={true}
                    />
                  </div>
                  
                  <div style={{ 
                    marginTop: '50px', 
                    fontSize: '11px', 
                    color: '#999', 
                    textAlign: 'center',
                    borderTop: '1px solid #f0f0f0',
                    paddingTop: '20px'
                  }}>
                    Generated by Music App — {new Date().toLocaleDateString()}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
        {isWesternModalOpen && typeof document !== 'undefined' && createPortal(
          <WesternItemModal
            open={isWesternModalOpen}
            onClose={() => setIsWesternModalOpen(false)}
            itemType="composition"
            initialData={raagData as any}
            onSave={async (data) => {
              if (!id) return;
              try {
                await updateWesternItem(id, {
                  name: data.name,
                  description: data.description,
                  instrument: data.instrument,
                  notationFiles: data.notationFiles
                });
                setRaagData(prev => prev ? {
                  ...prev,
                  name: data.name,
                  description: data.description,
                  instrument: data.instrument,
                  notationFiles: data.notationFiles
                } as any : null);
                setIsWesternModalOpen(false);
              } catch (err) {
                console.error('Error updating western item:', err);
                alert('Failed to save. Please try again.');
              }
            }}
          />,
          document.body
        )}
      </div>
    </div >
  );
};

export default RaagDetailEnhanced;

