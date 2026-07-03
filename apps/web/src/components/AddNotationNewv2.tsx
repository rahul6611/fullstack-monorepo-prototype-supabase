import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { StudentUser } from '../types/user';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { v4 as uuidv4 } from 'uuid';
import { GoChevronLeft } from 'react-icons/go';
import { MdChevronRight } from 'react-icons/md';
import { ROUTES } from '../utils/routes';
import NotationTableNew, { type StaticNotationCell } from './NotationTableNew';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { parseNestedMusicInput } from '../utils/NestedMusicParser';
import { parseStrokeMusicInput } from '../utils/StrokeMusicParser';
import { parseLyricsMusicInput } from '../utils/LyricsMusicParser';
import { parsePercussionBolInput } from '../utils/PercussionBolParser';
import { isBolVisible } from '../utils/bolVisibilityPrefs';
import { useAuth } from '../contexts/AuthContext';
import { getCustomBolButtons, setCustomBolButtons, type CustomBolButton } from '../services/bolCustomButtonsService';
import BolManageModal from './BolManageModal';
import { TABLA_BOL_GROUPS, PAKHAVAJ_BOL_GROUPS, MRIDANGAM_BOL_GROUPS } from '../utils/bolConstants';
import { getLineTypeOptions } from '../utils/notationParser';
import { getAllLineTypeOptions, saveCustomLineType } from '../utils/customLineTypes';
import { addRaagNotation, getOrCreateNotationDocId, updateRaagNotationRow, getRaagNotationById, getGatBandishEntries, updateRaagNotation } from '../services/raagService';
import Combobox from './Combobox';
import NotationSymbolModal from './NotationSymbolModal';
import './AddNotation.css';
import './Library.css';
import './RaagDetailEnhanced.css';

const capitalizeFirstLetter = (s: string) => {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const renderBolText = (raw: string): React.ReactNode => {
  if (!raw) return raw;
  const text = capitalizeFirstLetter(raw);
  const dottedMap: { [key: string]: string } = {
    'ṭ': 't', 'Ṭ': 'T', 'ḍ': 'd', 'Ḍ': 'D', 'ṇ': 'n', 'Ṇ': 'N', 'ṣ': 's', 'Ṣ': 'S', 'ḷ': 'l', 'Ḷ': 'L', 'ṛ': 'r', 'Ṛ': 'R'
  };
  
  const hasDotted = Object.keys(dottedMap).some(d => text.includes(d));
  if (!hasDotted) return text;

  const result: React.ReactNode[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (dottedMap[char]) {
      result.push(
        <span key={i} className="phonetic-dot-char">{dottedMap[char]}</span>
      );
    } else {
      result.push(char);
    }
  }
  return result;
};



const AddNotationNewv2: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const { notationSystem, lineTypes: notationSystemLineTypes, musicSubStyleTypes, userProfile, accountType, preferences } = useUserPreferences();

  const isAuthorizedForLayakari = useMemo(() => {
    const allowedEmailsString = import.meta.env.VITE_LAYAKARI_INSTRUCTOR_EMAILS || '';
    const allowedEmails = allowedEmailsString.split(',').map(e => e.trim().toLowerCase()).filter(e => e !== '');
    
    const allowedUIDsString = import.meta.env.VITE_LAYAKARI_INSTRUCTOR_UIDS || '';
    const allowedUIDs = allowedUIDsString.split(',').map(id => id.trim()).filter(id => id !== '');
    
    if (!userProfile) return false;
    
    const currentUserEmail = userProfile.emailAddress?.toLowerCase();
    const isInstructorMatch = currentUserEmail && allowedEmails.includes(currentUserEmail);
    
    const isStudentOfAuthorized = userProfile.accountType === 'Student' && 
      (userProfile as StudentUser).instructorEmails?.some(email => allowedEmails.includes(email));
      
    return isInstructorMatch || isStudentOfAuthorized;
  }, [userProfile]);

  const subStyles = useMemo(() => musicSubStyleTypes?.map(s => s.toLowerCase()) || [], [musicSubStyleTypes]);
  const isCarnatic = useMemo(() => {
    return subStyles.some(s => s.includes('carnatic') || ['mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil', 'sarasvati veena', 'saraswati veena'].includes(s));
  }, [subStyles]);
  const isHindustani = !isCarnatic;

  const isDhrupad = subStyles.includes('dhrupad');
  const isRudraVeena = subStyles.includes('rudra veena');

  const isVocal = subStyles.includes('vocal');
  const isMelody = subStyles.includes('melody') || subStyles.some(s => ['sitar', 'sarod', 'rudra veena', 'santoor', 'flute', 'violin', 'harmonium', 'saxophone', 'saraswati veena'].includes(s));
  const isPercussion = subStyles.some(s => ['tabla', 'pakhawaj', 'pakhavaj', 'mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil'].includes(s));

  const isTabla = subStyles.includes('tabla');
  const isPakhawaj = subStyles.includes('pakhawaj') || subStyles.includes('pakhavaj');
  const isMridangam = subStyles.some(s => ['mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil'].includes(s));

  const isSitar = subStyles.includes('sitar');
  const isSarod = subStyles.includes('sarod');
  const isSantoor = subStyles.includes('santoor');
  const isFlute = subStyles.includes('flute');

  const showStrokeTab = isMelody && isHindustani;

  const visibleTabs = useMemo(() => {
    const tabs: Array<'swar' | 'stroke' | 'lyrics' | 'bol' | 'pakhawajBol' | 'mridangamBol' | 'finger' | 'layakari'> = [];

    tabs.push('swar');
    if (isAuthorizedForLayakari) tabs.push('layakari');
    
    const styles = musicSubStyleTypes?.map(s => s.toLowerCase()) || [];
    const isAdmin = accountType === 'SuperAdmin';

    const hasTablaPref = preferences?.showTablaTab;
    const hasPakhawajPref = preferences?.showPakhawajTab;
    const hasMridangamPref = preferences?.showMridangamTab;

    let teachesTabla = styles.includes('tabla');
    let teachesPakhawaj = styles.includes('pakhawaj') || styles.includes('pakhavaj');
    let teachesMridangam = styles.some(s => ['mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil'].includes(s));

    if (!isPercussion) {
      if (isHindustani) {
        if (isDhrupad || isRudraVeena) {
          teachesPakhawaj = true;
          teachesTabla = false; 
        } else {
          teachesTabla = true;
          teachesPakhawaj = false;
        }
      } else if (isCarnatic) {
        teachesMridangam = true; 
      }
    }

    const finalShowTabla = teachesTabla || hasTablaPref || isAdmin;
    const finalShowPakhawaj = teachesPakhawaj || hasPakhawajPref || isAdmin;
    const finalShowMridangam = teachesMridangam || hasMridangamPref || isAdmin;

    if (finalShowPakhawaj) tabs.push('pakhawajBol');
    if (finalShowTabla) tabs.push('bol');
    if (finalShowMridangam) tabs.push('mridangamBol');

    tabs.push('lyrics');

   
    const isVocalOnly = isVocal && !isDhrupad;
    if (!isPercussion && !isVocalOnly) {
      if (isMelody || isRudraVeena) {
        tabs.push('stroke');
        tabs.push('finger');
      }
    }

    return tabs;
  }, [musicSubStyleTypes, accountType, isPercussion, isSitar, isSarod, isFlute, isAuthorizedForLayakari, isRudraVeena, showStrokeTab, isHindustani, isCarnatic, isDhrupad, isVocal, isMelody, preferences]);
  const isSong = location.pathname.startsWith('/song/');
  const isTaal = location.pathname.startsWith('/taal/');
  const isLaya = location.pathname.startsWith('/laya/');
  const isTihai = location.pathname.startsWith('/tihai/');
  const isComposition = location.pathname.startsWith('/composition/');
  const { raagId: paramRaagId } = useParams<{ raagId: string }>();
   const raagId = (location.state as any)?.raagId || paramRaagId;
  const collectionName = (location.state as any)?.collectionName || (isSong ? 'songs' : isTaal ? 'taals' : isLaya ? 'laya' : isTihai ? 'tihai' : isComposition ? 'compositions' : 'raags');
  const returnToTarget = isSong ? 'song' : isTaal ? 'taal' : isLaya ? 'laya' : isTihai ? 'tihai' : isComposition ? 'composition' : 'raag';
  const returnTo = (location.state as any)?.returnTo || (raagId ? `/${returnToTarget}/${raagId}/notation` : ROUTES.LIBRARY);
  const gatBandishEntryId = (location.state as any)?.gatBandishEntryId as string | undefined;
  const editNotation = (location.state as any)?.editNotation;
  const editRowIndex = (location.state as any)?.editRowIndex as number | undefined;
  const isEditMode = !!editNotation;
  const [saving, setSaving] = useState(false);
  const [showSavedMessage, setShowSavedMessage] = useState<boolean>(false);
  const autoSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSaveInProgressRef = useRef<boolean>(false);
  const [autoSavedNotationId, setAutoSavedNotationId] = useState<string | null>(null);
  const [autoSavedRowIndex, setAutoSavedRowIndex] = useState<number | null>(null);
  const [autoSavedRowCount, setAutoSavedRowCount] = useState<number>(0);
  const [targetNotationDocId, setTargetNotationDocId] = useState<string | null>(isEditMode && editNotation?.id ? editNotation.id : null);
  const [beatsPerCycle, setBeatsPerCycle] = useState<number>(16);
  const [taalName, setTaalName] = useState<string>('');
  const [isSymbolModalOpen, setIsSymbolModalOpen] = useState(false);
  const [isAalapComposition, setIsAalapComposition] = useState<boolean>(false);
  const hasInitializedEditValuesRef = useRef(false);
  const hasAppliedDefaultLineTypeRef = useRef(false);
  const [bolLanguage, setBolLanguage] = useState<'en' | 'hi'>('en');

  const [sessionPhraseId] = useState(() => {
    if (isEditMode && editNotation?.notationData?.notationRows && typeof editRowIndex === 'number') {
      const row = editNotation.notationData.notationRows[editRowIndex];
      return row?.phraseId || uuidv4();
    }
    return uuidv4();
  });

  const overlayRef = useRef<HTMLDivElement>(null);
  const strokeOverlayRef = useRef<HTMLDivElement>(null);
  const lyricsOverlayRef = useRef<HTMLDivElement>(null);
  const bolOverlayRef = useRef<HTMLDivElement>(null);
  const pakhawajBolOverlayRef = useRef<HTMLDivElement>(null);
  const mridangamBolOverlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const loadGatDetails = async () => {
      if (!raagId || !gatBandishEntryId) return;
      try {
        const entries = await getGatBandishEntries(raagId, collectionName);
        if (cancelled) return;
        const entry = entries.find((e: any) => e.id === gatBandishEntryId);
        if (entry) {
          const aalap = entry.type === 'Aalap' || entry.type === 'Aalapana';
          setIsAalapComposition(aalap);
          if (aalap) {
            setSelectedLineType('Phrase');
          }
          if (entry.taal) {
            const m = entry.taal.match(/(\d+)\s*beats?/i) || entry.taal.match(/\((\d+)\)$/);
            if (m) {
              setBeatsPerCycle(parseInt(m[1], 10));
            }
            setTaalName(entry.taal);
          }
        }
      } catch (err) {
        console.error('Error loading gat details:', err);
      }
    };
    loadGatDetails();
    return () => { cancelled = true; };
  }, [raagId, gatBandishEntryId, collectionName]);





  const [activeNotationTab, setActiveNotationTab] = useState<'swar' | 'stroke' | 'lyrics' | 'bol' | 'pakhawajBol' | 'mridangamBol' | 'finger' | 'layakari'>(visibleTabs[0] || 'swar');

  useEffect(() => {
    if (visibleTabs.length > 0) {
      setActiveNotationTab(visibleTabs[0]);
    }
  }, [visibleTabs[0]]);
  const [selectedLineType, setSelectedLineType] = useState<string>('Sthayi');
  const [startBeat, setStartBeat] = useState<number>(1);
  const [startBeatInput, setStartBeatInput] = useState<string>('1');
  const [notationText, setNotationText] = useState<string>('');
  const notationTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [cursorPosition, setCursorPosition] = useState<number>(0);

  const [strokeText, setStrokeText] = useState<string>('');
  const strokeInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [strokeCursorPosition, setStrokeCursorPosition] = useState<number>(0);

  const [lyricsText, setLyricsText] = useState<string>('');
  const lyricsInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [lyricsCursorPosition, setLyricsCursorPosition] = useState<number>(0);

  const [bolText, setBolText] = useState<string>('');
  const bolInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [bolCursorPosition, setBolCursorPosition] = useState<number>(0);

  const [pakhawajBolText, setPakhawajBolText] = useState<string>('');
  const pakhawajBolInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [pakhawajBolCursorPosition, setPakhawajBolCursorPosition] = useState<number>(0);

  const [mridangamBolText, setMridangamBolText] = useState<string>('');
  const mridangamBolInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [mridangamBolCursorPosition, setMridangamBolCursorPosition] = useState<number>(0);

  const [fingerText, setFingerText] = useState<string>('');
  const fingerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [fingerCursorPosition, setFingerCursorPosition] = useState<number>(0);
  const fingerOverlayRef = useRef<HTMLDivElement>(null);

  const [layakariText, setLayakariText] = useState<string>('');
  const layakariInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [layakariCursorPosition, setLayakariCursorPosition] = useState<number>(0);
  const layakariOverlayRef = useRef<HTMLDivElement>(null);

  const [previewCells, setPreviewCells] = useState<StaticNotationCell[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [strokeCells, setStrokeCells] = useState<StaticNotationCell[]>([]);
  const [lyricsCells, setLyricsCells] = useState<StaticNotationCell[]>([]);
  const [bolCells, setBolCells] = useState<StaticNotationCell[]>([]);
  const [pakhawajBolCells, setPakhawajBolCells] = useState<StaticNotationCell[]>([]);
  const [mridangamBolCells, setMridangamBolCells] = useState<StaticNotationCell[]>([]);
  const [fingerCells, setFingerCells] = useState<StaticNotationCell[]>([]);
  const [layakariCells, setLayakariCells] = useState<StaticNotationCell[]>([]);

  type SwarOctaveMode = 'normal' | 'lower' | 'doubleLower' | 'higher';
  const [swarOctaveMode, setSwarOctaveMode] = useState<SwarOctaveMode>('normal');
  const [showDottedNoteSeparators, setShowDottedNoteSeparators] = useState<boolean>(false);
  const [isMultipleBeatsMenuOpen, setIsMultipleBeatsMenuOpen] = useState<boolean>(false);
  const [multipleBeatsMenuPos, setMultipleBeatsMenuPos] = useState<{ top: number; left: number; maxHeight?: number } | null>(null);
  const multipleBeatsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const multipleBeatsMenuRef = useRef<HTMLDivElement | null>(null);
  const notationNavRef = useRef<HTMLDivElement>(null);
  const [showRightArrow, setShowRightArrow] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (notationNavRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = notationNavRef.current;
        setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 5);
      }
    };

    const currentNav = notationNavRef.current;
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
  }, [visibleTabs]);

  useLayoutEffect(() => {
    const refs = [
      notationTextareaRef,
      strokeInputRef,
      lyricsInputRef,
      bolInputRef,
      pakhawajBolInputRef,
      mridangamBolInputRef,
      layakariInputRef,
    ];
    refs.forEach(ref => {
      if (ref.current) {
        ref.current.style.height = 'auto';
        const scrollHeight = ref.current.scrollHeight;
        ref.current.style.height = Math.max(38, scrollHeight + 2) + 'px';
      }
    });
  }, [notationText, strokeText, lyricsText, bolText, pakhawajBolText, mridangamBolText, activeNotationTab]);

  const parseAndSetPreview = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setPreviewCells([]);
      setParseError(null);
      return;
    }
    try {
      const parsed = parseNestedMusicInput(text) as unknown as StaticNotationCell[];
      setPreviewCells(parsed);
      setParseError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Parse error';
      setParseError(msg);
    }
  }, []);

  const setNotationTextAndPreview = useCallback(
    (nextText: string) => {
      setNotationText(nextText);
      parseAndSetPreview(nextText);
    },
    [parseAndSetPreview],
  );



  const setStrokeTextAndCells = useCallback((nextText: string) => {
    setStrokeText(nextText);
    const trimmed = nextText.trim();
    if (!trimmed) {
      setStrokeCells([]);
      return;
    }
    setStrokeCells(parseStrokeMusicInput(nextText) as unknown as StaticNotationCell[]);
  }, []);

  const setLyricsTextAndCells = useCallback((nextText: string) => {
    setLyricsText(nextText);
    const trimmed = nextText.trim();
    if (!trimmed) {
      setLyricsCells([]);
      return;
    }
    setLyricsCells(parseLyricsMusicInput(nextText) as unknown as StaticNotationCell[]);
  }, []);

  const setBolTextAndCells = useCallback((nextText: string) => {
    setBolText(nextText);
    const trimmed = nextText.trim();
    if (!trimmed) {
      setBolCells([]);
      return;
    }
    setBolCells(parsePercussionBolInput(nextText) as unknown as StaticNotationCell[]);
  }, []);

  const setPakhawajBolTextAndCells = useCallback((nextText: string) => {
    setPakhawajBolText(nextText);
    const trimmed = nextText.trim();
    if (!trimmed) {
      setPakhawajBolCells([]);
      return;
    }
    setPakhawajBolCells(parsePercussionBolInput(nextText) as unknown as StaticNotationCell[]);
  }, []);

  const setMridangamBolTextAndCells = useCallback((nextText: string) => {
    setMridangamBolText(nextText);
    const trimmed = nextText.trim();
    if (!trimmed) {
      setMridangamBolCells([]);
      return;
    }
    setMridangamBolCells(parsePercussionBolInput(nextText) as unknown as StaticNotationCell[]);
  }, []);

  const setFingerTextAndCells = useCallback((nextText: string) => {
    setFingerText(nextText);
    const trimmed = nextText.trim();
    if (!trimmed) {
      setFingerCells([]);
      return;
    }
    setFingerCells(parseLyricsMusicInput(nextText) as unknown as StaticNotationCell[]);
  }, []);

  const setLayakariTextAndCells = useCallback((nextText: string) => {
    setLayakariText(nextText);
    const trimmed = nextText.trim();
    if (!trimmed) {
      setLayakariCells([]);
      return;
    }
    setLayakariCells(parsePercussionBolInput(nextText) as unknown as StaticNotationCell[]);
  }, []);


  const getContiguousEditRange = useCallback((allRows: any[], targetIndex: number) => {
    if (!allRows[targetIndex]) return { start: 0, end: allRows.length - 1 };

    const targetRow = allRows[targetIndex];
    const targetPhraseId = targetRow.phraseId || 'default';
    const targetLabel = targetRow.sectionLabel;

    let start = targetIndex;
    while (start > 0) {
      const prev = allRows[start - 1];
      const prevPid = prev.phraseId || 'default';
      const prevLabel = prev.sectionLabel;

      const match = (targetPhraseId !== 'default')
        ? (prevPid === targetPhraseId)
        : (prevPid === 'default' && prevLabel === targetLabel);

      if (match) start--;
      else break;
    }

    let end = targetIndex;
    while (end < allRows.length - 1) {
      const next = allRows[end + 1];
      const nextPid = next.phraseId || 'default';
      const nextLabel = next.sectionLabel;

      const match = (targetPhraseId !== 'default')
        ? (nextPid === targetPhraseId)
        : (nextPid === 'default' && nextLabel === targetLabel);

      if (match) end++;
      else break;
    }
    return { start, end };
  }, []);

  useEffect(() => {
    if (hasInitializedEditValuesRef.current) return;
    if (isEditMode && editNotation && editNotation.notationData) {
      const data = editNotation.notationData;

      if (data.beatsPerCycle) setBeatsPerCycle(data.beatsPerCycle);
      if (data.startBeat) {
        setStartBeat(data.startBeat);
        setStartBeatInput(String(data.startBeat));
      }

      if (editRowIndex !== undefined && data.notationRows && data.notationRows[editRowIndex]) {
        const label = data.notationRows[editRowIndex].sectionLabel;
        if (label) {
          setSelectedLineType(label);
        } else if (data.selectedLineType) {
          setSelectedLineType(data.selectedLineType);
        }
      } else if (data.selectedLineType) {
        setSelectedLineType(data.selectedLineType);
      } else if (data.sectionLabels && Object.values(data.sectionLabels).length > 0) {
        const firstLabel = Object.values(data.sectionLabels)[0];
        if (typeof firstLabel === 'string') setSelectedLineType(firstLabel);
      }

      const rows = data.notationRows || [];



      let targetAutoSaveIndex = 0;
      let targetAutoSaveCount = rows.length;

      if (editRowIndex !== undefined && rows[editRowIndex]) {
        const range = getContiguousEditRange(rows, editRowIndex);
        targetAutoSaveIndex = range.start;
        targetAutoSaveCount = range.end - range.start + 1;
      }

      setAutoSavedRowIndex(targetAutoSaveIndex);
      setAutoSavedRowCount(targetAutoSaveCount);

      const reconstructText = (type: 'swar' | 'tabla' | 'lyric' | 'stroke' | 'pakhawaj' | 'mridangam' | 'finger' | 'layakari') => {
        const rows = data.notationRows || [];

        let processedRows: any[] = [];
        if (editRowIndex !== undefined && rows[editRowIndex]) {
          const range = getContiguousEditRange(rows, editRowIndex);
          processedRows = rows.slice(range.start, range.end + 1);
        } else {
          processedRows = rows;
        }

        let allEntries: any[] = [];
        let accumulatedBeat = 0;




        const beatsPerCycleVal = data.beatsPerCycle || 16;

        processedRows.forEach((r: any) => {
          if (r.entries) {
            const rowEntries = r.entries.map((e: any) => {
              const cyclePos = ((e.absoluteBeat - 1) % beatsPerCycleVal) + 1;

              const newAbsBeat = accumulatedBeat + cyclePos;
              return {
                ...e,
                absoluteBeat: newAbsBeat
              };
            });
            allEntries = allEntries.concat(rowEntries);
          }
          accumulatedBeat += beatsPerCycleVal;
        });

        if (allEntries.length === 0 && data.notation && editRowIndex === undefined) {
          Object.keys(data.notation).forEach(key => {
            const beatData = data.notation[key];
            const beat = parseInt(key, 10);
            if (!isNaN(beat)) {
              allEntries.push({ ...beatData, absoluteBeat: beat });
            }
          });
        }

        allEntries.sort((a, b) => a.absoluteBeat - b.absoluteBeat);

        if (allEntries.length === 0) return '';

        const minBeat = data.startBeat || 1;
        const lastBeat = allEntries.length > 0 ? allEntries[allEntries.length - 1].absoluteBeat : minBeat;
        const maxBeat = Math.max(lastBeat, minBeat);

        const parts: string[] = [];
        let currentBeat = 1;

        while (currentBeat <= maxBeat) {
          if (currentBeat < minBeat) {
            parts.push('');
            currentBeat += 1;
            continue;
          }
          const entry = allEntries.find((e: any) => e.absoluteBeat === currentBeat);
          if (entry) {
            let val = '';
            if (type === 'swar') val = entry.swar || '';
            else if (type === 'tabla') val = entry.tabla || '';
            else if (type === 'pakhawaj') val = entry.pakhawaj || '';
            else if (type === 'lyric') val = entry.lyric || entry.lyrics || '';
            else if (type === 'stroke') val = entry.stroke || '';
            else if (type === 'mridangam') val = entry.mridangam || '';
            else if (type === 'finger') val = entry.finger || '';
            else if (type === 'layakari') val = entry.layakari || '';

            parts.push(val);

            const match = val.match(/\/(\d+)/);
            let span = 1;
            if (match) {
              const s = parseInt(match[1], 10);
              if (!isNaN(s) && s > 0) span = s;
            }
            currentBeat += span;
          } else {
            parts.push('');
            currentBeat += 1;
          }
        }

        while (parts.length > 0 && parts[parts.length - 1] === '') {
          parts.pop();
        }
        return parts.join(', ');
      };

      const swarText = reconstructText('swar');
      setNotationTextAndPreview(swarText);
      setCursorPosition(swarText.length);

      const reconstructedStrokeText = reconstructText('stroke');
      setStrokeTextAndCells(reconstructedStrokeText);
      setStrokeCursorPosition(reconstructedStrokeText.length);

      const reconstructedLyricsText = reconstructText('lyric');
      setLyricsTextAndCells(reconstructedLyricsText);
      setLyricsCursorPosition(reconstructedLyricsText.length);

      const reconstructedBolText = reconstructText('tabla');
      setBolTextAndCells(reconstructedBolText);
      setBolCursorPosition(reconstructedBolText.length);

      const reconstructedPakhawajBolText = reconstructText('pakhawaj');
      setPakhawajBolTextAndCells(reconstructedPakhawajBolText);
      setPakhawajBolCursorPosition(reconstructedPakhawajBolText.length);

      const reconstructedMridangamBolText = reconstructText('mridangam');
      setMridangamBolTextAndCells(reconstructedMridangamBolText);
      setMridangamBolCursorPosition(reconstructedMridangamBolText.length);

      const reconstructedFingerText = reconstructText('finger');
      setFingerTextAndCells(reconstructedFingerText);
      setFingerCursorPosition(reconstructedFingerText.length);

      const reconstructedLayakariText = reconstructText('layakari');
      setLayakariTextAndCells(reconstructedLayakariText);
      setLayakariCursorPosition(reconstructedLayakariText.length);
      hasInitializedEditValuesRef.current = true;
    }
  }, [isEditMode, editNotation, setNotationTextAndPreview, setStrokeTextAndCells, setLyricsTextAndCells, setBolTextAndCells, setPakhawajBolTextAndCells, setMridangamBolTextAndCells, setFingerTextAndCells, setLayakariTextAndCells]);

  type StaticCellToken =
    | string
    | {
      type: string;
      content: StaticCellToken[];
    };

  const flattenCellDataToText = useCallback((tokens: StaticCellToken[]): string => {
    const parts: string[] = [];
    const walk = (t: StaticCellToken) => {
      if (typeof t === 'string') {
        const s = t.trim();
        if (s) parts.push(s);
        return;
      }
      if (t.type) {
        parts.push(t.type);
      }
      (t.content || []).forEach(walk);
    };
    tokens.forEach(walk);
    return parts.join(' ').trim();
  }, []);

  const buildBeatTextMap = useCallback((cells: StaticNotationCell[]): Map<number, string> => {
    const m = new Map<number, string>();
    cells.forEach((c) => {
      const txt = flattenCellDataToText((c.data || []) as unknown as StaticCellToken[]);
      if (txt) m.set(c.beatIndex, txt);
    });
    return m;
  }, [flattenCellDataToText]);

  const prepareNotationData = useCallback(() => {
    if (!raagId) return null;

    const phraseId = sessionPhraseId;
    const bolByBeat = buildBeatTextMap(bolCells);
    const pakhawajByBeat = buildBeatTextMap(pakhawajBolCells);
    const mridangamByBeat = buildBeatTextMap(mridangamBolCells);
    const lyricsByBeat = buildBeatTextMap(lyricsCells);
    const strokeByBeat = buildBeatTextMap(strokeCells);
    const fingerByBeat = buildBeatTextMap(fingerCells);
    const swarByBeat = buildBeatTextMap(previewCells);
    const layakariByBeat = buildBeatTextMap(layakariCells);

    const allBeats = new Set<number>();
    [bolByBeat, pakhawajByBeat, mridangamByBeat, lyricsByBeat, strokeByBeat, swarByBeat, fingerByBeat, layakariByBeat].forEach((mm) => {
      mm.forEach((_, beat) => allBeats.add(beat));
    });

    const entries = Array.from(allBeats)
      .sort((a, b) => a - b)
      .map((absoluteBeat) => {
        const beat = ((absoluteBeat - 1) % beatsPerCycle) + 1;
        const swar = swarByBeat.get(absoluteBeat) ?? '';
        const tabla = bolByBeat.get(absoluteBeat) ?? '';
        const pakhawaj = pakhawajByBeat.get(absoluteBeat) ?? '';
        const mridangam = mridangamByBeat.get(absoluteBeat) ?? '';
        const lyric = lyricsByBeat.get(absoluteBeat) ?? '';
        const stroke = strokeByBeat.get(absoluteBeat) ?? '';
        const finger = fingerByBeat.get(absoluteBeat) ?? '';
        const layakari = layakariByBeat.get(absoluteBeat) ?? '';
        return {
          phraseId,
          absoluteBeat,
          beat,
          ...(swar ? { swar } : {}),
          ...(tabla ? { tabla } : {}),
          ...(pakhawaj ? { pakhawaj } : {}),
          ...(mridangam ? { mridangam } : {}),
          ...(lyric ? { lyric } : {}),
          ...(stroke ? { stroke } : {}),
          ...(finger ? { finger } : {}),
          ...(layakari ? { layakari } : {}),
        };
      });

    const notationRows = [];
    const maxBeat = entries.length > 0 ? entries[entries.length - 1].absoluteBeat : 0;
    const numCycles = maxBeat > 0 ? Math.ceil(maxBeat / beatsPerCycle) : 1;

    for (let i = 0; i < numCycles; i++) {
      const start = i * beatsPerCycle + 1;
      const end = (i + 1) * beatsPerCycle;
      const cycleEntries = entries.filter((e) => e.absoluteBeat >= start && e.absoluteBeat <= end);

      notationRows.push({
        index: i,
        phraseId,
        sectionLabel: selectedLineType,
        entries: cycleEntries,
      });
    }

    return {
      beatsPerCycle,
      selectedLineType,
      startBeat,
      sectionLabels: { [phraseId]: selectedLineType },
      notationRows,
    };
  }, [raagId, buildBeatTextMap, bolCells, pakhawajBolCells, mridangamBolCells, lyricsCells, strokeCells, previewCells, fingerCells, layakariCells, selectedLineType, startBeat, beatsPerCycle, sessionPhraseId]);

  const hasMeaningfulInput = useMemo(() => {
    // Treat commas/whitespace-only as "no value" (so preview stays hidden).
    return notationText.replace(/[,\s]/g, '').length > 0;
  }, [notationText]);

  const isSwarInputEmpty = useMemo(() => !notationText.trim(), [notationText]);

  const hasAnyMeaningfulInput = useMemo(() => {
    const meaningful = (t: string) => t.replace(/[,\s]/g, '').length > 0;
    return meaningful(notationText) || meaningful(strokeText) || meaningful(lyricsText) || meaningful(bolText) || meaningful(pakhawajBolText) || meaningful(mridangamBolText) || meaningful(fingerText) || meaningful(layakariText);
  }, [notationText, strokeText, lyricsText, bolText, pakhawajBolText, mridangamBolText, fingerText, layakariText]);

  useEffect(() => {
    let cancelled = false;
    const resolveTargetDoc = async () => {
      if (!raagId) return;
      if (isEditMode && editNotation?.id) {
        setTargetNotationDocId(editNotation.id);
        return;
      }
      if (gatBandishEntryId) {
        setTargetNotationDocId(`gatBandish_${gatBandishEntryId}`);
        return;
      }
      try {
        const docId = await getOrCreateNotationDocId(raagId, collectionName);
        if (!cancelled) setTargetNotationDocId(docId);
      } catch (err) {
        console.error('Error resolving notation document id:', err);
      }
    };
    resolveTargetDoc();
    return () => { cancelled = true; };
  }, [raagId, gatBandishEntryId]);

  const handleAutoSave = useCallback(async () => {
    if (!raagId) return;
    if (autoSaveInProgressRef.current) return;
    const notationData = prepareNotationData();
    if (!notationData) return;

    const rows = (notationData as any)?.notationRows;
    if (!Array.isArray(rows) || rows.length === 0) return;
    if (!hasAnyMeaningfulInput) return;

    autoSaveInProgressRef.current = true;
    try {
      const docId = targetNotationDocId || autoSavedNotationId;
      if (!docId) return;

      if (autoSavedRowIndex === null) {
        const existingEntry = await getRaagNotationById(raagId, docId, collectionName).catch(() => null);
        const existingLen = Array.isArray((existingEntry as any)?.notationData?.notationRows)
          ? (existingEntry as any).notationData.notationRows.length
          : 0;


        const rowsWithIndex = rows.map((r: any, i: number) => ({
          ...r,
          index: existingLen + i
        }));

        const dataToSave = { ...notationData, notationRows: rowsWithIndex };

        await addRaagNotation(raagId, dataToSave, { notationDocId: docId, collectionName });

        setAutoSavedNotationId(docId);
        setAutoSavedRowIndex(existingLen);
        setAutoSavedRowCount(rows.length);
      } else {
        const existingEntry = await getRaagNotationById(raagId, docId, collectionName).catch(() => null);
        if (existingEntry) {
          const existingData = existingEntry.notationData || {};
          const existingRows = Array.isArray(existingData.notationRows) ? existingData.notationRows : [];

          const newRows = [...existingRows];

          if (autoSavedRowIndex < newRows.length) {
            const countToRemove = autoSavedRowCount > 0 ? autoSavedRowCount : 1;

            const rowsWithIndex = rows.map((r: any, i: number) => ({
              ...r,
              index: autoSavedRowIndex + i
            }));

            newRows.splice(autoSavedRowIndex, countToRemove, ...rowsWithIndex);

            const reIndexedRows = newRows.map((r: any, i: number) => ({ ...r, index: i }));

            const mergedSectionLabels = {
              ...(existingData.sectionLabels || {}),
              ...(notationData as any).sectionLabels
            };

            await updateRaagNotation(raagId, docId, {
              ...existingData,
              sectionLabels: mergedSectionLabels,
              notationRows: reIndexedRows
            }, collectionName);

            setAutoSavedRowCount(rows.length);
          } else {
            const appendIndex = existingRows.length;

            const rowsWithIndex = rows.map((r: any, i: number) => ({
              ...r,
              index: appendIndex + i
            }));

            const dataToSave = { ...notationData, notationRows: rowsWithIndex };

            await addRaagNotation(raagId, dataToSave, { notationDocId: docId, collectionName });

            setAutoSavedRowIndex(appendIndex);
            setAutoSavedRowCount(rows.length);
          }
        }
      }
      setShowSavedMessage(true);
      setTimeout(() => setShowSavedMessage(false), 2000);

    } catch (error) {
      console.error('Error auto-saving notation:', error);
    } finally {
      autoSaveInProgressRef.current = false;
    }
  }, [raagId, prepareNotationData, targetNotationDocId, autoSavedNotationId, autoSavedRowIndex, autoSavedRowCount, hasAnyMeaningfulInput]);

  useEffect(() => {
    if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    autoSaveTimeoutRef.current = setTimeout(() => {
      handleAutoSave();
    }, 500);
    return () => {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    };
  }, [notationText, strokeText, lyricsText, bolText, pakhawajBolText, mridangamBolText, fingerText, layakariText, selectedLineType, startBeat, handleAutoSave]);

  const handleSaveNotation = useCallback(async () => {
    if (!raagId) {
      alert('No raag ID found. Cannot save notation.');
      return;
    }
    if (!hasAnyMeaningfulInput) {
      alert('Please enter notation first');
      return;
    }

    setSaving(true);
    try {
      const notationData = prepareNotationData();
      if (!notationData) return;

      const notationDocId = (isEditMode && editNotation?.id)
        ? editNotation.id
        : (gatBandishEntryId ? `gatBandish_${gatBandishEntryId}` : undefined);

      if (isEditMode && editNotation?.id && !gatBandishEntryId) {
        await updateRaagNotation(raagId, notationDocId, notationData, collectionName);
      } else {
        if (isEditMode && notationDocId && editRowIndex !== undefined) {
          try {
            const existingEntry = await getRaagNotationById(raagId, notationDocId, collectionName);
            if (existingEntry && existingEntry.notationData && existingEntry.notationData.notationRows) {
              const existingRows = existingEntry.notationData.notationRows;
              const targetRow = existingRows[editRowIndex];
              const range = getContiguousEditRange(existingRows, editRowIndex);

              let newRows = notationData.notationRows || [];
              let finalRows = [
                ...existingRows.slice(0, range.start),
                ...newRows,
                ...existingRows.slice(range.end + 1)
              ];

              finalRows = finalRows.map((r, idx) => ({ ...r, index: idx }));

              await updateRaagNotation(raagId, notationDocId, {
                ...existingEntry.notationData,
                ...notationData,
                notationRows: finalRows,
                sectionLabels: {
                  ...existingEntry.notationData.sectionLabels,
                  ...notationData.sectionLabels
                }
              }, collectionName);
            } else {
              await updateRaagNotation(raagId, notationDocId, notationData, collectionName);
            }

          } catch (e) {
            console.error("Error merging edit:", e);
            await updateRaagNotation(raagId, notationDocId, notationData, collectionName);
          }
        } else if (isEditMode && notationDocId) {
          await updateRaagNotation(raagId, notationDocId, notationData, collectionName);
        } else {
          let currentNotationDocId = notationDocId;

          if (!currentNotationDocId && raagId) {
            if (gatBandishEntryId) {
              currentNotationDocId = `gatBandish_${gatBandishEntryId}`;
            }
          }

          if (currentNotationDocId) {
            const existingEntry = await getRaagNotationById(raagId, currentNotationDocId, collectionName).catch(() => null);
            const existingLen = Array.isArray((existingEntry as any)?.notationData?.notationRows)
              ? (existingEntry as any).notationData.notationRows.length
              : 0;

            const rowsWithIndex = (notationData.notationRows || []).map((r: any, i: number) => ({
              ...r,
              index: existingLen + i
            }));

            await addRaagNotation(raagId, { ...notationData, notationRows: rowsWithIndex }, { notationDocId: currentNotationDocId, collectionName });
          } else {
            await addRaagNotation(raagId, notationData, { notationDocId, collectionName });
          }
        }

      }

      if (returnTo) {
        navigate(returnTo, {
          replace: true,
          state: {
            ...(location.state as object),
            fromAddNotation: true,
            activeTab: 'bandish',
            openGatBandishEntryId: gatBandishEntryId,
          },
        });
      } else {
        navigate(`${ROUTES.LIBRARY}/${isSong ? 'songs' : 'raag'}`, { replace: true });
      }
    } catch (error) {
      console.error('Error saving notation:', error);
      alert('Failed to save notation. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [raagId, hasAnyMeaningfulInput, prepareNotationData, selectedLineType, gatBandishEntryId, returnTo, navigate]);

  const clampCursorPos = useCallback((pos: number, text: string) => {
    return Math.max(0, Math.min(pos, text.length));
  }, []);

  const getPhraseIndexFromCursor = useCallback((text: string, pos: number) => {
    const safePos = clampCursorPos(pos, text);
    // phraseIndex is 1-based and equals (#commas before cursor) + 1
    return text.slice(0, safePos).split(',').length;
  }, [clampCursorPos]);

  const getSpanForSegment = useCallback((segment: string): number => {
    const m = segment.trim().match(/^\/\s*(\d+)\s*/);
    if (!m) return 1;
    const n = parseInt(m[1], 10);
    return Number.isFinite(n) && n > 1 ? n : 1;
  }, []);



  const getNumericChhandSpanForCell = useCallback((cell: StaticNotationCell | undefined): number | null => {
    if (!cell?.data || cell.data.length === 0) return null;
    const first = cell.data.find((t) => t !== null && t !== undefined);
    if (!first || typeof first === 'string') return null;
    const type = (first as any).type;
    if (typeof type !== 'string') return null;
    const m = type.trim().match(/^\/\s*(\d+)\s*$/);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    return Number.isFinite(n) && n > 1 ? n : null;
  }, []);

  const activeInputText = useMemo(() => {
    if (activeNotationTab === 'stroke') return strokeText;
    if (activeNotationTab === 'lyrics') return lyricsText;
    if (activeNotationTab === 'bol') return bolText;
    if (activeNotationTab === 'pakhawajBol') return pakhawajBolText;
    if (activeNotationTab === 'mridangamBol') return mridangamBolText;
    if (activeNotationTab === 'finger') return fingerText;
    if (activeNotationTab === 'layakari') return layakariText;
    return notationText;
  }, [activeNotationTab, strokeText, lyricsText, bolText, pakhawajBolText, mridangamBolText, fingerText, layakariText, notationText]);

  const activeCursorPos = useMemo(() => {
    if (activeNotationTab === 'stroke') return strokeCursorPosition;
    if (activeNotationTab === 'lyrics') return lyricsCursorPosition;
    if (activeNotationTab === 'bol') return bolCursorPosition;
    if (activeNotationTab === 'pakhawajBol') return pakhawajBolCursorPosition;
    if (activeNotationTab === 'mridangamBol') return mridangamBolCursorPosition;
    if (activeNotationTab === 'finger') return fingerCursorPosition;
    if (activeNotationTab === 'layakari') return layakariCursorPosition;
    return cursorPosition;
  }, [activeNotationTab, strokeCursorPosition, lyricsCursorPosition, bolCursorPosition, pakhawajBolCursorPosition, mridangamBolCursorPosition, fingerCursorPosition, layakariCursorPosition, cursorPosition]);

  const activePhraseIndex = useMemo(() => {
    return getPhraseIndexFromCursor(activeInputText, activeCursorPos);
  }, [activeInputText, activeCursorPos, getPhraseIndexFromCursor]);

  const beatStartByPhraseIndex = useMemo(() => {
    const segments = activeInputText.split(',');
    const beatStarts = new Map<number, number>();
    let beat = 1;
    for (let i = 0; i < segments.length; i++) {
      const phraseIndex = i + 1;
      beatStarts.set(phraseIndex, beat);
      beat += getSpanForSegment(segments[i]);
    }
    beatStarts.set(segments.length + 1, beat);
    return beatStarts;
  }, [activeInputText, getSpanForSegment]);

  const activeBeatIndex = useMemo(() => {
    return beatStartByPhraseIndex.get(activePhraseIndex) ?? 1;
  }, [activePhraseIndex, beatStartByPhraseIndex]);

  const activeBeatDisplay = useMemo(() => {
    const segments = activeInputText.split(',');
    const currentSegment = segments[Math.max(0, activePhraseIndex - 1)] ?? '';

    const absStart = beatStartByPhraseIndex.get(activePhraseIndex) ?? 1;
    let span = getSpanForSegment(currentSegment);

    if (activeNotationTab === 'swar') {
      const cell = previewCells.find((c) => c.phraseIndex === activePhraseIndex);
      if (cell) {
        const cellSpan = getNumericChhandSpanForCell(cell);
        if (cellSpan) {
          span = cellSpan;
        }
      }
    }

    const formatBeat = (b: number) => {
      return String(((b - 1) % beatsPerCycle) + 1);
    };

    return span > 1
      ? `${formatBeat(absStart)}-${formatBeat(absStart + span - 1)}`
      : formatBeat(absStart);
  }, [
    activeInputText,
    activePhraseIndex,
    activeNotationTab,
    beatStartByPhraseIndex,
    previewCells,
    getNumericChhandSpanForCell,
    getSpanForSegment,
    beatsPerCycle,
  ]);

  const updateNotationTextAndPreview = useCallback(
    (updater: (prev: string) => string) => {
      setNotationText((prev) => {
        const next = updater(prev);
        parseAndSetPreview(next);
        return next;
      });
    },
    [parseAndSetPreview],
  );

  const applyLeadingCommasToAllInputs = useCallback((commasNeeded: number) => {
    const applyLeadingCommas = (text: string): string => {
      const trimmed = text.trim();
      const withoutLeading = trimmed.replace(/^[\s,]*/, '');
      const prefix = commasNeeded > 0 ? ','.repeat(commasNeeded) : '';
      return prefix + withoutLeading;
    };

    const prefixLen = commasNeeded > 0 ? commasNeeded : 0;

    const newNotation = applyLeadingCommas(notationText);
    updateNotationTextAndPreview(() => newNotation);
    requestAnimationFrame(() => {
      if (notationTextareaRef.current) {
        try {
          notationTextareaRef.current.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
      setCursorPosition(prefixLen);
    });

    const newStroke = applyLeadingCommas(strokeText);
    setStrokeTextAndCells(newStroke);
    requestAnimationFrame(() => {
      if (strokeInputRef.current) {
        try {
          strokeInputRef.current.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
      setStrokeCursorPosition(prefixLen);
    });

    const newLyrics = applyLeadingCommas(lyricsText);
    setLyricsTextAndCells(newLyrics);
    requestAnimationFrame(() => {
      if (lyricsInputRef.current) {
        try {
          lyricsInputRef.current.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
      setLyricsCursorPosition(prefixLen);
    });

    const newBol = applyLeadingCommas(bolText);
    setBolTextAndCells(newBol);
    requestAnimationFrame(() => {
      if (bolInputRef.current) {
        try {
          bolInputRef.current.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
      setBolCursorPosition(prefixLen);
    });

    const newPakhawajBol = applyLeadingCommas(pakhawajBolText);
    setPakhawajBolTextAndCells(newPakhawajBol);
    requestAnimationFrame(() => {
      if (pakhawajBolInputRef.current) {
        try {
          pakhawajBolInputRef.current.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
      setPakhawajBolCursorPosition(prefixLen);
    });

    const newLayakari = applyLeadingCommas(layakariText);
    setLayakariTextAndCells(newLayakari);
    requestAnimationFrame(() => {
      if (layakariInputRef.current) {
        try {
          layakariInputRef.current.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
      setLayakariCursorPosition(prefixLen);
    });

    const newMridangamBol = applyLeadingCommas(mridangamBolText);
    setMridangamBolTextAndCells(newMridangamBol);
    requestAnimationFrame(() => {
      if (mridangamBolInputRef.current) {
        try {
          mridangamBolInputRef.current.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
      setMridangamBolCursorPosition(prefixLen);
    });

    // Keep focus on the active tab's input, so typing continues where the user is editing.
    requestAnimationFrame(() => {
      let el: HTMLTextAreaElement | HTMLInputElement | null = null;
      if (activeNotationTab === 'swar') el = notationTextareaRef.current;
      else if (activeNotationTab === 'stroke') el = strokeInputRef.current;
      else if (activeNotationTab === 'lyrics') el = lyricsInputRef.current;
      else if (activeNotationTab === 'finger') el = fingerInputRef.current;
      else if (activeNotationTab === 'bol') el = bolInputRef.current;
      else if (activeNotationTab === 'pakhawajBol') el = pakhawajBolInputRef.current;
      else if (activeNotationTab === 'mridangamBol') el = mridangamBolInputRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        try {
          el.setSelectionRange(prefixLen, prefixLen);
        } catch { }
      }
    });
  }, [
    notationText,
    updateNotationTextAndPreview,
    strokeText,
    setStrokeTextAndCells,
    lyricsText,
    setLyricsTextAndCells,
    bolText,
    setBolTextAndCells,
    pakhawajBolText,
    setPakhawajBolTextAndCells,
    mridangamBolText,
    setMridangamBolTextAndCells,
    activeNotationTab,
  ]);

  const handleBeatClick = useCallback((targetBeat: number) => {
    const rawText = activeInputText;
    const parts = rawText.split(',');

    let currentBeat = 1;
    let foundIndex = -1;

    for (let i = 0; i < parts.length; i++) {
      const span = getSpanForSegment(parts[i]);
      if (targetBeat >= currentBeat && targetBeat < currentBeat + span) {
        foundIndex = i;
        break;
      }
      currentBeat += span;
    }

    if (foundIndex === -1) {
      foundIndex = parts.length;
    }

    let pos = 0;
    for (let i = 0; i < foundIndex; i++) {
      pos += parts[i].length + 1;
    }

    if (foundIndex < parts.length) {
      const match = parts[foundIndex].match(/^\s*/);
      if (match) {
        pos += match[0].length;
      }
    }

    let inputEl: HTMLInputElement | HTMLTextAreaElement | null = null;
    let setCursorFn: ((pos: number) => void) | null = null;

    if (activeNotationTab === 'swar') {
      inputEl = notationTextareaRef.current;
      setCursorFn = setCursorPosition;
    } else if (activeNotationTab === 'stroke') {
      inputEl = strokeInputRef.current;
      setCursorFn = setStrokeCursorPosition;
    } else if (activeNotationTab === 'lyrics') {
      inputEl = lyricsInputRef.current;
      setCursorFn = setLyricsCursorPosition;
    } else if (activeNotationTab === 'bol') {
      inputEl = bolInputRef.current;
      setCursorFn = setBolCursorPosition;
    } else if (activeNotationTab === 'pakhawajBol') {
      inputEl = pakhawajBolInputRef.current;
      setCursorFn = setPakhawajBolCursorPosition;
    }

    if (inputEl) {
      requestAnimationFrame(() => {
        inputEl?.focus({ preventScroll: true });
        try {
          inputEl?.setSelectionRange(pos, pos);
        } catch { }
        if (setCursorFn) setCursorFn(pos);
      });
    }
  }, [activeInputText, activeNotationTab, getSpanForSegment]);

  const lineTypeOptions = useMemo(() => {
    if (isAalapComposition) {
      return ['Phrase'];
    }
    if (isSong) {
      return ['Antara', 'Bridge', 'Chorus', 'Intro', 'Sthayi'];
    }
    const customLineTypes = getAllLineTypeOptions().filter(
      (lt) => !notationSystemLineTypes.includes(lt) && !getLineTypeOptions().includes(lt),
    );
    return [...notationSystemLineTypes, ...customLineTypes].sort((a, b) => a.localeCompare(b));
  }, [notationSystemLineTypes, isSong, isAalapComposition]);

  useEffect(() => {
    if (!hasAppliedDefaultLineTypeRef.current && (!selectedLineType || !selectedLineType.trim()) && lineTypeOptions.length > 0) {
      setSelectedLineType(lineTypeOptions[0]);
      hasAppliedDefaultLineTypeRef.current = true;
      return;
    }
    if (selectedLineType && selectedLineType.trim()) {
      hasAppliedDefaultLineTypeRef.current = true;
    }
  }, [lineTypeOptions, selectedLineType]);

  const handleLineTypeChange = (value: string) => {
    setSelectedLineType(value);
  };

  const handleSaveCustomLineType = (value: string) => {
    saveCustomLineType(value);
  };

  const handleStartBeatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setStartBeatInput(value);

    if (value === '') return;

    const numValue = parseInt(value, 10);
    if (!Number.isFinite(numValue) || numValue < 1) return;

    const newStartBeat = numValue;
    const oldStartBeat = startBeat;
    setStartBeat(newStartBeat);

    if (newStartBeat !== oldStartBeat) {
      const commasNeeded = newStartBeat > 1 ? newStartBeat - 1 : 0;
      applyLeadingCommasToAllInputs(commasNeeded);
    }
  };

  const handleStartBeatBlur = () => {
    const value = startBeatInput.trim();
    const n = parseInt(value, 10);
    if (value === '' || !Number.isFinite(n) || n < 1) {
      setStartBeatInput('1');
      setStartBeat(1);
    }
  };

  const isBhatkhandeStyle = notationSystem === 'hindustani_bhatkhande' || notationSystem === 'paluskar';
  const TEEVRA_OVERLINE = '\u030D';

  const getSwarTokenListForMode = useCallback((mode: SwarOctaveMode): string[] => {
    if (mode === 'doubleLower') {
      return ['..S', '..r', '..R', '..g', '..G', '..M', '..M’', '..P', '..d', '..D', '..n', '..N', '.S'];
    }
    if (mode === 'lower') {
      return ['..S', '.r', '.R', '.g', '.G', '.M', '.M’', '.P', '.d', '.D', '.n', '.N', 'S'];
    }
    if (mode === 'higher') {
      return ['S.', 'r.', 'R.', 'g.', 'G.', 'M.', 'M’.', 'P.', 'd.', 'D.', 'n.', 'N.', 'S..'];
    }
    return ['S', 'r', 'R', 'g', 'G', 'M', 'M’', 'P', 'd', 'D', 'n', 'N', 'S.'];
  }, []);

  const swarTokensForLayout = useMemo(() => {
    const t = getSwarTokenListForMode(swarOctaveMode);
    return {
      firstS: t[0],
      r: t[1],
      R: t[2],
      g: t[3],
      G: t[4],
      M: !isBhatkhandeStyle ? t[5].replace(/M/g, 'm') : t[5],
      Mp: isBhatkhandeStyle ? t[6].replace(/M[’']/g, `M${TEEVRA_OVERLINE}`) : t[6],
      P: t[7],
      d: t[8],
      D: t[9],
      n: t[10],
      N: t[11],
      lastS: t[12],
    };
  }, [getSwarTokenListForMode, swarOctaveMode, isBhatkhandeStyle]);

  const parseSwarToken = (token: string): { baseNote: string; octaveType: 'lower' | 'higher' | 'double-lower' | 'triple-lower' | 'double-higher' | 'normal' } => {
    if (token.startsWith('...')) return { baseNote: token.substring(3), octaveType: 'triple-lower' };
    if (token.startsWith('..')) return { baseNote: token.substring(2), octaveType: 'double-lower' };
    if (token.startsWith('.')) return { baseNote: token.substring(1), octaveType: 'lower' };
    if (token.endsWith('..')) return { baseNote: token.slice(0, -2), octaveType: 'double-higher' };
    if (token.endsWith('.')) return { baseNote: token.replace(/\.+$/, ''), octaveType: 'higher' };
    return { baseNote: token, octaveType: 'normal' };
  };

  const renderSwarButtonContent = (token: string) => {
    const { baseNote, octaveType } = parseSwarToken(token);
    const normalizedBase = baseNote.replace(/[\u2018\u2019\u02BC\u2032]/g, "'");
    const isTeevraM =
      normalizedBase === "M'" ||
      normalizedBase === `M${TEEVRA_OVERLINE}` ||
      normalizedBase.includes('\u0304') ||
      normalizedBase.includes('\u0305') ||
      normalizedBase.includes('\u030D');

    const isKomalNote = /^[rgdn]$/i.test(normalizedBase) && normalizedBase === normalizedBase.toLowerCase();

    const renderKomalWithUnderscore = (note: string) => {
      if (isBhatkhandeStyle && isKomalNote) {
        return (
          <span style={{ position: 'relative', display: 'inline-block' }}>
            <span>{note.toUpperCase()}</span>
            <span
              style={{
                position: 'absolute',
                bottom: '-2px',
                left: '1px',
                width: 'calc(100% - 2px)',
                height: '2px',
                backgroundColor: 'currentColor',
                borderRadius: '1px',
              }}
            />
          </span>
        );
      }
      return isKomalNote ? note.toLowerCase() : note;
    };

    const baseDisplay = isTeevraM ? 'M' : normalizedBase.replace(/'/g, '');

    if (octaveType === 'lower' || octaveType === 'double-lower' || octaveType === 'triple-lower') {
      return (
        <span className="swar-button-content swar-button-lower" style={{ position: 'relative', display: 'inline-block' }}>
          {isTeevraM ? (
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {isBhatkhandeStyle && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-7px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: '2px',
                    height: '8px',
                    backgroundColor: '#2d2d2d',
                    borderRadius: '1px',
                    zIndex: 10,
                  }}
                />
              )}
              {baseDisplay}
            </span>
          ) : (
            renderKomalWithUnderscore(baseDisplay)
          )}
          <span
            className="swar-octave-dot-lower"
            style={{
              position: 'absolute',
              bottom: isKomalNote && isBhatkhandeStyle ? '-8px' : '-4px',
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: '1.2em',
              lineHeight: '1',
              fontWeight: 'bold',
              color: '#2d2d2d',
            }}
          >
            {octaveType === 'triple-lower' ? '...' : octaveType === 'double-lower' ? '..' : '.'}
          </span>
        </span>
      );
    }

    if (octaveType === 'higher' || octaveType === 'double-higher') {
      if (isTeevraM && isBhatkhandeStyle) {
        return (
          <span style={{ position: 'relative', display: 'inline-block' }}>
            <span
              style={{
                position: 'absolute',
                top: '-9px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '2px',
                height: '9px',
                backgroundColor: '#2d2d2d',
                borderRadius: '1px',
                zIndex: 10,
              }}
            />
            {baseDisplay}
            <span
              className="swar-octave-dot-higher"
              style={{
                position: 'absolute',
                top: '-10px',
                left: '50%',
                transform: 'translateX(-50%)',
                fontSize: '1.2em',
                lineHeight: '1',
                fontWeight: 'bold',
                color: '#2d2d2d',
              }}
            >
              {octaveType === 'double-higher' ? '..' : '.'}
            </span>
          </span>
        );
      }

      return (
        <span className="swar-button-content swar-button-higher" style={{ position: 'relative', display: 'inline-block' }}>
          <span
            className="swar-octave-dot-higher"
            style={{
              position: 'absolute',
              top: '-8px',
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: '1.2em',
              lineHeight: '1',
              fontWeight: 'bold',
              color: '#2d2d2d',
            }}
          >
            {octaveType === 'double-higher' ? '..' : '.'}
          </span>
          {isTeevraM ? baseDisplay : renderKomalWithUnderscore(baseDisplay)}
        </span>
      );
    }

    // Normal
    if (isTeevraM && isBhatkhandeStyle) {
      return (
        <span style={{ position: 'relative', display: 'inline-block' }}>
          <span
            style={{
              position: 'absolute',
              top: '-7px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '2px',
              height: '8px',
              backgroundColor: '#2d2d2d',
              borderRadius: '1px',
              zIndex: 10,
            }}
          />
          {baseDisplay}
        </span>
      );
    }

    return <span>{isTeevraM ? baseDisplay : renderKomalWithUnderscore(baseDisplay)}</span>;
  };

  const insertAtCursor = useCallback((text: string) => {
    const el = notationTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + text + el.value.slice(end);
    const nextCursor = start + text.length;
    setNotationTextAndPreview(next);
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      el.setSelectionRange(nextCursor, nextCursor);
      setCursorPosition(nextCursor);
    });
  }, [setNotationTextAndPreview]);

  const insertOrnamentSpanAtCursor = useCallback((tag: string) => {
    const el = notationTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;

    const open = `${tag} `;
    const close = ' /';
    const insertText = `${open}${close}`;

    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const nextCursor = start + open.length;
    setNotationTextAndPreview(next);
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(nextCursor, nextCursor);
      } catch { }
      setCursorPosition(nextCursor);
    });
  }, [setNotationTextAndPreview]);

  const insertParenthesesAtCursor = useCallback(() => {
    const el = notationTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;

    const open = '( ';
    const close = ' )';
    const insertText = `${open}${close}`;

    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const nextCursor = start + open.length;
    setNotationTextAndPreview(next);
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(nextCursor, nextCursor);
      } catch { }
      setCursorPosition(nextCursor);
    });
  }, [setNotationTextAndPreview]);

  const insertCurlyBracketsAtCursor = useCallback(() => {
    const el = notationTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;

    const open = '{ ';
    const close = ' }';
    const insertText = `${open}${close}`;

    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const nextCursor = start + open.length;
    setNotationTextAndPreview(next);
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(nextCursor, nextCursor);
      } catch { }
      setCursorPosition(nextCursor);
    });
  }, [setNotationTextAndPreview]);

  const insertChhandSpanAtCursor = useCallback((span: number) => {
    const el = notationTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;

    const open = `/${span} `;
    const close = ' /';
    const insertText = `${open}${close}`;

    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const nextCursor = start + open.length;
    setNotationTextAndPreview(next);
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(nextCursor, nextCursor);
      } catch { }
      setCursorPosition(nextCursor);
    });
  }, [setNotationTextAndPreview]);

  const repositionMultipleBeatsMenu = useCallback(() => {
    const btn = multipleBeatsTriggerRef.current;
    if (!btn) return;

    const padding = 12;
    const gap = 8;
    const menuWidth = 220;

    const rect = btn.getBoundingClientRect();
    const left = Math.min(Math.max(padding, rect.left), Math.max(padding, window.innerWidth - menuWidth - padding));

    const spaceBelow = window.innerHeight - rect.bottom - gap - padding;
    const spaceAbove = rect.top - gap - padding;

    const shouldOpenUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, shouldOpenUp ? spaceAbove : spaceBelow);

    let top = rect.bottom + gap;
    if (shouldOpenUp) {
      const menu = multipleBeatsMenuRef.current;
      const measuredHeight = menu ? menu.getBoundingClientRect().height : maxHeight;
      const usedHeight = Math.min(measuredHeight, maxHeight);
      top = Math.max(padding, rect.top - gap - usedHeight);
    }

    setMultipleBeatsMenuPos({ top, left, maxHeight });
  }, []);

  const openMultipleBeatsMenu = useCallback(() => {
    setIsMultipleBeatsMenuOpen(true);
    repositionMultipleBeatsMenu();
  }, [repositionMultipleBeatsMenu]);

  useLayoutEffect(() => {
    if (!isMultipleBeatsMenuOpen) return;
    repositionMultipleBeatsMenu();
    const raf = window.requestAnimationFrame(() => repositionMultipleBeatsMenu());
    return () => window.cancelAnimationFrame(raf);
  }, [isMultipleBeatsMenuOpen, repositionMultipleBeatsMenu]);

  useEffect(() => {
    if (!isMultipleBeatsMenuOpen) return;

    const onScroll = () => repositionMultipleBeatsMenu();
    const onResize = () => repositionMultipleBeatsMenu();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [isMultipleBeatsMenuOpen, repositionMultipleBeatsMenu]);

  const toggleMultipleBeatsMenu = useCallback(() => {
    setIsMultipleBeatsMenuOpen((prev) => {
      if (!prev) {
        openMultipleBeatsMenu();
        return true;
      }
      return false;
    });
  }, [openMultipleBeatsMenu]);

  useEffect(() => {
    if (!isMultipleBeatsMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (multipleBeatsMenuRef.current?.contains(target)) return;
      if (multipleBeatsTriggerRef.current?.contains(target)) return;
      setIsMultipleBeatsMenuOpen(false);
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [isMultipleBeatsMenuOpen]);

  const insertIntoInput = useCallback((
    el: HTMLInputElement | HTMLTextAreaElement | null,
    insertText: string,
    setText: (next: string) => void,
    setCursor: (pos: number) => void,
    fallbackCursorPos?: number,
  ) => {
    if (!el) return;
    const isActive = typeof document !== 'undefined' && document.activeElement === el;
    const basePos = (isActive ? el.selectionStart : (typeof fallbackCursorPos === 'number' ? fallbackCursorPos : el.selectionStart)) ?? el.value.length;
    const start = basePos;
    const end = (isActive ? (el.selectionEnd ?? basePos) : basePos);
    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const nextCursor = start + insertText.length;
    setText(next);
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(nextCursor, nextCursor);
      } catch { }
      setCursor(nextCursor);
    });
  }, []);

  const deleteInInput = useCallback((
    el: HTMLInputElement | HTMLTextAreaElement | null,
    setText: (next: string) => void,
    setCursor: (pos: number) => void,
    onAfterDelete?: (next: string) => void,
  ) => {
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    if (start !== end) {
      const next = el.value.slice(0, start) + el.value.slice(end);
      setText(next);
      onAfterDelete?.(next);
      requestAnimationFrame(() => {
        el.focus({ preventScroll: true });
        try {
          el.setSelectionRange(start, start);
        } catch { }
        setCursor(start);
      });
      return;
    }
    if (start <= 0) return;
    const next = el.value.slice(0, start - 1) + el.value.slice(start);
    setText(next);
    onAfterDelete?.(next);
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(start - 1, start - 1);
      } catch { }
      setCursor(start - 1);
    });
  }, []);

  const moveCursorInInput = useCallback((
    el: HTMLInputElement | HTMLTextAreaElement | null,
    delta: number,
    setCursor: (pos: number) => void,
  ) => {
    if (!el) return;
    const pos = el.selectionStart ?? el.value.length;
    const nextPos = Math.max(0, Math.min(pos + delta, el.value.length));
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      try {
        el.setSelectionRange(nextPos, nextPos);
      } catch { }
      setCursor(nextPos);
    });
  }, []);

  const handleBolInputChange = (val: string) => {
    setBolTextAndCells(val);
    setBolCursorPosition(bolInputRef.current?.selectionStart ?? val.length);
  };

  const handlePakhawajBolInputChange = (val: string) => {
    setPakhawajBolTextAndCells(val);
    setPakhawajBolCursorPosition(pakhawajBolInputRef.current?.selectionStart ?? val.length);
  };

  const handleMridangamBolInputChange = (val: string) => {
    setMridangamBolTextAndCells(val);
    setMridangamBolCursorPosition(mridangamBolInputRef.current?.selectionStart ?? val.length);
  };

  const handleBolInputKey = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    el: HTMLTextAreaElement | null,
    setText: (next: string) => void,
    setCursor: (pos: number) => void,
    currentCursor: number
  ) => {
    if (e.key === 'Backspace' && (el?.selectionStart === el?.selectionEnd) && el?.selectionStart && el.selectionStart > 0) {
      e.preventDefault();
      deleteInInput(el, setText, setCursor);
    } else if (e.key === 'ArrowLeft') {
      setTimeout(() => setCursor(el?.selectionStart ?? 0), 0);
    } else if (e.key === 'ArrowRight') {
      setTimeout(() => setCursor(el?.selectionStart ?? 0), 0);
    }
  };

  const handleBolInputPaste = (
    e: React.ClipboardEvent<HTMLTextAreaElement>,
    el: HTMLTextAreaElement | null,
    setText: (next: string) => void,
    setCursor: (pos: number) => void,
    currentCursor: number
  ) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    insertIntoInput(el, pasted, setText, setCursor, currentCursor);
  };

  const OrnamentSymbol = ({ kind }: { kind: 'meend' | 'murki' | 'kan' | 'ghasit' | 'aandolan' | 'khatka' | 'bracket' }) => {
    if (kind === 'kan') {
      return (
        <span className="ornament-symbol ornament-symbol--kan" aria-hidden="true">
          <sup>S</sup>R
        </span>
      );
    }

    if (kind === 'bracket') {
      return (
        <span className="ornament-symbol ornament-symbol--bracket" aria-hidden="true" style={{ fontSize: '15px', fontWeight: '600', color: 'currentColor', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {'{ }'}
        </span>
      );
    }

    let d = '';
    // Meend
    if (kind === 'meend') {
      d = 'M2 10 Q12 1 22 10';
    }
    // Murki
    else if (kind === 'murki') {
      d = 'M2 6 Q4.5 2 7 6 T12 6 T17 6 T22 6';
    }
    // Ghasit
    else if (kind === 'ghasit') {
      d = 'M2 10 V3 H22 V10';
    }
    // Aandolan
    else if (kind === 'aandolan') {
      d = 'M16 3 Q10 3 10 7 Q10 11 16 11 Q20 11 20 15 Q20 19 14 19';
    }
    // Khatka
    else if (kind === 'khatka') {
      d = 'M2 2 Q12 11 22 2';
    }
    return (
      <span className="ornament-symbol" aria-hidden="true">
        <svg
          className={`ornament-symbol__svg ornament-symbol__svg--${kind}`}
          width="22"
          height="12"
          viewBox="0 0 24 12"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d={d} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
    );
  };

  // New screen requirement: hide "Chk", show Rest as "-"
  const cursorPills = useMemo(
    () => [
      { label: '←', insert: null as string | null },
      { label: ',', insert: ',' },
      { label: '-', insert: '-' },
      { label: '/', insert: '/' },
      { label: '(', insert: '(' },
      { label: ')', insert: ')' },
      { label: 'Spc', insert: ' ' },
      { label: 'Del', insert: null as string | null },
      { label: '*', insert: '*' },
      { label: '|', insert: '|' },
      { label: '→', insert: null as string | null },
    ],
    [],
  );

  const isInsideMeend = useMemo(() => {
    const text = activeNotationTab === 'swar' ? notationText : activeNotationTab === 'stroke' ? strokeText : activeNotationTab === 'lyrics' ? lyricsText : activeNotationTab === 'pakhawajBol' ? pakhawajBolText : activeNotationTab === 'mridangamBol' ? mridangamBolText : activeNotationTab === 'finger' ? fingerText : bolText;
    const pos = activeNotationTab === 'swar' ? cursorPosition : activeNotationTab === 'stroke' ? strokeCursorPosition : activeNotationTab === 'lyrics' ? lyricsCursorPosition : activeNotationTab === 'pakhawajBol' ? pakhawajBolCursorPosition : activeNotationTab === 'mridangamBol' ? mridangamBolCursorPosition : activeNotationTab === 'finger' ? fingerCursorPosition : bolCursorPosition;

    const beforeCursor = text.slice(0, pos);
    const lastOpen = beforeCursor.lastIndexOf('/md');
    if (lastOpen === -1) return false;
    const afterOpen = beforeCursor.slice(lastOpen);
    const closingSlashIdx = afterOpen.indexOf('/', 3);
    return closingSlashIdx === -1;
  }, [activeNotationTab, notationText, cursorPosition, strokeText, strokeCursorPosition, lyricsText, lyricsCursorPosition, bolText, bolCursorPosition, pakhawajBolText, pakhawajBolCursorPosition, mridangamBolText, mridangamBolCursorPosition]);


  const strokePills = useMemo(() => {
    if (isSantoor) {
      return [
        { label: 'L', insert: 'L ' },
        { label: 'R', insert: 'R ' },
      ];
    }
    if (isSitar || isSarod || isRudraVeena) {
      return [
        { label: 'Da', insert: 'Da ' },
        { label: 'Ra', insert: 'Ra ' },
        { label: 'Diri', insert: 'Diri ' },
      ];
    }
    if (isFlute) {
      return [
        { label: 'Tu', insert: 'Tu ' },
      ];
    }
    return [
      { label: 'Da', insert: 'Da ' },
      { label: 'DaRa', insert: 'Da Ra ' },
      { label: 'Daa', insert: 'Daa ' },
      { label: 'Dir', insert: 'Dir ' },
      { label: 'Khali', insert: 'Khali ' },
      { label: 'Ra', insert: 'Ra ' },
      { label: 'Raa', insert: 'Raa ' },
    ];
  }, [isSantoor, isSitar, isSarod, isRudraVeena, isFlute]);
 
  const layakariPills = useMemo(() => {
    const pills = Array.from({ length: 16 }, (_, i) => ({
      label: (i + 1).toString(),
      insert: (i + 1).toString() + ' ',
    }));
    pills.push({ label: 'dot', insert: '. ' });
    return pills;
  }, []);

  const tablaBolGroups = useMemo(() => TABLA_BOL_GROUPS, []);
  const pakhavajBolGroups = useMemo(() => PAKHAVAJ_BOL_GROUPS, []);
  const mridangamBolGroups = useMemo(() => MRIDANGAM_BOL_GROUPS, []);

  const [openBolMenuId, setOpenBolMenuId] = useState<string | null>(null);
  const [bolMenuPos, setBolMenuPos] = useState<{ top: number; left: number } | null>(null);
  const bolGroupTimerRef = useRef<any>(null);
  const bolGroupRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});
  const [bolManageModalInstrument, setBolManageModalInstrument] = useState<'tabla' | 'pakhawaj' | 'mridangam' | null>(null);
  const [customBolByInstrument, setCustomBolByInstrument] = useState<Record<'tabla' | 'pakhawaj' | 'mridangam', CustomBolButton[]>>({
    tabla: [], pakhawaj: [], mridangam: [],
  });

  useEffect(() => {
    if (!currentUser?.uid) return;
    const load = (instrument: 'tabla' | 'pakhawaj' | 'mridangam') =>
      getCustomBolButtons(currentUser!.uid, instrument).then((list) => {
        setCustomBolByInstrument((prev) => ({ ...prev, [instrument]: list }));
      });
    load('tabla');
    load('pakhawaj');
    load('mridangam');
  }, [currentUser?.uid]);

  useEffect(() => {
    if (bolManageModalInstrument && currentUser?.uid) {
      getCustomBolButtons(currentUser.uid, bolManageModalInstrument).then((list) => {
        setCustomBolByInstrument((prev) => ({ ...prev, [bolManageModalInstrument]: list }));
      });
    }
  }, [bolManageModalInstrument, currentUser?.uid]);

  const combinedPercussionBols = useMemo(() => {
    return [
      ...TABLA_BOL_GROUPS,
      ...PAKHAVAJ_BOL_GROUPS,
      ...MRIDANGAM_BOL_GROUPS,
      ...(customBolByInstrument.tabla || []),
      ...(customBolByInstrument.pakhawaj || []),
      ...(customBolByInstrument.mridangam || []),
    ];
  }, [customBolByInstrument]);

  const handleBolStart = (groupId: string, options: string[]) => {
    if (options.length <= 1) return;
    bolGroupTimerRef.current = setTimeout(() => {
      const el = bolGroupRefs.current[groupId];
      if (el) {
        const rect = el.getBoundingClientRect();
        const vw = window.innerWidth;
        let posLeft = rect.left;
        const menuWidthEst = options.length * 64; 
        if (posLeft + 200 > vw) {
          posLeft = Math.max(10, vw - 210);
        }

        setBolMenuPos({
          top: rect.top - 54,
          left: posLeft,
        });
        setOpenBolMenuId(groupId);
      }
    }, 450);
  };

  const handleBolEnd = () => {
    if (bolGroupTimerRef.current) {
      clearTimeout(bolGroupTimerRef.current);
      bolGroupTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (openBolMenuId) {
        const menuEl = document.getElementById('bol-popup-menu');
        if (menuEl && !menuEl.contains(e.target as Node)) {
          setOpenBolMenuId(null);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openBolMenuId]);

  return (
    <div className="app-container">
      {typeof document !== 'undefined' && showSavedMessage && createPortal(
        <div className="auto-save-message">
          Saved
        </div>,
        document.body
      )}
      {typeof document !== 'undefined' && bolManageModalInstrument && createPortal(
        <BolManageModal
          isOpen
          onClose={() => setBolManageModalInstrument(null)}
          instrument={bolManageModalInstrument}
          groups={
            bolManageModalInstrument === 'tabla'
              ? tablaBolGroups.filter(it => !('isDivider' in it))
              : bolManageModalInstrument === 'pakhawaj'
              ? pakhavajBolGroups.filter(it => !('isDivider' in it))
              : mridangamBolGroups.filter(it => !('isDivider' in it))
          }
          customButtons={customBolByInstrument[bolManageModalInstrument]}
          onSaveCustom={currentUser?.uid ? async (custom) => {
            await setCustomBolButtons(currentUser.uid, bolManageModalInstrument!, custom);
            setCustomBolByInstrument((prev) => ({ ...prev, [bolManageModalInstrument!]: custom }));
            setSaving(s => !s);
          } : undefined}
          onSave={() => setSaving(s => !s)}
        />,
        document.body
      )}
      <NotationSymbolModal
        isOpen={isSymbolModalOpen}
        onClose={() => setIsSymbolModalOpen(false)}
        isSitar={isSitar || isRudraVeena}
      />
      <main className="main-content">
        <div className="add-notation-container">
          <header className="library-header">
            <div className="header-left">
              <button
                onClick={() => navigate(returnTo, {
                  replace: true,
                  state: {
                    ...(location.state as object),
                    fromAddNotation: true,
                    activeTab: 'bandish',
                    openGatBandishEntryId: gatBandishEntryId,
                  },
                })}
                className="back-button"
                type="button"
                aria-label="Go back"
              >
                <GoChevronLeft />
              </button>
              <h1 className="library-title">{isEditMode ? (isSong ? t('addNotation.editSongNotation') : t('addNotation.editNotationRow')) : (isSong ? t('addNotation.addSongNotation') : t('addNotation.title'))}</h1>
            </div>
            <div className="header-right" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <button
                onClick={() => setIsSymbolModalOpen(true)}
                className="symbol-modal-link"
                type="button"
              >
                {t('addNotation.symbols')}
              </button>
              {/* <button
                onClick={handleSaveNotation}
                disabled={saving || !hasAnyMeaningfulInput}
                className="btn btn-primary"
                type="button"
                style={{ minWidth: '140px' }}
              >
                {saving ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                    <span className="saving-spinner-small" />
                    {t('profile.saving')}
                  </div>
                ) : (isEditMode ? t('addNotation.updateNotationRow') : t('addNotation.saveNotation'))}
              </button> */}
            </div>
          </header>

          <div className="add-notation-content-wrapper">
            <div className="add-notation-form">
              <div className="notation-form-layout">
                <div className="notation-form-left">
                  <div className="form-group add-notation-form-row">
                    <div className="add-notation-inline-field">
                      <label htmlFor="line-type">{t('addNotation.line')}</label>
                      <Combobox
                        id="line-type"
                        value={selectedLineType}
                        options={lineTypeOptions}
                        onChange={handleLineTypeChange}
                        onSaveCustom={handleSaveCustomLineType}
                        placeholder={t('addNotation.typeOrSelectLine')}
                      />
                    </div>

                    <div className="add-notation-inline-field">
                      <label htmlFor="start-beat">{t('addNotation.startBeat')}</label>
                      <input
                        id="start-beat"
                        type="text"
                        inputMode="numeric"
                        value={startBeatInput}
                        onChange={handleStartBeatChange}
                        onBlur={handleStartBeatBlur}
                        className="form-control"
                      />
                    </div>
                  </div>
                </div>

                <div className="notation-form-right">
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%', marginBottom: '16px' }}>
                  <div className="add-notation-input-tabs pill-tabs-nav" ref={notationNavRef} style={{ marginBottom: 0 }}>
                    {visibleTabs.map((id) => {
                      let label = '';
                      if (id === 'swar') label = t('addNotation.swar');
                      else if (id === 'bol') label = 'Tabla';
                      else if (id === 'pakhawajBol') label = 'Pakhawaj';
                      else if (id === 'mridangamBol') label = 'Mridangam';
                      else if (id === 'lyrics') label = t('addNotation.lyrics');
                      else if (id === 'stroke') label = t('addNotation.stroke');
                      else if (id === 'finger') label = t('addNotation.finger');
                      else if (id === 'layakari') label = 'Layakari';

                      return (
                        <button
                          key={id}
                          type="button"
                          className={`category-tab ${activeNotationTab === id ? 'active' : ''}`}
                          onClick={() => setActiveNotationTab(id)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {showRightArrow && (
                    <button
                      type="button"
                      className="nav-scroll-arrow"
                      onClick={() => notationNavRef.current?.scrollBy({ left: 150, behavior: 'smooth' })}
                      aria-label="Scroll right"
                      style={{ height: '100%', borderRadius: '0 16px 16px 0' }}
                    >
                      <MdChevronRight />
                    </button>
                  )}
                </div>

                  {activeNotationTab === 'layakari' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem' }}>
                        <label htmlFor="layakari-input" style={{ marginBottom: 0 }}>Layakari (Comma Separated)</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>

                      <div className="textarea-with-clear" style={{ marginBottom: '0.8rem', position: 'relative' }}>
                        {layakariText.length > 0 && layakariCursorPosition >= 0 && (
                          <div
                            ref={layakariOverlayRef}
                            className="notation-cursor-indicator-overlay"
                            style={{
                              pointerEvents: 'none',
                              zIndex: 5,
                              fontFamily: 'inherit',
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              lineHeight: '1.5',
                              padding: '0.625rem 0.75rem',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: '#2d2d2d',
                              userSelect: 'none',
                              overflow: 'hidden',
                            }}
                          >
                            {(() => {
                              const chars = layakariText.split('');
                              let cpIdx = 1;
                              return chars.map((char, idx) => {
                                const isCursor = idx === layakariCursorPosition;
                                const node = (
                                  <span
                                    key={idx}
                                    className={isCursor ? 'notation-cursor-block' : undefined}
                                    style={{
                                      borderRadius: isCursor ? '3px' : '0',
                                      padding: isCursor ? '1px 2px' : '0',
                                      display: 'inline',
                                      backgroundColor: isCursor ? undefined : 'transparent',
                                      ...(char === '.' ? { fontSize: '1.2em', display: 'inline-block', transform: 'translateY(4px)', margin: '0 -2px' } : {})
                                    }}
                                  >
                                    {char === '.' ? '\u2022' : char}
                                  </span>
                                );
                                if (char === ',') cpIdx++;
                                return node;
                              });
                            })()}
                            {layakariCursorPosition === layakariText.length && (
                              <span
                                className="notation-cursor-block"
                                style={{
                                  borderRadius: '3px',
                                  padding: '1px 2px',
                                  display: 'inline-block',
                                  minWidth: '8px',
                                  color: 'inherit',
                                }}
                              >
                                {'\u00A0'}
                              </span>
                            )}
                          </div>
                        )}
                        <textarea
                          id="layakari-input"
                          value={layakariText}
                          onChange={(e) => {
                            setLayakariTextAndCells(e.target.value);
                            setLayakariCursorPosition(e.target.selectionStart ?? e.target.value.length);
                          }}
                          onSelect={(e) => {
                            const el = e.currentTarget;
                            setLayakariCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onKeyUp={(e) => {
                            const el = e.currentTarget;
                            setLayakariCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onClick={(e) => {
                            const el = e.currentTarget;
                            setLayakariCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onFocus={(e) => {
                            const el = e.currentTarget;
                            setLayakariCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onScroll={(e) => {
                            if (layakariOverlayRef.current) {
                              layakariOverlayRef.current.scrollLeft = e.currentTarget.scrollLeft;
                            }
                          }}
                          placeholder="1, 2, 3, 4, ."
                          className={`form-control layakari-textarea ${layakariText.length > 0 && layakariCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                          ref={layakariInputRef}
                          rows={1}
                          style={{
                            resize: 'none',
                            overflow: 'hidden !important',
                            minHeight: '40px',
                            lineHeight: '1.5',
                          }}
                        />
                      </div>

                      <div className="notation-pill-list" style={{ paddingBottom: '8px', marginBottom: '8px', borderBottom: '1px solid #d0d4d8' }}>
                         {layakariPills.map((pill) => (
                           <button
                             key={pill.label}
                             type="button"
                             className="notation-pill"
                             onClick={() => {
                               const el = layakariInputRef.current;
                               if (el) insertIntoInput(el, pill.insert, setLayakariTextAndCells, setLayakariCursorPosition, layakariCursorPosition);
                             }}
                           >
                             {pill.label}
                           </button>
                         ))}
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls" style={{ paddingBottom: '8px', marginBottom: '0px' }}>
                        {cursorPills.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                            onClick={() => {
                              const el = layakariInputRef.current;
                              if (!el) return;
                              if (pill.label === '←') return moveCursorInInput(el, -1, setLayakariCursorPosition);
                              if (pill.label === '→') return moveCursorInInput(el, 1, setLayakariCursorPosition);
                              if (pill.label === 'Del') {
                                return deleteInInput(el, (next) => setLayakariTextAndCells(next), setLayakariCursorPosition);
                              }
                              if (pill.insert) insertIntoInput(el, pill.insert, setLayakariTextAndCells, setLayakariCursorPosition, layakariCursorPosition);
                            }}
                          >
                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeNotationTab === 'swar' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem' }}>
                        <label htmlFor="notation-input" style={{ marginBottom: 0, }}>{t('addNotation.notationCommaSeparated')}</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>

                      <div className="textarea-with-clear" style={{ marginBottom: '0.8rem', position: 'relative' }}>
                        {notationText.length > 0 && cursorPosition >= 0 && (
                          <div
                            ref={overlayRef}
                            className="notation-cursor-indicator-overlay"
                            style={{
                              pointerEvents: 'none',
                              zIndex: 5,
                              fontFamily: 'inherit',
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              lineHeight: '1.5',
                              padding: '0.625rem 0.75rem',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: '#2d2d2d',
                              userSelect: 'none',
                              overflow: 'hidden',
                            }}
                          >
                            {(() => {
                              const chars = notationText.split('');
                              let cpIdx = 1;
                              return chars.map((char, idx) => {
                                const isCur = cpIdx === activePhraseIndex;
                                const isCursor = idx === cursorPosition;
                                const node = (
                                  <span
                                    key={idx}
                                    className={isCursor ? 'notation-cursor-block' : undefined}
                                    style={{
                                      borderRadius: isCursor ? '3px' : '0',
                                      padding: isCursor ? '1px 2px' : '0',
                                      display: 'inline',
                                      fontWeight: char === '*' ? 900 : 'inherit',
                                      backgroundColor: isCursor ? undefined : 'transparent',
                                    }}
                                  >
                                    {char}
                                  </span>
                                );
                                if (char === ',') cpIdx++;
                                return node;
                              });
                            })()}
                            {cursorPosition === notationText.length && (
                              <span
                                className="notation-cursor-block"
                                style={{
                                  borderRadius: '3px',
                                  padding: '1px 2px',
                                  display: 'inline-block',
                                  minWidth: '8px',
                                  color: 'inherit',
                                }}
                              >
                                {'\u00A0'}
                              </span>
                            )}
                          </div>
                        )}
                        <textarea
                          id="notation-input"
                          value={notationText}
                          onChange={(e) => {
                            setNotationTextAndPreview(e.target.value);
                            setCursorPosition(e.target.selectionStart ?? e.target.value.length);
                          }}
                          onSelect={(e) => {
                            const el = e.currentTarget;
                            setCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onKeyUp={(e) => {
                            const el = e.currentTarget;
                            setCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onClick={(e) => {
                            const el = e.currentTarget;
                            setCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onFocus={(e) => {
                            const el = e.currentTarget;
                            setCursorPosition(el.selectionStart ?? el.value.length);
                          }}
                          onScroll={(e) => {
                            if (overlayRef.current) {
                              overlayRef.current.scrollLeft = e.currentTarget.scrollLeft;
                            }
                          }}
                          placeholder=", , , , , , S S, S S, R, : P, :P"
                          className={`form-control notation-textarea ${notationText.length > 0 && cursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                          ref={notationTextareaRef}
                          rows={1}
                          style={{
                            resize: 'none',
                            overflow: 'hidden !important',
                            minHeight: '40px',
                            lineHeight: '1.5',
                          }}
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', paddingBottom: '8px', marginBottom: '0', borderBottom: '1px solid #d0d4d8' }}>
                        <div style={{ width: '52px', display: 'flex', justifyContent: 'flex-start' }}>
                            {swarOctaveMode !== 'doubleLower' && (
                              <button
                                type="button"
                                className="notation-pill arrow-icon-btn octave-arrow-btn"
                                tabIndex={-1}
                                aria-label="Lower octave"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setSwarOctaveMode((prev) => {
                                    if (prev === 'higher') return 'normal';
                                    if (prev === 'normal') return 'lower';
                                    if (prev === 'lower') return 'doubleLower';
                                    return 'doubleLower';
                                  });
                                }}
                              >
                                {'<'}
                              </button>
                            )}
                        </div>

                        <div className="swar-note-grid" aria-label="Swar note pills" style={{ marginBottom: 0 }}>
                          <button
                            type="button"
                            className="notation-pill swar-note-pill swar-note-pill--tall"
                            onClick={() => insertAtCursor(`${swarTokensForLayout.firstS} `)}
                          >
                            {renderSwarButtonContent(swarTokensForLayout.firstS)}
                          </button>

                          <div className="swar-pair-col">
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.r} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.r)}
                            </button>
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.R} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.R)}
                            </button>
                          </div>

                          <div className="swar-pair-col">
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.g} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.g)}
                            </button>
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.G} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.G)}
                            </button>
                          </div>

                          <div className="swar-pair-col">
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.M} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.M)}
                            </button>
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.Mp} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.Mp)}
                            </button>
                          </div>

                          <button type="button" className="notation-pill swar-note-pill swar-note-pill--tall" onClick={() => insertAtCursor(`${swarTokensForLayout.P} `)}>
                            {renderSwarButtonContent(swarTokensForLayout.P)}
                          </button>

                          <div className="swar-pair-col">
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.d} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.d)}
                            </button>
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.D} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.D)}
                            </button>
                          </div>

                          <div className="swar-pair-col">
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.n} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.n)}
                            </button>
                            <button type="button" className="notation-pill swar-note-pill" onClick={() => insertAtCursor(`${swarTokensForLayout.N} `)}>
                              {renderSwarButtonContent(swarTokensForLayout.N)}
                            </button>
                          </div>

                          <button type="button" className="notation-pill swar-note-pill swar-note-pill--tall" onClick={() => insertAtCursor(`${swarTokensForLayout.lastS} `)}>
                            {renderSwarButtonContent(swarTokensForLayout.lastS)}
                          </button>
                        </div>

                        <div style={{ width: '52px', display: 'flex', justifyContent: 'flex-end' }}>
                          {swarOctaveMode !== 'higher' && (
                            <button
                              type="button"
                              className="notation-pill arrow-icon-btn octave-arrow-btn"
                              aria-label="Higher octave"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSwarOctaveMode((prev) => {
                                  if (prev === 'doubleLower') return 'lower';
                                  if (prev === 'lower') return 'normal';
                                  if (prev === 'normal') return 'higher';
                                  return 'higher';
                                });
                              }}
                            >
                              {'>'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls" style={{ paddingBottom: '8px', marginBottom: '0px', borderBottom: '1px solid #d0d4d8' }}>
                        {cursorPills.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''
                              }`}
                            onClick={() => {
                              const el = notationTextareaRef.current;
                              if (!el) return;
                              if (pill.label === '←') return moveCursorInInput(el, -1, setCursorPosition);
                              if (pill.label === '→') return moveCursorInInput(el, 1, setCursorPosition);
                              if (pill.label === 'Del') {
                                return deleteInInput(
                                  el,
                                  (next) => setNotationTextAndPreview(next),
                                  setCursorPosition,
                                );
                              }

                              if (pill.insert) insertAtCursor(pill.insert);
                            }}
                          >
                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                          </button>
                        ))}
                      </div>

                      <div className="ornament-shortcuts-row" aria-label="Ornament shortcuts">
                        <div className="ornament-btn-wrapper">
                          <div className="ornaments-dropdown-wrapper">
                            <button
                              ref={multipleBeatsTriggerRef}
                              type="button"
                              className="notation-pill ornament-shortcut-trigger"
                              title={t('addNotation.beats')}
                              aria-label={t('addNotation.beats')}
                              aria-expanded={isMultipleBeatsMenuOpen}
                              onClick={toggleMultipleBeatsMenu}
                            >
                              <span>{t('addNotation.beats')}</span>
                              <span className="dropdown-arrow">▼</span>
                            </button>

                            {isMultipleBeatsMenuOpen && multipleBeatsMenuPos && typeof document !== 'undefined' && createPortal(
                              <div
                                ref={multipleBeatsMenuRef}
                                className="ornaments-dropdown-menu"
                                style={{
                                  top: multipleBeatsMenuPos.top,
                                  left: multipleBeatsMenuPos.left,
                                  minWidth: 220,
                                  maxHeight: multipleBeatsMenuPos.maxHeight,
                                }}
                                role="menu"
                                aria-label="Multiple beats menu"
                              >
                                {[2, 3, 4, 5, 6, 7, 8, 12, 16].map((n) => (
                                  <div
                                    key={n}
                                    className="ornaments-dropdown-item"
                                    role="menuitem"
                                    tabIndex={0}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                      insertChhandSpanAtCursor(n);
                                      setIsMultipleBeatsMenuOpen(false);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        insertChhandSpanAtCursor(n);
                                        setIsMultipleBeatsMenuOpen(false);
                                      }
                                    }}
                                  >
                                    <span className="ornaments-item-label">{`/${n}`}</span>
                                    <span className="ornaments-item-example">{`/${n} /`}</span>
                                  </div>
                                ))}
                              </div>,
                              document.body
                            )}
                          </div>
                          <span className="ornament-btn-label">{t('addNotation.chhand')}</span>
                        </div>
                        <div className="ornament-btn-wrapper">
                          <button
                            type="button"
                            className="notation-pill ornament-shortcut-symbol-btn"
                            title={t('addNotation.meend')}
                            aria-label={`${t('addNotation.meend')} (/md)`}
                            onClick={() => insertOrnamentSpanAtCursor('/md')}
                          >
                            <OrnamentSymbol kind="meend" />
                          </button>
                          <span className="ornament-btn-label">{t('addNotation.meend')}</span>
                        </div>
                        <div className="ornament-btn-wrapper">
                          <button
                            type="button"
                            className="notation-pill ornament-shortcut-symbol-btn"
                            title={t('addNotation.phrases')}
                            aria-label={`${t('addNotation.phrases')} ( )`}
                            onClick={() => insertParenthesesAtCursor()}
                          >
                            <OrnamentSymbol kind="khatka" />
                          </button>
                          <span className="ornament-btn-label">{t('addNotation.phrases')}</span>
                        </div>
                        <div className="ornament-btn-wrapper">
                          <button
                            type="button"
                            className="notation-pill ornament-shortcut-symbol-btn"
                            title={t('addNotation.kan')}
                            aria-label={`${t('addNotation.kan')} (/kn)`}
                            onClick={() => insertOrnamentSpanAtCursor('/kn')}
                          >
                            <OrnamentSymbol kind="kan" />
                          </button>
                          <span className="ornament-btn-label">{t('addNotation.kan')}</span>
                        </div>
                        {(isSitar || isRudraVeena) && (
                          <>
                            <div className="ornament-btn-wrapper">
                              <button
                                type="button"
                                className="notation-pill ornament-shortcut-symbol-btn"
                                title={t('addNotation.ghasit')}
                                aria-label={`${t('addNotation.ghasit')} (/gh)`}
                                onClick={() => insertOrnamentSpanAtCursor('/gh')}
                              >
                                <OrnamentSymbol kind="ghasit" />
                              </button>
                              <span className="ornament-btn-label">{t('addNotation.ghasit')}</span>
                            </div>
                            <div className="ornament-btn-wrapper">
                              <button
                                type="button"
                                className="notation-pill ornament-shortcut-symbol-btn"
                                title={t('addNotation.murki')}
                                aria-label={`${t('addNotation.murki')} (/mu)`}
                                onClick={() => insertOrnamentSpanAtCursor('/mu')}
                              >
                                <OrnamentSymbol kind="murki" />
                              </button>
                              <span className="ornament-btn-label">{t('addNotation.murki')}</span>
                            </div>
                            <div className="ornament-btn-wrapper">
                              <button
                                type="button"
                                className="notation-pill ornament-shortcut-symbol-btn"
                                title="Bracket"
                                aria-label="Bracket { }"
                                onClick={() => insertCurlyBracketsAtCursor()}
                              >
                                <OrnamentSymbol kind="bracket" />
                              </button>
                              <span className="ornament-btn-label">Bracket</span>
                            </div>
                          </>
                        )}
                        {/* <div className="ornament-btn-wrapper">
                          <button
                            type="button"
                            className="notation-pill ornament-shortcut-symbol-btn"
                            title="Aandolan"
                            aria-label="Aandolan (/aa)"
                            onClick={() => insertOrnamentSpanAtCursor('/aa')}
                          >
                            <OrnamentSymbol kind="aandolan" />
                          </button>
                          <span className="ornament-btn-label">Aandolan</span>
                        </div> */}
                      </div>
                    </div>
                  )}

                  {activeNotationTab === 'stroke' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem' }}>
                        <label htmlFor="stroke-input" style={{ marginBottom: 0 }}>{t('addNotation.strokeCommaSeparated')}</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>

                      <div className="textarea-with-clear" style={{ marginBottom: '0.8rem', position: 'relative' }}>
                        {strokeText.length > 0 && strokeCursorPosition >= 0 && (
                          <div
                            ref={strokeOverlayRef}
                            className="notation-cursor-indicator-overlay"
                            style={{
                              pointerEvents: 'none',
                              zIndex: 5,
                              fontFamily: 'inherit',
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              lineHeight: '1.5',
                              padding: '0.625rem 0.75rem',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: '#2d2d2d',
                              userSelect: 'none',
                              overflow: 'hidden',
                            }}
                          >
                            {(() => {
                              const chars = strokeText.split('');
                              let cpIdx = 1;
                              return chars.map((char, idx) => {
                                const isCur = cpIdx === activePhraseIndex;
                                const isCursor = idx === strokeCursorPosition;
                                const node = (
                                  <span
                                    key={idx}
                                    className={isCursor ? 'notation-cursor-block' : undefined}
                                    style={{
                                      borderRadius: isCursor ? '3px' : '0',
                                      padding: isCursor ? '1px 2px' : '0',
                                      display: 'inline',
                                      fontWeight: char === '*' ? 900 : 'inherit',
                                      backgroundColor: isCursor ? undefined : 'transparent',
                                    }}
                                  >
                                    {char}
                                  </span>
                                );
                                if (char === ',') cpIdx++;
                                return node;
                              });
                            })()}
                            {strokeCursorPosition === strokeText.length && (
                              <span
                                className="notation-cursor-block"
                                style={{
                                  borderRadius: '3px',
                                  padding: '1px 2px',
                                  display: 'inline-block',
                                  minWidth: '8px',
                                }}
                              >
                                {'\u00A0'}
                              </span>
                            )}
                          </div>
                        )}
                        <textarea
                          id="stroke-input"
                          value={strokeText}
                          onChange={(e) => {
                            setStrokeTextAndCells(e.target.value);
                            setStrokeCursorPosition(e.target.selectionStart ?? e.target.value.length);
                            if (strokeOverlayRef.current && strokeInputRef.current) {
                              strokeOverlayRef.current.scrollLeft = strokeInputRef.current.scrollLeft;
                            }
                          }}
                          onSelect={(e) => {
                            setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (strokeOverlayRef.current && strokeInputRef.current) {
                              strokeOverlayRef.current.scrollLeft = strokeInputRef.current.scrollLeft;
                            }
                          }}
                          onKeyUp={(e) => {
                            setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (strokeOverlayRef.current && strokeInputRef.current) {
                              strokeOverlayRef.current.scrollLeft = strokeInputRef.current.scrollLeft;
                            }
                          }}
                          onClick={(e) => {
                            setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (strokeOverlayRef.current && strokeInputRef.current) {
                              strokeOverlayRef.current.scrollLeft = strokeInputRef.current.scrollLeft;
                            }
                          }}
                          onFocus={(e) => {
                            setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (strokeOverlayRef.current && strokeInputRef.current) {
                              strokeOverlayRef.current.scrollLeft = strokeInputRef.current.scrollLeft;
                            }
                          }}
                          onScroll={() => {
                            if (strokeOverlayRef.current && strokeInputRef.current) {
                              strokeOverlayRef.current.scrollLeft = strokeInputRef.current.scrollLeft;
                            }
                          }}
                          placeholder={`e.g. ${strokePills.slice(0, 3).map(p => p.label).join(', ')}`}
                          className={`form-control notation-textarea ${strokeText.length > 0 && strokeCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                          ref={strokeInputRef}
                          rows={1}
                          style={{
                            resize: 'none',
                            overflow: 'hidden !important',
                            minHeight: '40px',
                            lineHeight: '1.5',
                          }}
                        />
                      </div>

                      <div className="notation-pill-list" aria-label="Stroke pills" style={{ paddingBottom: '10px', marginBottom: '10px' }}>
                        {strokePills.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className="notation-pill"
                            onClick={() => insertIntoInput(strokeInputRef.current, pill.insert, setStrokeTextAndCells, setStrokeCursorPosition, strokeCursorPosition)}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls">
                        {cursorPills
                          .filter(p => p.label !== '|')
                          .map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''
                              }`}
                            onClick={() => {
                              const el = strokeInputRef.current;
                              if (!el) return;
                              if (pill.label === '←') return moveCursorInInput(el, -1, setStrokeCursorPosition);
                              if (pill.label === '→') return moveCursorInInput(el, 1, setStrokeCursorPosition);
                              if (pill.label === 'Del') return deleteInInput(el, setStrokeTextAndCells, setStrokeCursorPosition);
                              if (pill.insert) return insertIntoInput(el, pill.insert, setStrokeTextAndCells, setStrokeCursorPosition, strokeCursorPosition);
                            }}
                          >
                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeNotationTab === 'lyrics' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem' }}>
                        <label htmlFor="lyrics-input" style={{ marginBottom: 0 }}>{t('addNotation.lyricsCommaSeparated')}</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>

                      <div className="textarea-with-clear" style={{ marginBottom: '0.8rem', position: 'relative' }}>
                        {lyricsText.length > 0 && lyricsCursorPosition >= 0 && (
                          <div
                            ref={lyricsOverlayRef}
                            className="notation-cursor-indicator-overlay"
                            style={{
                              pointerEvents: 'none',
                              zIndex: 5,
                              fontFamily: 'inherit',
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              lineHeight: '1.5',
                              padding: '0.625rem 0.75rem',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: '#2d2d2d',
                              userSelect: 'none',
                              overflow: 'hidden',
                            }}
                          >
                            {(() => {
                              const chars = lyricsText.split('');
                              let cpIdx = 1;
                              return chars.map((char, idx) => {
                                const isCur = cpIdx === activePhraseIndex;
                                const isCursor = idx === lyricsCursorPosition;
                                const node = (
                                  <span
                                    key={idx}
                                    className={isCursor ? 'notation-cursor-block' : undefined}
                                    style={{
                                      borderRadius: isCursor ? '3px' : '0',
                                      padding: isCursor ? '1px 2px' : '0',
                                      display: 'inline',
                                      fontWeight: char === '*' ? 900 : 'inherit',
                                      backgroundColor: isCursor ? undefined : 'transparent',
                                    }}
                                  >
                                    {char}
                                  </span>
                                );
                                if (char === ',') cpIdx++;
                                return node;
                              });
                            })()}
                            {lyricsCursorPosition === lyricsText.length && (
                              <span
                                className="notation-cursor-block"
                                style={{
                                  borderRadius: '3px',
                                  padding: '1px 2px',
                                  display: 'inline-block',
                                  minWidth: '8px',
                                }}
                              >
                                {'\u00A0'}
                              </span>
                            )}
                          </div>
                        )}
                        <textarea
                          id="lyrics-input"
                          value={lyricsText}
                          onChange={(e) => {
                            setLyricsTextAndCells(e.target.value);
                            setLyricsCursorPosition(e.target.selectionStart ?? e.target.value.length);
                            if (lyricsOverlayRef.current && lyricsInputRef.current) {
                              lyricsOverlayRef.current.scrollLeft = lyricsInputRef.current.scrollLeft;
                            }
                          }}
                          onSelect={(e) => {
                            setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (lyricsOverlayRef.current && lyricsInputRef.current) {
                              lyricsOverlayRef.current.scrollLeft = lyricsInputRef.current.scrollLeft;
                            }
                          }}
                          onKeyUp={(e) => {
                            setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (lyricsOverlayRef.current && lyricsInputRef.current) {
                              lyricsOverlayRef.current.scrollLeft = lyricsInputRef.current.scrollLeft;
                            }
                          }}
                          onClick={(e) => {
                            setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (lyricsOverlayRef.current && lyricsInputRef.current) {
                              lyricsOverlayRef.current.scrollLeft = lyricsInputRef.current.scrollLeft;
                            }
                          }}
                          onFocus={(e) => {
                            setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (lyricsOverlayRef.current && lyricsInputRef.current) {
                              lyricsOverlayRef.current.scrollLeft = lyricsInputRef.current.scrollLeft;
                            }
                          }}
                          onScroll={() => {
                            if (lyricsOverlayRef.current && lyricsInputRef.current) {
                              lyricsOverlayRef.current.scrollLeft = lyricsInputRef.current.scrollLeft;
                            }
                          }}
                          placeholder=",,,,, Aa, Bb, Cc"
                          className={`form-control notation-textarea ${lyricsText.length > 0 && lyricsCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                          ref={lyricsInputRef}
                          rows={1}
                          style={{
                            resize: 'none',
                            overflow: 'hidden !important',
                            minHeight: '40px',
                            lineHeight: '1.5',
                          }}
                        />
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls" style={{ paddingBottom: '10px', marginBottom: '10px' }}>
                        {cursorPills
                          .filter(p => p.label !== '|')
                          .map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''
                              }`}
                            onClick={() => {
                              const el = lyricsInputRef.current;
                              if (!el) return;
                              if (pill.label === '←') return moveCursorInInput(el, -1, setLyricsCursorPosition);
                              if (pill.label === '→') return moveCursorInInput(el, 1, setLyricsCursorPosition);
                              if (pill.label === 'Del') return deleteInInput(el, setLyricsTextAndCells, setLyricsCursorPosition);
                              if (pill.insert) return insertIntoInput(el, pill.insert, setLyricsTextAndCells, setLyricsCursorPosition, lyricsCursorPosition);
                            }}
                          >
                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                          </button>
                        ))}
                      </div>

                      <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: '13px' }}>
                        {t('addNotation.addLyricsAnotherLanguage')}
                      </button>
                    </div>
                  )}

                  {activeNotationTab === 'finger' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem' }}>
                        <label htmlFor="finger-input" style={{ marginBottom: 0 }}>{t('addNotation.fingerCommaSeparated')}</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>

                      <div className="textarea-with-clear" style={{ marginBottom: '0.8rem', position: 'relative' }}>
                        {fingerText.length > 0 && fingerCursorPosition >= 0 && (
                          <div
                            ref={fingerOverlayRef}
                            className="notation-cursor-indicator-overlay"
                            style={{
                              pointerEvents: 'none',
                              zIndex: 5,
                              fontFamily: 'inherit',
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              lineHeight: '1.5',
                              padding: '0.625rem 0.75rem',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: '#2d2d2d',
                              userSelect: 'none',
                              overflow: 'hidden',
                            }}
                          >
                            {(() => {
                              const chars = fingerText.split('');
                              let cpIdx = 1;
                              return chars.map((char, idx) => {
                                const isCur = cpIdx === activePhraseIndex;
                                const isCursor = idx === fingerCursorPosition;
                                const node = (
                                  <span
                                    key={idx}
                                    className={isCursor ? 'notation-cursor-block' : undefined}
                                    style={{
                                      borderRadius: isCursor ? '3px' : '0',
                                      padding: isCursor ? '1px 2px' : '0',
                                      display: 'inline',
                                      fontWeight: char === '*' ? 900 : 'inherit',
                                      backgroundColor: isCursor ? undefined : 'transparent',
                                    }}
                                  >
                                    {char}
                                  </span>
                                );
                                if (char === ',') cpIdx++;
                                return node;
                              });
                            })()}
                            {fingerCursorPosition === fingerText.length && (
                              <span
                                className="notation-cursor-block"
                                style={{
                                  borderRadius: '3px',
                                  padding: '1px 2px',
                                  display: 'inline-block',
                                  minWidth: '8px',
                                }}
                              >
                                {'\u00A0'}
                              </span>
                            )}
                          </div>
                        )}
                        <textarea
                          id="finger-input"
                          value={fingerText}
                          onChange={(e) => {
                            setFingerTextAndCells(e.target.value);
                            setFingerCursorPosition(e.target.selectionStart ?? e.target.value.length);
                            if (fingerOverlayRef.current && fingerInputRef.current) {
                              fingerOverlayRef.current.scrollLeft = fingerInputRef.current.scrollLeft;
                            }
                          }}
                          onSelect={(e) => {
                            setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (fingerOverlayRef.current && fingerInputRef.current) {
                              fingerOverlayRef.current.scrollLeft = fingerInputRef.current.scrollLeft;
                            }
                          }}
                          onKeyUp={(e) => {
                            setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (fingerOverlayRef.current && fingerInputRef.current) {
                              fingerOverlayRef.current.scrollLeft = fingerInputRef.current.scrollLeft;
                            }
                          }}
                          onClick={(e) => {
                            setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (fingerOverlayRef.current && fingerInputRef.current) {
                              fingerOverlayRef.current.scrollLeft = fingerInputRef.current.scrollLeft;
                            }
                          }}
                          onFocus={(e) => {
                            setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
                            if (fingerOverlayRef.current && fingerInputRef.current) {
                              fingerOverlayRef.current.scrollLeft = fingerInputRef.current.scrollLeft;
                            }
                          }}
                          onScroll={() => {
                            if (fingerOverlayRef.current && fingerInputRef.current) {
                              fingerOverlayRef.current.scrollLeft = fingerInputRef.current.scrollLeft;
                            }
                          }}
                          placeholder={t('addNotation.finger')}
                          className={`form-control notation-textarea ${fingerText.length > 0 && fingerCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                          ref={fingerInputRef}
                          rows={1}
                          style={{
                            resize: 'none',
                            overflow: 'hidden !important',
                            minHeight: '40px',
                            lineHeight: '1.5',
                          }}
                        />
                      </div>

                      <div className="notation-pill-list" aria-label="Finger pills" style={{ paddingBottom: '10px', marginBottom: '10px' }}>
                        {(isSitar || isRudraVeena || (isSitar && isSarod)) && ['1', '2', '3'].map((pill) => (
                           <button
                             key={pill}
                             type="button"
                             className="notation-pill"
                             onClick={() => insertIntoInput(fingerInputRef.current, `${pill} `, setFingerTextAndCells, setFingerCursorPosition, fingerCursorPosition)}
                           >
                             {pill}
                           </button>
                        ))}
                        {isSarod && !isSitar && !isRudraVeena && ['1', '2'].map((pill) => (
                           <button
                             key={pill}
                             type="button"
                             className="notation-pill"
                             onClick={() => insertIntoInput(fingerInputRef.current, `${pill} `, setFingerTextAndCells, setFingerCursorPosition, fingerCursorPosition)}
                           >
                             {pill}
                           </button>
                        ))}
                        {isFlute && ['L1', 'L2', 'L3', 'L4', 'R1', 'R2', 'R3', 'R4'].map((pill) => (
                           <button
                             key={pill}
                             type="button"
                             className="notation-pill"
                             onClick={() => insertIntoInput(fingerInputRef.current, `${pill} `, setFingerTextAndCells, setFingerCursorPosition, fingerCursorPosition)}
                           >
                             {pill}
                           </button>
                        ))}
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls">
                        {cursorPills.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''
                              }`}
                            onClick={() => {
                              const el = fingerInputRef.current;
                              if (!el) return;
                              if (pill.label === '←') return moveCursorInInput(el, -1, setFingerCursorPosition);
                              if (pill.label === '→') return moveCursorInInput(el, 1, setFingerCursorPosition);
                              if (pill.label === 'Del') return deleteInInput(el, setFingerTextAndCells, setFingerCursorPosition);
                              if (pill.insert) return insertIntoInput(el, pill.insert, setFingerTextAndCells, setFingerCursorPosition, fingerCursorPosition);
                            }}
                          >
                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeNotationTab === 'bol' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <label htmlFor="bol-input" style={{ marginBottom: 0 }}>Tabla bol</label>
                          <div className="bol-language-toggle" style={{ display: 'flex', background: '#f0f0f0', borderRadius: '16px', padding: '2px' }}>
                            <button
                              type="button"
                              onClick={() => setBolLanguage('en')}
                              style={{
                                border: 'none',
                                background: bolLanguage === 'en' ? '#fff' : 'transparent',
                                borderRadius: '14px',
                                padding: '4px 12px',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: bolLanguage === 'en' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              }}
                            >
                              EN
                            </button>
                            <button
                              type="button"
                              onClick={() => setBolLanguage('hi')}
                              style={{
                                border: 'none',
                                background: bolLanguage === 'hi' ? '#fff' : 'transparent',
                                borderRadius: '14px',
                                padding: '4px 12px',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: bolLanguage === 'hi' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              }}
                            >
                              HI
                            </button>
                          </div>
                        </div>
                        <div className="current-beat-indicator-inline" aria-live="polite" style={{ marginLeft: 'auto' }}>
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>
                      <div className="input-with-tools">
                        <div className="textarea-with-clear" style={{ position: 'relative', width: '100%', marginBottom: '0.8rem' }}>
                          {bolText.length > 0 && bolCursorPosition >= 0 && (
                            <div
                              ref={bolOverlayRef}
                              className="notation-cursor-indicator-overlay"
                              style={{
                                pointerEvents: 'none',
                                zIndex: 5,
                                fontFamily: 'inherit',
                                fontWeight: 600,
                                fontSize: '0.9rem',
                                lineHeight: '1.5',
                                padding: '0.625rem 0.75rem',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                color: '#2d2d2d',
                                userSelect: 'none',
                                overflow: 'hidden',
                              }}
                            >
                              {bolText.split('').map((char, index) => (
                                <span
                                  key={index}
                                  className={index === bolCursorPosition ? 'notation-cursor-block' : undefined}
                                  style={{
                                    borderRadius: index === bolCursorPosition ? '3px' : '0',
                                    padding: index === bolCursorPosition ? '1px 2px' : '0',
                                    display: 'inline',
                                      ...(char === '.' ? { fontSize: '1.2em', display: 'inline-block', transform: 'translateY(4px)', margin: '0 -2px' } : {})
                                  }}
                                >
                                  {char === '.' ? '\u2022' : char}
                                </span>
                              ))}
                              {bolCursorPosition === bolText.length && (
                                <span
                                  className="notation-cursor-block"
                                  style={{
                                    borderRadius: '3px',
                                    padding: '1px 2px',
                                    display: 'inline-block',
                                    minWidth: '8px',
                                  }}
                                >
                                  {'\u00A0'}
                                </span>
                              )}
                            </div>
                          )}
                          <textarea
                            id="bol-input"
                            ref={bolInputRef}
                            value={bolText}
                            onChange={(e) => handleBolInputChange(e.target.value)}
                            onKeyDown={(e) => handleBolInputKey(e, bolInputRef.current, setBolTextAndCells, setBolCursorPosition, bolCursorPosition)}
                            onPaste={(e) => handleBolInputPaste(e, bolInputRef.current, setBolTextAndCells, setBolCursorPosition, bolCursorPosition)}
                            className={`form-control notation-textarea ${bolText.length > 0 && bolCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''} ${isSwarInputEmpty ? 'is-valid' : ''}`}
                            placeholder="Search or enter bols..."
                            rows={1}
                            style={{
                              resize: 'none',
                              overflow: 'hidden !important',
                              minHeight: '40px',
                              lineHeight: '1.5',
                            }}
                            onFocus={() => {
                              if (bolCursorPosition !== null) {
                                bolInputRef.current?.setSelectionRange(bolCursorPosition, bolCursorPosition);
                              }
                            }}
                            onSelect={() => {
                              const newPos = bolInputRef.current?.selectionStart || 0;
                              setBolCursorPosition(newPos);
                            }}
                            onScroll={(e) => {
                              if (bolOverlayRef.current) {
                                bolOverlayRef.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop;
                                bolOverlayRef.current.scrollLeft = (e.target as HTMLTextAreaElement).scrollLeft;
                              }
                            }}
                          />
                        </div>
                        <div className="bol-sections-container">
                          <div className="bol-sections-top-row">
                              {(['left', 'right', 'both'] as const).map((sectionKey) => {
                                const sectionLabel = sectionKey.charAt(0).toUpperCase() + sectionKey.slice(1);
                                const defaultItems = TABLA_BOL_GROUPS.filter(
                                  (it) => !('isDivider' in it) && it.section === sectionKey &&
                                          !customBolByInstrument.tabla.some(c => c.id === it.id)
                                );
                                const customItems = customBolByInstrument.tabla.filter((c) => c.section === sectionKey);
                                const items = [...defaultItems, ...customItems];

                                return (
                                  <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                    <span className="bol-section-label" title={sectionKey === 'left' ? 'Left hand' : sectionKey === 'right' ? 'Right hand' : 'Both hands'}>
                                      {sectionLabel}
                                    </span>
                                    <div className="notation-pill-list bol-section-pills">
                                      {items.map((item) => {
                                        const mainBolObj = item.mainBol ?? { en: (item as any).label || '', hi: '' };
                                        const additional = item.additionalBols || [];
                                        const options = [mainBolObj, ...additional];

                                        const visibleOptions = options.map((bolObj, idx) => {
                                          const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                          return isBolVisible('tabla', visibilityId) ? bolObj : null;
                                        });

                                        if (visibleOptions.every(opt => opt === null)) return null;

                                        return (
                                          <div key={item.id} className={`bol-group-wrapper ${visibleOptions.some(opt => opt && ((opt.en && opt.en.length > 6) || (opt.hi && opt.hi.length > 5))) ? 'two-cols' : ''}`}>
                                            {visibleOptions.map((bolObj, idx) => {
                                              if (!bolObj) return null;
                                              return (
                                                <button
                                                  key={`${item.id}-${idx}`}
                                                  type="button"
                                                  className="notation-pill"
                                                  onClick={() => {
                                                    const insertLabel = bolObj[bolLanguage] || bolObj.en;
                                                    insertIntoInput(bolInputRef.current, insertLabel, setBolTextAndCells, setBolCursorPosition, bolCursorPosition);
                                                  }}
                                                >
                                                  <div className="bol-pill-content">
                                                    {bolLanguage === 'hi' && bolObj.hi ? (
                                                      <span className="bol-pill-hi">{renderBolText(bolObj.hi)}</span>
                                                    ) : (
                                                      <span className="bol-pill-en">{renderBolText(bolObj.en)}</span>
                                                    )}
                                                  </div>
                                                </button>
                                              );
                                            })}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            <div className="bol-sections-bottom-row">
                              {(() => {
                                const sectionKey = 'phrases';
                                const sectionLabel = 'Phrases';
                                const defaultItems = TABLA_BOL_GROUPS.filter(
                                  (it) => !('isDivider' in it) && 'section' in it && it.section === sectionKey && it.id !== 'avagraha' &&
                                          !customBolByInstrument.tabla.some(c => c.id === it.id)
                                );
                                const customItems = customBolByInstrument.tabla.filter((c) => c.section === sectionKey);
                                const items = [...defaultItems, ...customItems];

                                if (items.length === 0) return null;

                                return (
                                  <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                    <span className="bol-section-label">{sectionLabel}</span>
                                    <div className="notation-pill-list bol-section-pills">
                                      {items.map((item) => {
                                        const mainBolObj = item.mainBol ?? { en: (item as any).label || '', hi: '' };
                                        const additional = item.additionalBols || [];
                                        const options = [mainBolObj, ...additional];

                                        const visibleOptions = options.map((bolObj, idx) => {
                                          const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                          return isBolVisible('tabla', visibilityId) ? bolObj : null;
                                        });

                                        if (visibleOptions.every(opt => opt === null)) return null;

                                        return (
                                          <div key={item.id} className={`bol-group-wrapper ${visibleOptions.some(opt => opt && ((opt.en && opt.en.length > 6) || (opt.hi && opt.hi.length > 5))) ? 'two-cols' : ''}`}>
                                            {visibleOptions.map((bolObj, idx) => {
                                              if (!bolObj) return null;
                                              return (
                                                <button
                                                  key={`${item.id}-${idx}`}
                                                  type="button"
                                                  className="notation-pill"
                                                  onClick={() => {
                                                    const insertLabel = bolObj[bolLanguage] || bolObj.en;
                                                    insertIntoInput(bolInputRef.current, insertLabel, setBolTextAndCells, setBolCursorPosition, bolCursorPosition);
                                                  }}
                                                >
                                                  <div className="bol-pill-content">
                                                    {bolLanguage === 'hi' && bolObj.hi ? (
                                                      <span className="bol-pill-hi">{renderBolText(bolObj.hi)}</span>
                                                    ) : (
                                                      <span className="bol-pill-en">{renderBolText(bolObj.en)}</span>
                                                    )}
                                                  </div>
                                                </button>
                                              );
                                            })}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        </div>

                      <div className="bol-actions-row" style={{ justifyContent: 'flex-end' }}>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="manage-bols-link"
                            onClick={() => setBolManageModalInstrument('tabla')}
                          >
                            Manage Bols
                          </button>
                        </div>
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls">
                        {cursorPills
                          .filter(p => ['←', ',', '-', 'Spc', 'Del', '→'].includes(p.label))
                          .map((pill) => (
                          <React.Fragment key={pill.label}>
                            {pill.label === 'Spc' && isBolVisible('tabla', 'avagraha') && (
                              <button
                                type="button"
                                className="notation-pill"
                                onClick={() => {
                                  const el = bolInputRef.current;
                                  if (el) insertIntoInput(el, 'S ', setBolTextAndCells, setBolCursorPosition, bolCursorPosition);
                                }}
                                title="Avagraha (ऽ)"
                              >
                                ऽ
                              </button>
                            )}
                            <button
                              type="button"
                              className={`notation-pill ${['-', ','].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                              onClick={() => {
                                const el = bolInputRef.current;
                                if (!el) return;
                                if (pill.label === '←') return moveCursorInInput(el, -1, setBolCursorPosition);
                                if (pill.label === '→') return moveCursorInInput(el, 1, setBolCursorPosition);
                                if (pill.label === 'Del') return deleteInInput(el, setBolTextAndCells, setBolCursorPosition);
                                if (pill.insert) return insertIntoInput(el, pill.insert, setBolTextAndCells, setBolCursorPosition, bolCursorPosition);
                              }}
                            >
                              {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                            </button>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeNotationTab === 'pakhawajBol' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <label htmlFor="pakhawaj-bol-input" style={{ marginBottom: 0 }}>Pakhawaj bol</label>
                          <div className="bol-language-toggle" style={{ display: 'flex', background: '#f0f0f0', borderRadius: '16px', padding: '2px' }}>
                            <button
                              type="button"
                              onClick={() => setBolLanguage('en')}
                              style={{
                                border: 'none',
                                background: bolLanguage === 'en' ? '#fff' : 'transparent',
                                borderRadius: '14px',
                                padding: '4px 12px',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: bolLanguage === 'en' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              }}
                            >
                              EN
                            </button>
                            <button
                              type="button"
                              onClick={() => setBolLanguage('hi')}
                              style={{
                                border: 'none',
                                background: bolLanguage === 'hi' ? '#fff' : 'transparent',
                                borderRadius: '14px',
                                padding: '4px 12px',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: bolLanguage === 'hi' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              }}
                            >
                              HI
                            </button>
                          </div>
                        </div>
                        <div className="current-beat-indicator-inline" aria-live="polite" style={{ marginLeft: 'auto' }}>
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>
                      <div className="input-with-tools">
                        <div className="textarea-with-clear" style={{ position: 'relative', width: '100%', marginBottom: '0.8rem' }}>
                          {pakhawajBolText.length > 0 && pakhawajBolCursorPosition >= 0 && (
                            <div
                              ref={pakhawajBolOverlayRef}
                              className="notation-cursor-indicator-overlay"
                              style={{
                                pointerEvents: 'none',
                                zIndex: 5,
                                fontFamily: 'inherit',
                                fontWeight: 600,
                                fontSize: '0.9rem',
                                lineHeight: '1.5',
                                padding: '0.625rem 0.75rem',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                color: '#2d2d2d',
                                userSelect: 'none',
                                overflow: 'hidden',
                              }}
                            >
                              {pakhawajBolText.split('').map((char, index) => (
                                <span
                                  key={index}
                                  className={index === pakhawajBolCursorPosition ? 'notation-cursor-block' : undefined}
                                  style={{
                                    borderRadius: index === pakhawajBolCursorPosition ? '3px' : '0',
                                    padding: index === pakhawajBolCursorPosition ? '1px 2px' : '0',
                                    display: 'inline',
                                      ...(char === '.' ? { fontSize: '1.2em', display: 'inline-block', transform: 'translateY(4px)', margin: '0 -2px' } : {})
                                  }}
                                >
                                  {char === '.' ? '\u2022' : char}
                                </span>
                              ))}
                              {pakhawajBolCursorPosition === pakhawajBolText.length && (
                                <span
                                  className="notation-cursor-block"
                                  style={{
                                    borderRadius: '3px',
                                    padding: '1px 2px',
                                    display: 'inline-block',
                                    minWidth: '8px',
                                  }}
                                >
                                  {'\u00A0'}
                                </span>
                              )}
                            </div>
                          )}
                          <textarea
                            id="pakhawaj-bol-input"
                            ref={pakhawajBolInputRef}
                            value={pakhawajBolText}
                            onChange={(e) => handlePakhawajBolInputChange(e.target.value)}
                            onKeyDown={(e) => handleBolInputKey(e, pakhawajBolInputRef.current, setPakhawajBolTextAndCells, setPakhawajBolCursorPosition, pakhawajBolCursorPosition)}
                            onPaste={(e) => handleBolInputPaste(e, pakhawajBolInputRef.current, setPakhawajBolTextAndCells, setPakhawajBolCursorPosition, pakhawajBolCursorPosition)}
                            className={`form-control notation-textarea ${pakhawajBolText.length > 0 && pakhawajBolCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''} ${isSwarInputEmpty ? 'is-valid' : ''}`}
                            placeholder="Search or enter bols... e.g. Dha, Na, Taa"
                            rows={1}
                            style={{
                              resize: 'none',
                              overflow: 'hidden !important',
                              minHeight: '40px',
                              lineHeight: '1.5',
                            }}
                            onFocus={() => {
                              if (pakhawajBolCursorPosition !== null) {
                                pakhawajBolInputRef.current?.setSelectionRange(pakhawajBolCursorPosition, pakhawajBolCursorPosition);
                              }
                            }}
                            onSelect={() => {
                              const newPos = pakhawajBolInputRef.current?.selectionStart || 0;
                              setPakhawajBolCursorPosition(newPos);
                            }}
                            onScroll={(e) => {
                              if (pakhawajBolOverlayRef.current) {
                                pakhawajBolOverlayRef.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop;
                                pakhawajBolOverlayRef.current.scrollLeft = (e.target as HTMLTextAreaElement).scrollLeft;
                              }
                            }}
                          />
                        </div>
                        <div className="bol-sections-container">
                          <div className="bol-sections-top-row">
                              {(['left', 'right', 'both'] as const).map((sectionKey) => {
                                const sectionLabel = sectionKey.charAt(0).toUpperCase() + sectionKey.slice(1);
                                const defaultItems = PAKHAVAJ_BOL_GROUPS.filter(
                                  (it) => !('isDivider' in it) && it.section === sectionKey && it.id !== 'avagraha' &&
                                          !customBolByInstrument.pakhawaj.some(c => c.id === it.id)
                                );
                                const customItems = customBolByInstrument.pakhawaj.filter((c) => c.section === sectionKey);
                                const items = [...defaultItems, ...customItems];

                                return (
                                  <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                    <span className="bol-section-label">{sectionLabel}</span>
                                    <div className="notation-pill-list bol-section-pills">
                                      {items.map((item) => {
                                        const mainBolObj = item.mainBol ?? { en: (item as any).label || '', hi: '' };
                                        const additional = item.additionalBols || [];
                                        const options = [mainBolObj, ...additional];

                                        const visibleOptions = options.map((bolObj, idx) => {
                                          const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                          return isBolVisible('pakhawaj', visibilityId) ? bolObj : null;
                                        });

                                        if (visibleOptions.every(opt => opt === null)) return null;

                                        return (
                                          <div key={item.id} className={`bol-group-wrapper ${visibleOptions.some(opt => opt && ((opt.en && opt.en.length > 6) || (opt.hi && opt.hi.length > 5))) ? 'two-cols' : ''}`}>
                                            {visibleOptions.map((bolObj, idx) => {
                                              if (!bolObj) return null;
                                              return (
                                                <button
                                                  key={`${item.id}-${idx}`}
                                                  type="button"
                                                  className="notation-pill"
                                                  onClick={() => {
                                                    const insertLabel = bolObj[bolLanguage] || bolObj.en;
                                                    insertIntoInput(pakhawajBolInputRef.current, insertLabel, setPakhawajBolTextAndCells, setPakhawajBolCursorPosition, pakhawajBolCursorPosition);
                                                  }}
                                                >
                                                  <div className="bol-pill-content">
                                                    {bolLanguage === 'hi' && bolObj.hi ? (
                                                      <span className="bol-pill-hi">{renderBolText(bolObj.hi)}</span>
                                                    ) : (
                                                      <span className="bol-pill-en">{renderBolText(bolObj.en)}</span>
                                                    )}
                                                  </div>
                                                </button>
                                              );
                                            })}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            <div className="bol-sections-bottom-row">
                              {(() => {
                                const sectionKey = 'phrases';
                                const sectionLabel = 'Phrases';
                                const defaultItems = PAKHAVAJ_BOL_GROUPS.filter(
                                  (it) => !('isDivider' in it) && it.section === sectionKey && it.id !== 'avagraha' &&
                                          !customBolByInstrument.pakhawaj.some(c => c.id === it.id)
                                );
                                const customItems = customBolByInstrument.pakhawaj.filter((c) => c.section === sectionKey);
                                const items = [...defaultItems, ...customItems];

                                if (items.length === 0) return null;

                                return (
                                  <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                    <span className="bol-section-label">{sectionLabel}</span>
                                    <div className="notation-pill-list bol-section-pills">
                                      {items.map((item) => {
                                        const mainBolObj = item.mainBol ?? { en: (item as any).label || '', hi: '' };
                                        const additional = item.additionalBols || [];
                                        const options = [mainBolObj, ...additional];

                                        const visibleOptions = options.map((bolObj, idx) => {
                                          const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                          return isBolVisible('pakhawaj', visibilityId) ? bolObj : null;
                                        });

                                        if (visibleOptions.every(opt => opt === null)) return null;

                                        return (
                                          <div key={item.id} className={`bol-group-wrapper ${visibleOptions.some(opt => opt && ((opt.en && opt.en.length > 6) || (opt.hi && opt.hi.length > 5))) ? 'two-cols' : ''}`}>
                                            {visibleOptions.map((bolObj, idx) => {
                                              if (!bolObj) return null;
                                              return (
                                                <button
                                                  key={`${item.id}-${idx}`}
                                                  type="button"
                                                  className="notation-pill"
                                                  onClick={() => {
                                                    const insertLabel = bolObj[bolLanguage] || bolObj.en;
                                                    insertIntoInput(pakhawajBolInputRef.current, insertLabel, setPakhawajBolTextAndCells, setPakhawajBolCursorPosition, pakhawajBolCursorPosition);
                                                  }}
                                                >
                                                  <div className="bol-pill-content">
                                                    {bolLanguage === 'hi' && bolObj.hi ? (
                                                      <span className="bol-pill-hi">{renderBolText(bolObj.hi)}</span>
                                                    ) : (
                                                      <span className="bol-pill-en">{renderBolText(bolObj.en)}</span>
                                                    )}
                                                  </div>
                                                </button>
                                              );
                                            })}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        </div>

                      <div className="bol-actions-row" style={{ justifyContent: 'flex-end' }}>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="manage-bols-link"
                            onClick={() => setBolManageModalInstrument('pakhawaj')}
                          >
                            Manage Bols
                          </button>
                        </div>
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls">
                        {cursorPills
                          .filter(p => ['←', ',', '-', 'Spc', 'Del', '→'].includes(p.label))
                          .map((pill) => (
                          <React.Fragment key={pill.label}>
                            {pill.label === 'Spc' && isBolVisible('pakhawaj', 'avagraha') && (
                              <button
                                type="button"
                                className="notation-pill"
                                onClick={() => {
                                  const el = pakhawajBolInputRef.current;
                                  if (el) insertIntoInput(el, 'S ', setPakhawajBolTextAndCells, setPakhawajBolCursorPosition, pakhawajBolCursorPosition);
                                }}
                                title="Avagraha (ऽ)"
                              >
                                ऽ
                              </button>
                            )}
                            <button
                              type="button"
                              className={`notation-pill ${['-', ','].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                              onClick={() => {
                                const el = pakhawajBolInputRef.current;
                                if (!el) return;
                                if (pill.label === '←') return moveCursorInInput(el, -1, setPakhawajBolCursorPosition);
                                if (pill.label === '→') return moveCursorInInput(el, 1, setPakhawajBolCursorPosition);
                                if (pill.label === 'Del') return deleteInInput(el, setPakhawajBolTextAndCells, setPakhawajBolCursorPosition);
                                if (pill.insert) return insertIntoInput(el, pill.insert, setPakhawajBolTextAndCells, setPakhawajBolCursorPosition, pakhawajBolCursorPosition);
                              }}
                            >
                              {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                            </button>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeNotationTab === 'mridangamBol' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0rem', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <label htmlFor="mridangam-bol-input" style={{ marginBottom: 0 }}>Mridangam bol</label>
                          <div className="bol-language-toggle" style={{ display: 'flex', background: '#f0f0f0', borderRadius: '16px', padding: '2px' }}>
                            <button
                              type="button"
                              onClick={() => setBolLanguage('en')}
                              style={{
                                border: 'none',
                                background: bolLanguage === 'en' ? '#fff' : 'transparent',
                                borderRadius: '14px',
                                padding: '4px 12px',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: bolLanguage === 'en' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              }}
                            >
                              EN
                            </button>
                            <button
                              type="button"
                              onClick={() => setBolLanguage('hi')}
                              style={{
                                border: 'none',
                                background: bolLanguage === 'hi' ? '#fff' : 'transparent',
                                borderRadius: '14px',
                                padding: '4px 12px',
                                fontSize: '11px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: bolLanguage === 'hi' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                              }}
                            >
                              HI
                            </button>
                          </div>
                        </div>
                        <div className="current-beat-indicator-inline" aria-live="polite" style={{ marginLeft: 'auto' }}>
                          <span className="current-beat-label">{t('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{activeBeatDisplay}</span>
                        </div>
                      </div>
                      <div className="input-with-tools">
                        <div className="textarea-with-clear" style={{ position: 'relative', width: '100%', marginBottom: '0.8rem' }}>
                          {mridangamBolText.length > 0 && mridangamBolCursorPosition >= 0 && (
                            <div
                              ref={mridangamBolOverlayRef}
                              className="notation-cursor-indicator-overlay"
                              style={{
                                pointerEvents: 'none',
                                zIndex: 5,
                                fontFamily: 'inherit',
                                fontWeight: 600,
                                fontSize: '0.9rem',
                                lineHeight: '1.5',
                                padding: '0.625rem 0.75rem',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                color: '#2d2d2d', 
                                userSelect: 'none',
                                overflow: 'hidden',
                              }}
                            >
                              {mridangamBolText.split('').map((char, index) => (
                                <span
                                  key={index}
                                  className={index === mridangamBolCursorPosition ? 'notation-cursor-block' : undefined}
                                  style={{
                                    borderRadius: index === mridangamBolCursorPosition ? '3px' : '0',
                                    padding: index === mridangamBolCursorPosition ? '1px 2px' : '0',
                                    display: 'inline',
                                      ...(char === '.' ? { fontSize: '1.2em', display: 'inline-block', transform: 'translateY(4px)', margin: '0 -2px' } : {})
                                  }}
                                >
                                  {char === '.' ? '\u2022' : char}
                                </span>
                              ))}
                              {mridangamBolCursorPosition === mridangamBolText.length && (
                                <span
                                  className="notation-cursor-block"
                                  style={{
                                    borderRadius: '3px',
                                    padding: '1px 2px',
                                    display: 'inline-block',
                                    minWidth: '8px',
                                  }}
                                >
                                  {'\u00A0'}
                                </span>
                              )}
                            </div>
                          )}
                          <textarea
                            id="mridangam-bol-input"
                            ref={mridangamBolInputRef}
                            value={mridangamBolText}
                            onChange={(e) => handleMridangamBolInputChange(e.target.value)}
                            onKeyDown={(e) => handleBolInputKey(e, mridangamBolInputRef.current, setMridangamBolTextAndCells, setMridangamBolCursorPosition, mridangamBolCursorPosition)}
                            onPaste={(e) => handleBolInputPaste(e, mridangamBolInputRef.current, setMridangamBolTextAndCells, setMridangamBolCursorPosition, mridangamBolCursorPosition)}
                            className={`form-control notation-textarea ${mridangamBolText.length > 0 && mridangamBolCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''} ${isSwarInputEmpty ? 'is-valid' : ''}`}
                            placeholder="Search or enter bols..."
                            rows={1}
                            style={{
                              resize: 'none',
                              overflow: 'hidden !important',
                              minHeight: '40px',
                              lineHeight: '1.5',
                            }}
                            onFocus={() => {
                              if (mridangamBolCursorPosition !== null) {
                                mridangamBolInputRef.current?.setSelectionRange(mridangamBolCursorPosition, mridangamBolCursorPosition);
                              }
                            }}
                            onSelect={() => {
                              const newPos = mridangamBolInputRef.current?.selectionStart || 0;
                              setMridangamBolCursorPosition(newPos);
                            }}
                            onScroll={(e) => {
                              if (mridangamBolOverlayRef.current) {
                                mridangamBolOverlayRef.current.scrollTop = (e.target as HTMLTextAreaElement).scrollTop;
                                mridangamBolOverlayRef.current.scrollLeft = (e.target as HTMLTextAreaElement).scrollLeft;
                              }
                            }}
                          />
                        </div>
                        <div className="bol-sections-container">
                          <div className="bol-sections-top-row">
                          {(['left', 'right', 'both'] as const).map((sectionKey) => {
                            const sectionLabel = sectionKey.charAt(0).toUpperCase() + sectionKey.slice(1);
                            const defaultItems = MRIDANGAM_BOL_GROUPS.filter(
                               (it) => !('isDivider' in it) && it.section === sectionKey && it.id !== 'avagraha' &&
                                       !customBolByInstrument.mridangam.some(c => c.id === it.id)
                             );
                             const customItems = customBolByInstrument.mridangam.filter((c) => c.section === sectionKey);
                             const items = [...defaultItems, ...customItems];

                            return (
                              <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                <span className="bol-section-label">{sectionLabel}</span>
                                <div className="notation-pill-list bol-section-pills">
                                  {items.map((item) => {
                                    const mainBolObj = item.mainBol ?? { en: (item as any).label || '', hi: '' };
                                    const additional = item.additionalBols || [];
                                    const options = [mainBolObj, ...additional];

                                    const visibleOptions = options.map((bolObj, idx) => {
                                      const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                      return isBolVisible('mridangam', visibilityId) ? bolObj : null;
                                    });

                                    if (visibleOptions.every(opt => opt === null)) return null;

                                    return (
                                      <div key={item.id} className={`bol-group-wrapper ${visibleOptions.some(opt => opt && ((opt.en && opt.en.length > 6) || (opt.hi && opt.hi.length > 5))) ? 'two-cols' : ''}`}>
                                        {visibleOptions.map((bolObj, idx) => {
                                          if (!bolObj) return null;
                                          const lbl = bolObj[bolLanguage] || bolObj.en;
                                          return (
                                            <button
                                              key={`${item.id}-${idx}`}
                                              type="button"
                                              className="notation-pill"
                                              onClick={() => {
                                                insertIntoInput(mridangamBolInputRef.current, lbl, setMridangamBolTextAndCells, setMridangamBolCursorPosition, mridangamBolCursorPosition);
                                              }}
                                            >
                                              <div className="bol-pill-content">
                                                {bolLanguage === 'hi' && bolObj.hi ? (
                                                  <span className="bol-pill-hi">{renderBolText(bolObj.hi)}</span>
                                                ) : (
                                                  <span className="bol-pill-en">{renderBolText(bolObj.en)}</span>
                                                )}
                                              </div>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="bol-sections-bottom-row">
                          {(() => {
                            const sectionKey = 'phrases';
                            const sectionLabel = 'Phrases';
                            const defaultItems = MRIDANGAM_BOL_GROUPS.filter(
                               (it) => !('isDivider' in it) && it.section === sectionKey && it.id !== 'avagraha' &&
                                       !customBolByInstrument.mridangam.some(c => c.id === it.id)
                             );
                             const customItems = customBolByInstrument.mridangam.filter((c) => c.section === sectionKey);
                             const items = [...defaultItems, ...customItems];

                            if (items.length === 0) return null;

                            return (
                              <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                <span className="bol-section-label">{sectionLabel}</span>
                                <div className="notation-pill-list bol-section-pills">
                                  {items.map((item) => {
                                    const mainBolObj = item.mainBol ?? { en: (item as any).label || '', hi: '' };
                                    const additional = item.additionalBols || [];
                                    const options = [mainBolObj, ...additional];

                                    const visibleOptions = options.map((bolObj, idx) => {
                                      const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                      return isBolVisible('mridangam', visibilityId) ? bolObj : null;
                                    });

                                    if (visibleOptions.every(opt => opt === null)) return null;

                                    return (
                                      <div key={item.id} className={`bol-group-wrapper ${visibleOptions.some(opt => opt && ((opt.en && opt.en.length > 6) || (opt.hi && opt.hi.length > 5))) ? 'two-cols' : ''}`}>
                                        {visibleOptions.map((bolObj, idx) => {
                                          if (!bolObj) return null;
                                          const lbl = bolObj[bolLanguage] || bolObj.en;
                                          return (
                                            <button
                                              key={`${item.id}-${idx}`}
                                              type="button"
                                              className="notation-pill"
                                              onClick={() => {
                                                insertIntoInput(mridangamBolInputRef.current, lbl, setMridangamBolTextAndCells, setMridangamBolCursorPosition, mridangamBolCursorPosition);
                                              }}
                                            >
                                              <div className="bol-pill-content">
                                                {bolLanguage === 'hi' && bolObj.hi ? (
                                                  <span className="bol-pill-hi">{renderBolText(bolObj.hi)}</span>
                                                ) : (
                                                  <span className="bol-pill-en">{renderBolText(bolObj.en)}</span>
                                                )}
                                              </div>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                            })()}
                          </div>
                        </div>
                      </div>

                      <div className="bol-actions-row" style={{ justifyContent: 'flex-end' }}>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="manage-bols-link"
                            onClick={() => setBolManageModalInstrument('mridangam')}
                          >
                            Manage Bols
                          </button>
                        </div>
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls">
                        {cursorPills.filter((p) => ['←', ',', '-', 'Spc', 'Del', '→'].includes(p.label)).map((pill) => (
                          <React.Fragment key={pill.label}>
                            {pill.label === 'Spc' && isPercussion && (
                              <button
                                type="button"
                                className="notation-pill"
                                onClick={() => insertIntoInput(mridangamBolInputRef.current, 'S ', setMridangamBolTextAndCells, setMridangamBolCursorPosition, mridangamBolCursorPosition)}
                                title="Avagraha (ऽ)"
                              >
                                ऽ
                              </button>
                            )}
                            <button
                              type="button"
                              className={`notation-pill ${['-', ','].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === 'Spc' || pill.label === 'Del' ? 'notation-pill--word' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                              onClick={() => {
                                const el = mridangamBolInputRef.current;
                                if (!el) return;
                                if (pill.label === '←') return moveCursorInInput(el, -1, setMridangamBolCursorPosition);
                                if (pill.label === '→') return moveCursorInInput(el, 1, setMridangamBolCursorPosition);
                                if (pill.label === 'Del') return deleteInInput(el, setMridangamBolTextAndCells, setMridangamBolCursorPosition);
                                if (pill.insert) return insertIntoInput(el, pill.insert, setMridangamBolTextAndCells, setMridangamBolCursorPosition, mridangamBolCursorPosition);
                              }}
                            >
                              {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                            </button>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {hasAnyMeaningfulInput && (
                <div className="notation-preview">
                  <div className="notation-preview-header">
                    <h2>{t('addNotation.preview')}</h2>
                    <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <label htmlFor="dotted-note-separators-toggle" style={{ fontSize: '14px', color: '#444', fontWeight: 500 }}>
                        Dotted note separators
                      </label>
                      <label className="toggle-switch" htmlFor="dotted-note-separators-toggle">
                        <input
                          id="dotted-note-separators-toggle"
                          type="checkbox"
                          checked={showDottedNoteSeparators}
                          onChange={(e) => setShowDottedNoteSeparators(e.target.checked)}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </div>
                  </div>
                  {parseError && (
                    <div style={{ color: '#b91c1c', fontSize: '13px', marginBottom: '8px' }}>
                      {parseError}
                    </div>
                  )}

                  <NotationTableNew
                    cells={previewCells}
                    beatsPerCycle={beatsPerCycle}
                    sectionLabel={selectedLineType}
                    rows={[
                      { key: 'bol', cells: bolCells },
                      { key: 'pakhawajBol', cells: pakhawajBolCells },
                      { key: 'mridangamBol', cells: mridangamBolCells },
                      { key: 'lyrics', cells: lyricsCells },
                      { key: 'swar', cells: previewCells },
                      { key: 'layakari', cells: layakariCells },
                      { key: 'stroke', cells: strokeCells },
                      { key: 'finger', cells: fingerCells },
                    ]}
                    notationSystem={notationSystem}
                    showDottedNoteSeparators={showDottedNoteSeparators}
                    activeBeatIndex={activeBeatIndex}
                    onBeatClick={handleBeatClick}
                    taalName={taalName}
                    percussionBolGroups={combinedPercussionBols}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {openBolMenuId && bolMenuPos && (
        <BolPopupMenu
          openBolMenuId={openBolMenuId}
          bolMenuPos={bolMenuPos}
          pakhavajBolGroups={pakhavajBolGroups}
          tablaBolGroups={tablaBolGroups}
          mridangamBolGroups={mridangamBolGroups}
          customBolByInstrument={customBolByInstrument}
          bolLanguage={bolLanguage}
          onSelect={(bol) => {
            const inputRef = activeNotationTab === 'bol' ? bolInputRef : activeNotationTab === 'pakhawajBol' ? pakhawajBolInputRef : mridangamBolInputRef;
            const setTextAndCells = activeNotationTab === 'bol' ? setBolTextAndCells : activeNotationTab === 'pakhawajBol' ? setPakhawajBolTextAndCells : setMridangamBolTextAndCells;
            const setCursor = activeNotationTab === 'bol' ? setBolCursorPosition : activeNotationTab === 'pakhawajBol' ? setPakhawajBolCursorPosition : setMridangamBolCursorPosition;
            const cursor = activeNotationTab === 'bol' ? bolCursorPosition : activeNotationTab === 'pakhawajBol' ? pakhawajBolCursorPosition : mridangamBolCursorPosition;
            insertIntoInput(inputRef.current, bol, setTextAndCells, setCursor, cursor);
          }}
          onClose={() => setOpenBolMenuId(null)}
        />
      )}
    </div>
  );
};

const BolPopupMenu: React.FC<{
  openBolMenuId: string | null;
  bolMenuPos: { top: number; left: number } | null;
  pakhavajBolGroups: any[];
  tablaBolGroups: any[];
  mridangamBolGroups: any[];
  customBolByInstrument: any;
  bolLanguage: 'en' | 'hi';
  onSelect: (bol: string) => void;
  onClose: () => void;
}> = ({ openBolMenuId, bolMenuPos, pakhavajBolGroups, tablaBolGroups, mridangamBolGroups, customBolByInstrument, bolLanguage, onSelect, onClose }) => {
  const group = 
    pakhavajBolGroups.find(g => g.id === openBolMenuId) || 
    tablaBolGroups.find(g => g.id === openBolMenuId) ||
    mridangamBolGroups.find(g => g.id === openBolMenuId) ||
    customBolByInstrument.pakhawaj.find((c: any) => c.id === openBolMenuId) ||
    customBolByInstrument.tabla.find((c: any) => c.id === openBolMenuId) ||
    customBolByInstrument.mridangam.find((c: any) => c.id === openBolMenuId);

  if (!group) return null;

  const mainBolObj = group.mainBol ?? { en: group.label || '', hi: '' };
  const additional = group.additionalBols || [];
  const allBols = [mainBolObj, ...additional];

  return (
    <div
      id="bol-popup-menu"
      className="bol-popup-menu"
      style={{
        top: bolMenuPos?.top,
        left: bolMenuPos?.left,
      }}
    >
      {allBols.map((bol, idx) => (
        <button
          key={idx}
          className="mini-menu-btn"
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onSelect(bol[bolLanguage] || bol.en);
            onClose();
          }}
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onSelect(bol[bolLanguage] || bol.en);
            onClose();
          }}
        >
          {bol[bolLanguage] || bol.en}
        </button>
      ))}
    </div>
  );
};

export default AddNotationNewv2;

