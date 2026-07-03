import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { StudentUser } from '../types/user';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import './NewExerciseModal.css';
import {
    generatePatternsFromSwarDynamic,
    patternsToNoteRowsWithSections,
    type PatternRowWithSection
} from '../utils/raagPatternPractice';
import { generateAutoPatterns } from '../utils/AutoPatternGeneration';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { parsePercussionBolInput } from '../utils/PercussionBolParser';
import { parseStrokeMusicInput } from '../utils/StrokeMusicParser';
import { parseLyricsMusicInput } from '../utils/LyricsMusicParser';
import { parseNestedMusicInput } from '../utils/NestedMusicParser';
import { isBolVisible } from '../utils/bolVisibilityPrefs';
import { useAuth } from '../contexts/AuthContext';
import { getCustomBolButtons, setCustomBolButtons, type CustomBolButton } from '../services/bolCustomButtonsService';
import { handleFileUploadCloudinaryOnly } from '../services/mediaUploadService';
import { MdClose, MdChevronRight } from 'react-icons/md';
import BolManageModal, { type BolGroupForManage } from './BolManageModal';
import { TABLA_BOL_GROUPS, PAKHAVAJ_BOL_GROUPS, MRIDANGAM_BOL_GROUPS } from '../utils/bolConstants';
import { getInstructorExerciseCollections, getExerciseCollection, type ExerciseCollectionData } from '../services/exerciseCollectionService';
import SkeletonLoader from './SkeletonLoader';

const capitalizeFirstLetter = (s: string) => {
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
};

const renderBolText = (raw: string) => {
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

interface NewExerciseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (exercise: any) => void;
    mode: 'different' | 'anchored';
    editExercise?: any;
    anchorPattern?: string[];
    anchorBeatsBreakdown?: string;
    instructorId?: string;
    currentCollectionId?: string;
    category?: 'exercises' | 'laya' | 'tihai';
}

const DEFAULT_NOTES_PER_ROW = 8;
const MIN_BEATS = 1;
const MAX_BEATS = 24;

function getNotesPerRow(beatsPerCycle: string): number {
    return Math.max(MIN_BEATS, Math.min(MAX_BEATS, parseInt(beatsPerCycle, 10) || DEFAULT_NOTES_PER_ROW));
}

function buildGridColumns(numCols: number, separatorIndices: Set<number>): string {
    const cols: string[] = [];
    for (let i = 0; i < numCols; i++) {
        cols.push('minmax(36px, 48px)');
        if (separatorIndices.has(i)) cols.push('auto');
    }
    return cols.join(' ');
}

function convertNotesToRows(notes: string[], beatsPerCycle: string): string[][] {
    const n = getNotesPerRow(beatsPerCycle);
    if (!notes || notes.length === 0) {
        return [Array(n).fill('')];
    }
    const rows: string[][] = [];
    for (let i = 0; i < notes.length; i += n) {
        const slice = notes.slice(i, i + n);
        while (slice.length < n) {
            slice.push('');
        }
        rows.push(slice);
    }
    if (rows.length === 0) {
        return [Array(n).fill('')];
    }
    return rows;
}

function convertParsedCellsToRows(cells: { beatIndex: number, data: any[] }[], beatsPerCycle: string): string[][] {
    const n = getNotesPerRow(beatsPerCycle);
    const flat: string[] = [];

    cells.forEach(cell => {
        const idx = cell.beatIndex - 1;
        // Function to reconstruct text from parsed data
        const flattenData = (data: any[]): string => {
            return data.map(item => {
                if (typeof item === 'string') return item;
                if (item.type && item.type.startsWith('/')) {
                    const span = item.type.substring(1);
                    return `/${span} (${flattenData(item.content)})`;
                }
                if (item.type === '(') {
                    return `(${flattenData(item.content)})`;
                }
                return '';
            }).join(' ');
        };

        flat[idx] = flattenData(cell.data).trim();
    });

    const rows: string[][] = [];
    for (let i = 0; i < flat.length || i < n; i += n) {
        const slice = Array(n).fill('');
        for (let j = 0; j < n; j++) {
            if (flat[i + j]) slice[j] = flat[i + j];
        }
        rows.push(slice);
    }
    return rows.length === 0 ? [Array(n).fill('')] : rows;
}

const getBreakdownIndices = (breakdownStr: string): Set<number> => {
    const indices = new Set<number>();
    if (!breakdownStr) return indices;
    const parts = breakdownStr.split(/[/,]/);
    let currentPos = 0;
    for (let i = 0; i < parts.length - 1; i++) {
        const val = parseInt(parts[i].trim(), 10);
        if (!isNaN(val)) {
            currentPos += val;
            indices.add(currentPos - 1);
        }
    }
    return indices;
};

const NewExerciseModal: React.FC<NewExerciseModalProps> = ({ isOpen, onClose, onSave, mode, editExercise, anchorPattern, anchorBeatsBreakdown, instructorId, 
    currentCollectionId,
    category = 'exercises'
}: NewExerciseModalProps) => {
    const { t } = useTranslation();
    if (!isOpen) return null;

    const [beatsPerCycle, setBeatsPerCycle] = useState(editExercise?.beatsPerCycle || anchorBeatsBreakdown?.split('/').reduce((a: number, b: string) => a + parseInt(b, 10), 0)?.toString() || '8');
    const [beatsBreakdown, setBeatsBreakdown] = useState(editExercise?.beatsBreakdown || '');
    const [targetCollectionId, setTargetCollectionId] = useState(currentCollectionId || '');
    const [collections, setCollections] = useState<ExerciseCollectionData[]>([]);
    const [loadingCollections, setLoadingCollections] = useState(false);
    const { notationSystem, musicSubStyleTypes, userProfile, preferences } = useUserPreferences();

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

    type SwarOctaveMode = 'lower' | 'normal' | 'higher';
    const [swarOctaveMode, setSwarOctaveMode] = useState<SwarOctaveMode>('normal');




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

    const showStrokeOption = isMelody && isHindustani;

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

    const visibleTabs = useMemo(() => {
        const tabs: Array<'swar' | 'stroke' | 'bol' | 'pakhawajBol' | 'mridangamBol' | 'finger' | 'lyrics' | 'layakari'> = [];

        tabs.push('swar');
        if (isAuthorizedForLayakari) tabs.push('layakari');

        const styles = musicSubStyleTypes?.map(s => s.toLowerCase()) || [];
        const isAdmin = userProfile?.accountType === 'SuperAdmin';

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
    }, [musicSubStyleTypes, userProfile?.accountType, isPercussion, isSitar, isSarod, isFlute, isAuthorizedForLayakari, isRudraVeena, showStrokeOption, isHindustani, isCarnatic, isDhrupad, isVocal, isMelody, preferences]);

    const [hasStroke, setHasStroke] = useState(false);
    const [hasFinger, setHasFinger] = useState(false);

    const [noteRows, setNoteRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [strokeRows, setStrokeRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [bolRows, setBolRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [pakhawajBolRows, setPakhawajBolRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [mridangamBolRows, setMridangamBolRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [lyricsRows, setLyricsRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [fingerRows, setFingerRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [layakariRows, setLayakariRows] = useState<string[][]>([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
    const [noteText, setNoteText] = useState('');
    const [strokeText, setStrokeText] = useState('');
    const [bolText, setBolText] = useState('');
    const [pakhawajBolText, setPakhawajBolText] = useState('');
    const [mridangamBolText, setMridangamBolText] = useState('');
    const [lyricsText, setLyricsText] = useState('');
    const [fingerText, setFingerText] = useState('');
    const [layakariText, setLayakariText] = useState('');

    const [activeTab, setActiveTab] = useState<'swar' | 'bol' | 'pakhawajBol' | 'mridangamBol' | 'stroke' | 'finger' | 'lyrics' | 'layakari'>(visibleTabs[0] || 'swar');

    useEffect(() => {
        if (visibleTabs.length > 0) {
            setActiveTab(visibleTabs[0]);
        }
    }, [visibleTabs[0]]);
    const [cursorPosition, setCursorPosition] = useState<number>(0);
    const [strokeCursorPosition, setStrokeCursorPosition] = useState<number>(0);
    const [bolCursorPosition, setBolCursorPosition] = useState<number>(0);
    const [pakhawajBolCursorPosition, setPakhawajBolCursorPosition] = useState<number>(0);
    const [mridangamBolCursorPosition, setMridangamBolCursorPosition] = useState<number>(0);
    const [lyricsCursorPosition, setLyricsCursorPosition] = useState<number>(0);
    const [fingerCursorPosition, setFingerCursorPosition] = useState<number>(0);
    const [layakariCursorPosition, setLayakariCursorPosition] = useState<number>(0);

    const noteTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
    const strokeTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
    const bolTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
    const pakhawajBolTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
    const mridangamBolTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
    const lyricsTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
    const fingerTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
    const layakariTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);

    const overlayRef = useRef<HTMLDivElement>(null);
    const strokeOverlayRef = useRef<HTMLDivElement>(null);
    const bolOverlayRef = useRef<HTMLDivElement>(null);
    const pakhawajBolOverlayRef = useRef<HTMLDivElement>(null);
    const mridangamBolOverlayRef = useRef<HTMLDivElement>(null);
    const lyricsOverlayRef = useRef<HTMLDivElement>(null);
    const fingerOverlayRef = useRef<HTMLDivElement>(null);
    const layakariOverlayRef = useRef<HTMLDivElement>(null);

    const [originalNoteRows, setOriginalNoteRows] = useState<string[][]>([]);
    const [noteRowsWithSections, setNoteRowsWithSections] = useState<PatternRowWithSection[]>([]);
    const [autoGenerate, setAutoGenerate] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [focusedCell, setFocusedCell] = useState<{ row: number; col: number; type: 'swar' | 'stroke' | 'bol' | 'pakhawajBol' | 'mridangamBol' | 'finger' | 'layakari' } | null>(null);

    const pakhavajBolGroups = useMemo(() => PAKHAVAJ_BOL_GROUPS, []);
    const mridangamBolGroups = useMemo(() => MRIDANGAM_BOL_GROUPS, []);
    const tablaBolGroups = useMemo(() => TABLA_BOL_GROUPS, []);
    const [openBolMenuId, setOpenBolMenuId] = useState<string | null>(null);
    const [bolMenuPos, setBolMenuPos] = useState<{ top: number; left: number } | null>(null);
    const [bolManageModalInstrument, setBolManageModalInstrument] = useState<'tabla' | 'pakhawaj' | 'mridangam' | null>(null);
    const [bolPrefsVersion, setBolPrefsVersion] = useState(0);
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

    const layakariPills = useMemo(() => {
        const pills = Array.from({ length: 16 }, (_, i) => ({
            label: (i + 1).toString(),
            insert: (i + 1).toString() + ' ',
        }));
        pills.push({ label: 'dot', insert: '. ' });
        return pills;
    }, []);

    const { currentUser } = useAuth();
    const [revealedBolGroupId, setRevealedBolGroupId] = useState<string | null>(null);
    const [customBolByInstrument, setCustomBolByInstrument] = useState<Record<'tabla' | 'pakhawaj' | 'mridangam', CustomBolButton[]>>({
        tabla: [], pakhawaj: [], mridangam: [],
    });
    const [bolLanguage, setBolLanguage] = useState<'en' | 'hi'>('en');
    const bolGroupTimerRef = useRef<any>(null);
    const bolGroupRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

    const handleBolStart = (groupId: string, options: string[]) => {
        if (options.length <= 1) return;
        if (bolGroupTimerRef.current) clearTimeout(bolGroupTimerRef.current);
        bolGroupTimerRef.current = setTimeout(() => {
            const el = bolGroupRefs.current[groupId];
            if (el) {
                const rect = el.getBoundingClientRect();
                setBolMenuPos({
                    top: rect.top - 58,
                    left: rect.left,
                });
                setOpenBolMenuId(groupId);
            }
        }, 400);
    };

    const handleBolEnd = () => {
        if (bolGroupTimerRef.current) {
            clearTimeout(bolGroupTimerRef.current);
            bolGroupTimerRef.current = null;
        }
    };

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent | TouchEvent) => {
            if (openBolMenuId) {
                const menuEl = document.getElementById('bol-popup-menu');
                const isClickOnGroupButton = (e.target as HTMLElement)?.closest('.bol-group-wrapper');
                if (menuEl && !menuEl.contains(e.target as Node) && !isClickOnGroupButton) {
                    setOpenBolMenuId(null);
                }
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, [openBolMenuId]);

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

    const [generationError, setGenerationError] = useState('');
    const modalNavRef = useRef<HTMLDivElement>(null);
    const [showRightArrow, setShowRightArrow] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            if (modalNavRef.current) {
                const { scrollLeft, scrollWidth, clientWidth } = modalNavRef.current;
                setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 5);
            }
        };

        const currentNav = modalNavRef.current;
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


    const notesPerRow = getNotesPerRow(beatsPerCycle);

    const activeBeatIndex = useMemo(() => {
        let text = '';
        let pos = 0;
        if (activeTab === 'swar') {
            text = noteText;
            pos = cursorPosition;
        } else if (activeTab === 'stroke') {
            text = strokeText;
            pos = strokeCursorPosition;
        } else if (activeTab === 'bol') {
            text = bolText;
            pos = bolCursorPosition;
        } else if (activeTab === 'pakhawajBol') {
            text = pakhawajBolText;
            pos = pakhawajBolCursorPosition;
        } else if (activeTab === 'mridangamBol') {
            text = mridangamBolText;
            pos = mridangamBolCursorPosition;
        } else if (activeTab === 'finger') {
            text = fingerText;
            pos = fingerCursorPosition;
        } else if (activeTab === 'layakari') {
            text = layakariText;
            pos = layakariCursorPosition;
        }

        if (!text && pos === 0) return 0;
        const beforeCursor = text.substring(0, pos);
        return (beforeCursor.match(/,/g) || []).length;
    }, [activeTab, noteText, cursorPosition, strokeText, strokeCursorPosition, bolText, bolCursorPosition, pakhawajBolText, pakhawajBolCursorPosition, mridangamBolText, mridangamBolCursorPosition, fingerText, fingerCursorPosition]);



    const isEditMode = !!editExercise;

    useEffect(() => {
        if (isOpen && editExercise) {
            if (editExercise.beatsPerCycle) {
                setBeatsPerCycle(editExercise.beatsPerCycle);
            }
            if (editExercise.beatsBreakdown) {
                setBeatsBreakdown(editExercise.beatsBreakdown);
            }
            if (editExercise.hasStroke !== undefined) {
                setHasStroke(editExercise.hasStroke);
            }
            if (editExercise.hasFinger !== undefined) {
                setHasFinger(editExercise.hasFinger);
            }
            if (editExercise.autoGenerate !== undefined) {
                setAutoGenerate(editExercise.autoGenerate);
            }
            const notes = editExercise.notes || [];
            const currentBeats = editExercise.beatsPerCycle || '8';
            const rows = convertNotesToRows(notes, currentBeats);
            setNoteRows(rows);
            // Trim trailing empty notes for cleaner text display
            const trimmedNotes = [...notes];
            while (trimmedNotes.length > 0 && !trimmedNotes[trimmedNotes.length - 1]?.trim()) {
                trimmedNotes.pop();
            }
            const nText = trimmedNotes.join(', ');
            setNoteText(nText);
            setCursorPosition(nText.length);

            const strokeNotes = editExercise.strokeNotes || [];
            if (strokeNotes.length > 0) {
                setStrokeRows(convertNotesToRows(strokeNotes, currentBeats));
                const trimmed = [...strokeNotes];
                while (trimmed.length > 0 && !trimmed[trimmed.length - 1]?.trim()) {
                    trimmed.pop();
                }
                const sText = trimmed.join(', ');
                setStrokeText(sText);
                setStrokeCursorPosition(sText.length);
            } else {
                const n = getNotesPerRow(currentBeats);
                setStrokeRows([Array(n).fill('')]);
                setStrokeText('');
            }

            const bolNotes = editExercise.bolNotes || [];
            if (bolNotes.length > 0) {
                setBolRows(convertNotesToRows(bolNotes, currentBeats));
                const trimmed = [...bolNotes];
                while (trimmed.length > 0 && !trimmed[trimmed.length - 1]?.trim()) {
                    trimmed.pop();
                }
                const bText = trimmed.join(', ');
                setBolText(bText);
                setBolCursorPosition(bText.length);
            }
            const pakhawajBolNotes = editExercise.pakhawajBolNotes || [];
            if (pakhawajBolNotes.length > 0) {
                setPakhawajBolRows(convertNotesToRows(pakhawajBolNotes, currentBeats));
                const trimmed = [...pakhawajBolNotes];
                while (trimmed.length > 0 && !trimmed[trimmed.length - 1]?.trim()) {
                    trimmed.pop();
                }
                const pText = trimmed.join(', ');
                setPakhawajBolText(pText);
                setPakhawajBolCursorPosition(pText.length);
            } else {
                const n = getNotesPerRow(currentBeats);
                setBolRows([Array(n).fill('')]);
                setBolText('');
            }

            const mridangamBolNotes = editExercise.mridangamBolNotes || [];
            if (mridangamBolNotes.length > 0) {
                setMridangamBolRows(convertNotesToRows(mridangamBolNotes, currentBeats));
                const trimmed = [...mridangamBolNotes];
                while (trimmed.length > 0 && !trimmed[trimmed.length - 1]?.trim()) {
                    trimmed.pop();
                }
                const mText = trimmed.join(', ');
                setMridangamBolText(mText);
                setMridangamBolCursorPosition(mText.length);
            } else {
                const n = getNotesPerRow(currentBeats);
                setMridangamBolRows([Array(n).fill('')]);
                setMridangamBolText('');
            }

            const lyricsNotes = editExercise.lyricsNotes || [];
            if (lyricsNotes.length > 0) {
                setLyricsRows(convertNotesToRows(lyricsNotes, currentBeats));
                const trimmed = [...lyricsNotes];
                while (trimmed.length > 0 && !trimmed[trimmed.length - 1]?.trim()) {
                    trimmed.pop();
                }
                const lText = trimmed.join(', ');
                setLyricsText(lText);
                setLyricsCursorPosition(lText.length);
            } else {
                const n = getNotesPerRow(currentBeats);
                setLyricsRows([Array(n).fill('')]);
                setLyricsText('');
            }

            const fingerNotes = editExercise.fingerNotes || [];
            if (fingerNotes.length > 0) {
                setFingerRows(convertNotesToRows(fingerNotes, currentBeats));
                const trimmed = [...fingerNotes];
                while (trimmed.length > 0 && !trimmed[trimmed.length - 1]?.trim()) {
                    trimmed.pop();
                }
                const fText = trimmed.join(', ');
                setFingerText(fText);
                setFingerCursorPosition(fText.length);
            } else {
                const n = getNotesPerRow(currentBeats);
                setFingerRows([Array(n).fill('')]);
                setFingerText('');
            }

            const layakariNotes = editExercise.layakariNotes || [];
            if (layakariNotes.length > 0) {
                setLayakariRows(convertNotesToRows(layakariNotes, currentBeats));
                const trimmed = [...layakariNotes];
                while (trimmed.length > 0 && !trimmed[trimmed.length - 1]?.trim()) {
                    trimmed.pop();
                }
                const lyText = trimmed.join(', ');
                setLayakariText(lyText);
                setLayakariCursorPosition(lyText.length);
            } else {
                const n = getNotesPerRow(currentBeats);
                setLayakariRows([Array(n).fill('')]);
                setLayakariText('');
            }

            const generatedNotes: string[] = editExercise.generatedNotes || [];
            const genSections: ('arohan' | 'avarohan')[] = editExercise.noteSections || [];
            const beatsNum = Math.max(1, parseInt(currentBeats, 10) || 8);
            if (generatedNotes.length > 0 && genSections.length > 0) {
                const genRows: { row: string[]; section: 'arohan' | 'avarohan' }[] = [];
                const sectionFactor = genSections.length > 0 ? generatedNotes.length / genSections.length : beatsNum;
                for (let r = 0; r < generatedNotes.length; r += beatsNum) {
                    const rowNotes = generatedNotes.slice(r, r + beatsNum);
                    const sectionIndex = Math.min(genSections.length - 1, Math.floor(r / sectionFactor));
                    const section = genSections[sectionIndex] ?? 'arohan';
                    genRows.push({ row: rowNotes, section });
                }
                setNoteRowsWithSections(genRows);
            } else {
                setNoteRowsWithSections([]);
            }
        } else if (isOpen && !editExercise) {
            if (mode === 'anchored' && anchorPattern && anchorPattern.length > 0) {
                setBeatsPerCycle(anchorPattern.length.toString());
                const rows = convertNotesToRows(anchorPattern, anchorPattern.length.toString());
                setNoteRows(rows);
                const nText = anchorPattern.filter(n => n.trim().length > 0).join(', ');
                setNoteText(nText);
                setCursorPosition(nText.length);

                const n = anchorPattern.length;
                setStrokeRows([Array(n).fill('')]);
                setBolRows([Array(n).fill('')]);
                setMridangamBolRows([Array(n).fill('')]);
                setLyricsRows([Array(n).fill('')]);
                setBeatsBreakdown(anchorBeatsBreakdown || '');
                setAutoGenerate(true);
            } else {
                setBeatsPerCycle('8');
                setBeatsBreakdown('');
                setNoteRows([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
                setStrokeRows([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
                setBolRows([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
                setPakhawajBolRows([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
                setMridangamBolRows([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
                setLyricsRows([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
                setFingerRows([Array(DEFAULT_NOTES_PER_ROW).fill('')]);
                setAutoGenerate(false);
            }
            setHasStroke(false);
            setHasFinger(false);
            setNoteText('');
            setStrokeText('');
            setBolText('');
            setPakhawajBolText('');
            setMridangamBolText('');
            setFingerText('');
            setOriginalNoteRows([]);
            setNoteRowsWithSections([]);
            setGenerationError('');
            setActiveTab(visibleTabs[0] || 'swar');
            setCursorPosition(0);
            setStrokeCursorPosition(0);
            setBolCursorPosition(0);
            setPakhawajBolCursorPosition(0);
            setMridangamBolCursorPosition(0);
            setFingerCursorPosition(0);
        }

    }, [isOpen, editExercise, mode, anchorPattern, anchorBeatsBreakdown]);

    useEffect(() => {
        if (isOpen && instructorId) {
            setLoadingCollections(true);
            getInstructorExerciseCollections(instructorId)
                .then(async (fetchedCols) => {
                    let filtered = fetchedCols.filter(c => (c.category || 'exercises') === category);
                    
                    if (currentCollectionId && !filtered.some(c => c.id === currentCollectionId)) {
                        try {
                            const currentCol = await getExerciseCollection(currentCollectionId);
                            if (currentCol) {
                                filtered = [currentCol, ...filtered];
                            }
                        } catch (e) {
                            console.error('Error fetching current collection:', e);
                        }
                    }
                    
                    setCollections(filtered);
                })
                .catch(err => console.error('Error loading collections:', err))
                .finally(() => setLoadingCollections(false));
        }
    }, [isOpen, instructorId, category, currentCollectionId]);

    useEffect(() => {
        if (isOpen && currentCollectionId) {
            setTargetCollectionId(currentCollectionId);
        }
    }, [isOpen, currentCollectionId]);

    if (!isOpen) return null;

    const handleBeatsPerCycleChange = (value: string) => {
        setBeatsPerCycle(value);
        setGenerationError('');
        if (noteRowsWithSections.length > 0) {
            setNoteRowsWithSections([]);
        }
        const n = getNotesPerRow(value);
        setNoteRows(prev => prev.map(row => {
            if (n <= row.length) return row.slice(0, n);
            return [...row, ...Array(n - row.length).fill('')];
        }));
        setStrokeRows(prev => prev.map(row => {
            if (n <= row.length) return row.slice(0, n);
            return [...row, ...Array(n - row.length).fill('')];
        }));
        setBolRows(prev => prev.map(row => {
            if (n <= row.length) return row.slice(0, n);
            return [...row, ...Array(n - row.length).fill('')];
        }));
        setPakhawajBolRows(prev => prev.map(row => {
            if (n <= row.length) return row.slice(0, n);
            return [...row, ...Array(n - row.length).fill('')];
        }));
        setMridangamBolRows(prev => prev.map(row => {
            if (n <= row.length) return row.slice(0, n);
            return [...row, ...Array(n - row.length).fill('')];
        }));
        setLyricsRows(prev => prev.map(row => {
            if (n <= row.length) return row.slice(0, n);
            return [...row, ...Array(n - row.length).fill('')];
        }));
        setFingerRows(prev => prev.map(row => {
            if (n <= row.length) return row.slice(0, n);
            return [...row, ...Array(n - row.length).fill('')];
        }));
    };

    const handleAddRow = () => {
        setNoteRows(prev => [...prev, Array(notesPerRow).fill('')]);
        setStrokeRows(prev => [...prev, Array(notesPerRow).fill('')]);
        setBolRows(prev => [...prev, Array(notesPerRow).fill('')]);
        setPakhawajBolRows(prev => [...prev, Array(notesPerRow).fill('')]);
        setMridangamBolRows(prev => [...prev, Array(notesPerRow).fill('')]);
        setLyricsRows(prev => [...prev, Array(notesPerRow).fill('')]);
        setFingerRows(prev => [...prev, Array(notesPerRow).fill('')]);
        if (noteRowsWithSections.length > 0) {
            setNoteRowsWithSections([]);
        }
    };

    const handleNoteTextChange = (text: string) => {
        setNoteText(text);
        if (noteTextareaRef.current) {
            setCursorPosition(noteTextareaRef.current.selectionStart ?? text.length);
        }
        try {
            const cells = parseNestedMusicInput(text);
            const rows = convertParsedCellsToRows(cells, beatsPerCycle);
            setNoteRows(rows);
        } catch (e) {
            // Fallback to simple split if parser fails
            const parts = text.split(',').map(s => s.trim());
            const rows = convertNotesToRows(parts, beatsPerCycle);
            setNoteRows(rows);
        }
    };

    const handleStrokeTextChange = (text: string) => {
        setStrokeText(text);
        if (strokeTextareaRef.current) {
            setStrokeCursorPosition(strokeTextareaRef.current.selectionStart ?? text.length);
        }
        try {
            const cells = parseStrokeMusicInput(text);
            const rows = convertParsedCellsToRows(cells, beatsPerCycle);
            setStrokeRows(rows);
        } catch (e) {
            const parts = text.split(',').map(s => s.trim());
            const rows = convertNotesToRows(parts, beatsPerCycle);
            setStrokeRows(rows);
        }
    };

    const handleBolTextChange = (text: string) => {
        setBolText(text);
        if (bolTextareaRef.current) {
            setBolCursorPosition(bolTextareaRef.current.selectionStart ?? text.length);
        }
        try {
            const cells = parsePercussionBolInput(text);
            const rows = convertParsedCellsToRows(cells, beatsPerCycle);
            setBolRows(rows);
        } catch (e) {
            const parts = text.split(',').map(s => s.trim());
            const rows = convertNotesToRows(parts, beatsPerCycle);
            setBolRows(rows);
        }
    };

    const handlePakhawajBolTextChange = (text: string) => {
        setPakhawajBolText(text);
        if (pakhawajBolTextareaRef.current) {
            setPakhawajBolCursorPosition(pakhawajBolTextareaRef.current.selectionStart ?? text.length);
        }
        try {
            const cells = parsePercussionBolInput(text);
            const rows = convertParsedCellsToRows(cells, beatsPerCycle);
            setPakhawajBolRows(rows);
        } catch (e) {
            const parts = text.split(',').map(s => s.trim());
            const rows = convertNotesToRows(parts, beatsPerCycle);
            setPakhawajBolRows(rows);
        }
    };

    const handleMridangamBolTextChange = (text: string) => {
        setMridangamBolText(text);
        if (mridangamBolTextareaRef.current) {
            setMridangamBolCursorPosition(mridangamBolTextareaRef.current.selectionStart ?? text.length);
        }
        try {
            const cells = parsePercussionBolInput(text);
            const rows = convertParsedCellsToRows(cells, beatsPerCycle);
            setMridangamBolRows(rows);
        } catch (e) {
            const parts = text.split(',').map(s => s.trim());
            const rows = convertNotesToRows(parts, beatsPerCycle);
            setMridangamBolRows(rows);
        }
    };

    const handleLyricsTextChange = (text: string) => {
        setLyricsText(text);
        if (lyricsTextareaRef.current) {
            setLyricsCursorPosition(lyricsTextareaRef.current.selectionStart ?? text.length);
        }
        try {
            const cells = parseLyricsMusicInput(text);
            const rows = convertParsedCellsToRows(cells, beatsPerCycle);
            setLyricsRows(rows);
        } catch (e) {
            const parts = text.split(',').map(s => s.trim());
            const rows = convertNotesToRows(parts, beatsPerCycle);
            setLyricsRows(rows);
        }
    };

    const handleFingerTextChange = (text: string) => {
        setFingerText(text);
        if (fingerTextareaRef.current) {
            setFingerCursorPosition(fingerTextareaRef.current.selectionStart ?? text.length);
        }
        const parts = text.split(',').map(s => s.trim());
        const rows = convertNotesToRows(parts, beatsPerCycle);
        setFingerRows(rows);
    };

    const handleNoteCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        if (mode === 'anchored' && anchorPattern?.[cellIndex]?.trim()) return;
        const uppercased = value.toUpperCase();
        const nextRows = noteRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = uppercased;
        setNoteRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setNoteText(flat.map(n => n || ' ').join(', '));

        if (noteRowsWithSections.length > 0) {
            setNoteRowsWithSections([]);
            setOriginalNoteRows([]);
        }
        if (generationError) {
            setGenerationError('');
        }
    };

    const handleStrokeCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        const nextRows = strokeRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = value;
        setStrokeRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setStrokeText(flat.map(n => n || ' ').join(', '));
    };

    const handleBolCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        const nextRows = bolRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = value;
        setBolRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setBolText(flat.map(n => n || ' ').join(', '));
    };

    const handlePakhawajBolCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        const nextRows = pakhawajBolRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = value;
        setPakhawajBolRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setPakhawajBolText(flat.map(n => n || ' ').join(', '));
    };

    const handleMridangamBolCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        const nextRows = mridangamBolRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = value;
        setMridangamBolRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setMridangamBolText(flat.map(n => n || ' ').join(', '));
    };

    const handleLyricsCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        const nextRows = lyricsRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = value;
        setLyricsRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setLyricsText(flat.map(n => n || ' ').join(', '));
    };

    const handleFingerCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        const nextRows = fingerRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = value;
        setFingerRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setFingerText(flat.map(n => n || ' ').join(', '));
    };

    const handleLayakariTextChange = (text: string) => {
        setLayakariText(text);
        if (layakariTextareaRef.current) {
            setLayakariCursorPosition(layakariTextareaRef.current.selectionStart ?? text.length);
        }
        try {
            const cells = parsePercussionBolInput(text);
            const rows = convertParsedCellsToRows(cells, beatsPerCycle);
            setLayakariRows(rows);
        } catch (e) {
            const parts = text.split(',').map(s => s.trim());
            const rows = convertNotesToRows(parts, beatsPerCycle);
            setLayakariRows(rows);
        }
    };

    const handleLayakariCellChange = (rowIndex: number, cellIndex: number, value: string) => {
        const nextRows = layakariRows.map(r => [...r]);
        nextRows[rowIndex][cellIndex] = value;
        setLayakariRows(nextRows);
        const flat = nextRows.flat();
        while (flat.length > 0 && !flat[flat.length - 1]?.trim()) {
            flat.pop();
        }
        setLayakariText(flat.map(n => n || ' ').join(', '));
    };

    const deleteInInput = (
        el: HTMLInputElement | HTMLTextAreaElement | null,
        setText: (next: string) => void,
        setCursor: (pos: number) => void,
    ) => {
        if (!el) return;
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? el.value.length;
        if (start !== end) {
            const next = el.value.slice(0, start) + el.value.slice(end);
            setText(next);
            requestAnimationFrame(() => {
                el.focus();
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
        requestAnimationFrame(() => {
            el.focus();
            try {
                el.setSelectionRange(start - 1, start - 1);
            } catch { }
            setCursor(start - 1);
        });
    };

    const moveCursorInInput = (
        el: HTMLInputElement | HTMLTextAreaElement | null,
        delta: number,
        setCursor: (pos: number) => void,
    ) => {
        if (!el) return;
        const pos = el.selectionStart ?? el.value.length;
        const nextPos = Math.max(0, Math.min(pos + delta, el.value.length));
        requestAnimationFrame(() => {
            el.focus();
            try {
                el.setSelectionRange(nextPos, nextPos);
            } catch { }
            setCursor(nextPos);
        });
    };

    const isBhatkhandeStyle = notationSystem === 'hindustani_bhatkhande' || notationSystem === 'paluskar';
    const TEEVRA_OVERLINE = '\u030D';

    const getSwarTokenListForMode = (mode: 'lower' | 'normal' | 'higher'): string[] => {
        if (mode === 'lower') {
            return ['..S', '.r', '.R', '.g', '.G', '.M', '.M’', '.P', '.d', '.D', '.n', '.N', 'S'];
        }
        if (mode === 'higher') {
            return ['S.', 'r.', 'R.', 'g.', 'G.', 'M.', 'M’.', 'P.', 'd.', 'D.', 'n.', 'N.', 'S..'];
        }
        return ['S', 'r', 'R', 'g', 'G', 'M', 'M’', 'P', 'd', 'D', 'n', 'N', 'S.'];
    };

    const swarTokensForLayout = React.useMemo(() => {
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
    }, [swarOctaveMode, isBhatkhandeStyle]);


    const parseSwarToken = (token: string): { baseNote: string; octaveType: 'lower' | 'higher' | 'double-lower' | 'double-higher' | 'normal' } => {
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

        if (octaveType === 'lower' || octaveType === 'double-lower') {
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
                            bottom: isKomalNote && isBhatkhandeStyle ? '-6px' : '-1px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            fontSize: '1.2em',
                            lineHeight: '1',
                            fontWeight: 'bold',
                            color: '#2d2d2d',
                        }}
                    >
                        {octaveType === 'double-lower' ? '..' : '.'}
                    </span>
                </span>
            );
        }

        if (octaveType === 'higher' || octaveType === 'double-higher') {
            return (
                <span className="swar-button-content swar-button-higher" style={{ position: 'relative', display: 'inline-block' }}>
                    <span
                        className="swar-octave-dot-higher"
                        style={{
                            position: 'absolute',
                            top: isBhatkhandeStyle && isTeevraM ? '-7px' : '-4px',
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
                </span>
            );
        }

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

    const navigationPills = React.useMemo(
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


    const insertAtCursor = (text: string) => {
        let el: HTMLTextAreaElement | null = null;
        let currentText = '';
        let setTextFn: (t: string) => void = () => { };
        let setCursorFn: (p: number) => void = () => { };

        if (activeTab === 'swar') {
            el = noteTextareaRef.current;
            currentText = noteText;
            setTextFn = handleNoteTextChange;
            setCursorFn = setCursorPosition;
        } else if (activeTab === 'stroke') {
            el = strokeTextareaRef.current;
            currentText = strokeText;
            setTextFn = handleStrokeTextChange;
            setCursorFn = setStrokeCursorPosition;
        } else if (activeTab === 'bol') {
            el = bolTextareaRef.current;
            currentText = bolText;
            setTextFn = handleBolTextChange;
            setCursorFn = setBolCursorPosition;
        } else if (activeTab === 'pakhawajBol') {
            el = pakhawajBolTextareaRef.current;
            currentText = pakhawajBolText;
            setTextFn = handlePakhawajBolTextChange;
            setCursorFn = setPakhawajBolCursorPosition;
        } else if (activeTab === 'mridangamBol') {
            el = mridangamBolTextareaRef.current;
            currentText = mridangamBolText;
            setTextFn = handleMridangamBolTextChange;
            setCursorFn = setMridangamBolCursorPosition;
        } else if (activeTab === 'finger') {
            el = fingerTextareaRef.current;
            currentText = fingerText;
            setTextFn = handleFingerTextChange;
            setCursorFn = setFingerCursorPosition;
        } else if (activeTab === 'layakari') {
            el = layakariTextareaRef.current;
            currentText = layakariText;
            setTextFn = handleLayakariTextChange;
            setCursorFn = setLayakariCursorPosition;
        }

        if (!el) {
            if (focusedCell) {
                if (focusedCell.type === 'swar') {
                    handleNoteCellChange(focusedCell.row, focusedCell.col, text.trim());
                } else if (focusedCell.type === 'stroke') {
                    handleStrokeCellChange(focusedCell.row, focusedCell.col, text.trim());
                } else if (focusedCell.type === 'bol') {
                    handleBolCellChange(focusedCell.row, focusedCell.col, text.trim());
                } else if (focusedCell.type === 'pakhawajBol') {
                    handlePakhawajBolCellChange(focusedCell.row, focusedCell.col, text.trim());
                } else if (focusedCell.type === 'mridangamBol') {
                    handleMridangamBolCellChange(focusedCell.row, focusedCell.col, text.trim());
                } else if (focusedCell.type === 'finger') {
                    handleFingerCellChange(focusedCell.row, focusedCell.col, text.trim());
                } else if (focusedCell.type === 'layakari') {
                    handleLayakariCellChange(focusedCell.row, focusedCell.col, text.trim());
                }
            }
            return;
        }

        const start = el.selectionStart ?? currentText.length;
        const end = el.selectionEnd ?? currentText.length;
        const next = currentText.slice(0, start) + text + currentText.slice(end);
        const nextCursor = start + text.length;

        setTextFn(next);
        requestAnimationFrame(() => {
            if (el) {
                el.focus();
                el.setSelectionRange(nextCursor, nextCursor);
                setCursorFn(nextCursor);
            }
        });
    };


    const handleAutoGenerate = () => {
        if (isGenerating) {
            return;
        }

        const currentNoteRowsFlat = noteRows.flat();
        const beats = parseInt(beatsPerCycle, 10);
        if (isNaN(beats) || beats < 1) {
            setGenerationError(`Please enter a valid number of beats. Current value: "${beatsPerCycle}"`);
            return;
        }

        setOriginalNoteRows(noteRows.map(r => [...r]));
        setIsGenerating(true);
        setGenerationError('');

        window.setTimeout(() => {
            try {
                let generatedRowsWithSections: PatternRowWithSection[] = [];

                if (mode === 'anchored' && anchorPattern && anchorPattern.length > 0) {
                    const dynamicIndices: number[] = [];
                    anchorPattern.forEach((note, idx) => {
                        if (note.trim().length === 0) {
                            dynamicIndices.push(idx);
                        }
                    });

                    if (dynamicIndices.length < 2) {
                        setGenerationError('Please ensure there are at least 2 dynamic (empty) slots in the anchor pattern to generate a pattern.');
                        setIsGenerating(false);
                        return;
                    }

                    const dynamicNotes = dynamicIndices.map(idx => currentNoteRowsFlat[idx]).filter(n => n?.trim().length > 0);

                    if (dynamicNotes.length < 2) {
                        setGenerationError('Please fill at least 2 dynamic slots with notes to generate a pattern.');
                        setIsGenerating(false);
                        return;
                    }

                    const dynamicGenerated = generateAutoPatterns(dynamicNotes, dynamicIndices.length);

                    generatedRowsWithSections = dynamicGenerated.map(genItem => {
                        const fullRow = [...anchorPattern];
                        genItem.row.forEach((genNote, i) => {
                            if (i < dynamicIndices.length) {
                                fullRow[dynamicIndices[i]] = genNote;
                            }
                        });
                        return {
                            row: fullRow,
                            section: genItem.section
                        };
                    });
                } else {
                    const swaras = currentNoteRowsFlat.filter(note => note.trim().length > 0);
                    if (swaras.length < 2) {
                        setGenerationError('Please enter at least 2 swars/notes to generate a pattern.');
                        setIsGenerating(false);
                        return;
                    }
                    generatedRowsWithSections = generateAutoPatterns(swaras, beats);
                }

                if (generatedRowsWithSections.length === 0) {
                    setGenerationError('No patterns could be generated. Try a different swar sequence.');
                    setIsGenerating(false);
                    return;
                }

                setNoteRowsWithSections(generatedRowsWithSections);
                setGenerationError('');
            } catch (e) {
                setGenerationError(e instanceof Error ? e.message : 'Something went wrong while generating patterns.');
            } finally {
                setIsGenerating(false);
            }
        }, 300);
    };

    const notes = noteRows.flat();

    const handleSave = () => {
        const hasEffectiveStroke = (showStrokeOption && strokeText.trim().length > 0);
        const hasEffectiveBol = (bolText.trim().length > 0);
        const hasEffectivePakhawajBol = (pakhawajBolText.trim().length > 0);
        const hasEffectiveMridangamBol = (mridangamBolText.trim().length > 0);

        const exerciseData = {
            mode,
            notes,
            ...((mode === 'different' || mode === 'anchored') ? {
                beatsPerCycle,
                beatsBreakdown,
                hasStroke: hasEffectiveStroke,
                strokeNotes: hasEffectiveStroke ? strokeRows.flat() : [],
                hasBol: hasEffectiveBol,
                bolNotes: hasEffectiveBol ? bolRows.flat() : [],
                hasPakhawajBol: hasEffectivePakhawajBol,
                pakhawajBolNotes: hasEffectivePakhawajBol ? pakhawajBolRows.flat() : [],
                hasMridangamBol: hasEffectiveMridangamBol,
                mridangamBolNotes: hasEffectiveMridangamBol ? mridangamBolRows.flat() : [],
                hasLyrics: lyricsText.trim().length > 0,
                lyricsNotes: lyricsText.trim().length > 0 ? lyricsRows.flat() : [],
                hasFinger: fingerText.trim().length > 0,
                fingerNotes: fingerText.trim().length > 0 ? fingerRows.flat() : [],
                hasLayakari: layakariText.trim().length > 0,
                layakariNotes: layakariText.trim().length > 0 ? layakariRows.flat() : [],
                autoGenerate,
                ...(noteRowsWithSections.length > 0 ? {
                    generatedNotes: noteRowsWithSections.map(item => item.row).flat(),
                    noteSections: noteRowsWithSections.map(item => item.section)
                } : {}),
                newCollectionId: targetCollectionId !== currentCollectionId ? targetCollectionId : undefined,
            } : {}),

        };
        if (isEditMode) {
            (exerciseData as any).id = editExercise.id;
            (exerciseData as any).media = editExercise.media || [];
            (exerciseData as any).title = editExercise.title;
            (exerciseData as any).description = editExercise.description;
        }
        onSave(exerciseData);
    };

    return createPortal(
        <div className="new-exercise-modal-overlay" onClick={onClose}>

            <div className="new-exercise-modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="new-exercise-modal-header">
                    <h2 className="modal-title">{isEditMode ? t('newExercise.editExercise') : t('newExercise.title')}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="modal-close-btn"
                        aria-label="Close"
                    >
                        ×
                    </button>
                </div>


                <div className="new-exercise-modal-body">
                    {(mode === 'different' || mode === 'anchored') && (
                        <>
                            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                                <div className="form-row" style={{ flex: 1 }}>
                                    <label className="form-label">{t('newExercise.beatsCycle')}</label>
                                    <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        className="form-input"
                                        placeholder="e.g. 8"
                                        value={beatsPerCycle}
                                        onChange={(e) => handleBeatsPerCycleChange(e.target.value)}
                                        readOnly={mode === 'anchored'}
                                        style={mode === 'anchored' ? { backgroundColor: '#f5f5f5', cursor: 'not-allowed' } : {}}
                                    />
                                </div>
                                <div className="form-row" style={{ flex: 1 }}>
                                    <label className="form-label">{t('newExercise.beatsBreakdown')}</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={beatsBreakdown}
                                        onChange={(e) => setBeatsBreakdown(e.target.value)}
                                        placeholder={t('newExercise.beatsBreakdownPlaceholder')}
                                    />
                                </div>
                            </div>
                        </>
                    )}

                    <div>
                        {(mode === 'different' || mode === 'anchored') ? (
                            <div className="form-row" style={{ alignItems: 'flex-start' }}>
                                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%', marginBottom: '16px' }}>
                                    <div className="add-notation-input-tabs pill-tabs-nav" ref={modalNavRef} style={{ marginBottom: 0 }}>
                                        {visibleTabs.map((tabId) => {
                                            let label = '';
                                            if (tabId === 'swar') label = t('newExercise.swar');
                                            else if (tabId === 'bol') label = 'Tabla';
                                            else if (tabId === 'pakhawajBol') label = 'Pakhawaj';
                                            else if (tabId === 'mridangamBol') label = 'Mridangam';
                                            else if (tabId === 'lyrics') label = t('newExercise.lyrics');
                                            else if (tabId === 'stroke') label = t('newExercise.stroke');
                                            else if (tabId === 'finger') label = t('newExercise.finger');
                                            else if (tabId === 'layakari') label = 'Layakari';

                                            return (
                                                <button
                                                    key={tabId}
                                                    type="button"
                                                    className={`category-tab ${activeTab === tabId ? 'active' : ''}`}
                                                    onClick={() => setActiveTab(tabId)}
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
                                            onClick={() => modalNavRef.current?.scrollBy({ left: 150, behavior: 'smooth' })}
                                            aria-label="Scroll right"
                                            style={{ height: '100%', borderRadius: '0 16px 16px 0' }}
                                        >
                                            <MdChevronRight />
                                        </button>
                                    )}
                                </div>

                                <div style={{ width: '100%' }}>
                                    {activeTab === 'swar' && (
                                        <>
                                            {mode !== 'anchored' && (
                                                <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                    {noteText.length > 0 && cursorPosition >= 0 && (
                                                        <div
                                                            ref={overlayRef}
                                                            className="notation-cursor-indicator-overlay"
                                                            style={{
                                                                pointerEvents: 'none',
                                                                zIndex: 5,
                                                                fontFamily: 'inherit',
                                                                fontWeight: 600,
                                                                fontSize: '16px',
                                                                lineHeight: '1.5',
                                                                padding: '10px 12px',
                                                                whiteSpace: 'pre-wrap',
                                                                wordBreak: 'break-word',
                                                                color: '#2d2d2d',
                                                                userSelect: 'none',
                                                                overflow: 'hidden',
                                                                backgroundColor: 'transparent'
                                                            }}
                                                        >
                                                            {noteText.split('').map((char, index) => {
                                                                return (
                                                                    <span
                                                                        key={index}
                                                                        className={index === cursorPosition ? 'notation-cursor-block' : undefined}
                                                                        style={{
                                                                            borderRadius: index === cursorPosition ? '3px' : '0',
                                                                            padding: index === cursorPosition ? '1px 2px' : '0',
                                                                            display: 'inline',
                                                                            ...(char === '.' ? { fontSize: '1.2em', display: 'inline-block', transform: 'translateY(4px)', margin: '0 -2px' } : {})
                                                                        }}
                                                                    >
                                                                        {char === '.' ? '\u2022' : char}
                                                                    </span>
                                                                );
                                                            })}
                                                            {cursorPosition === noteText.length && (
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
                                                        ref={noteTextareaRef}
                                                        className={`form-input ${noteText.length > 0 && cursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                        style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                        placeholder={t('newExercise.enterNotesPlaceholder')}
                                                        value={noteText}
                                                        onChange={(e) => handleNoteTextChange(e.target.value)}
                                                        onSelect={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                        onKeyUp={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                        onClick={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                        onFocus={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                        onScroll={(e) => {
                                                            if (overlayRef.current) {
                                                                overlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                            }
                                                        }}
                                                    />
                                                </div>
                                            )}
                                            <div className="button-grid-section">
                                                <div className="swar-grid-row-container" style={{ display: 'flex', alignItems: 'center', paddingBottom: '8px', marginBottom: '8px', borderBottom: '1px solid #d0d4d8' }}>

                                                    <div style={{ width: '40px', display: 'flex', justifyContent: 'flex-start' }}>
                                                        {swarOctaveMode !== 'lower' && (
                                                            <button
                                                                type="button"
                                                                className="notation-pill arrow-icon-btn octave-arrow-btn"
                                                                tabIndex={-1}
                                                                aria-label="Lower octave"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    setSwarOctaveMode((prev) => (prev === 'higher' ? 'normal' : 'lower'));
                                                                }}
                                                            >
                                                                {'<'}
                                                            </button>
                                                        )}
                                                    </div>

                                                    <div className="swar-note-grid" style={{ marginBottom: 0 }}>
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

                                                    <div style={{ width: '40px', display: 'flex', justifyContent: 'flex-end' }}>
                                                        {swarOctaveMode !== 'higher' && (
                                                            <button
                                                                type="button"
                                                                className="notation-pill arrow-icon-btn octave-arrow-btn"
                                                                aria-label="Higher octave"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    setSwarOctaveMode((prev) => (prev === 'lower' ? 'normal' : 'higher'));
                                                                }}
                                                            >
                                                                {'>'}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '4px' }}>

                                                    {navigationPills.map((pill) => (
                                                        <button
                                                            key={pill.label}
                                                            type="button"
                                                            className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                            onClick={() => {
                                                                let el: HTMLTextAreaElement | null = null;
                                                                let setCursorFn: (p: number) => void = () => { };
                                                                let setTextFn: (t: string) => void = () => { };

                                                                if (activeTab === 'swar') {
                                                                    el = noteTextareaRef.current;
                                                                    setCursorFn = setCursorPosition;
                                                                    setTextFn = handleNoteTextChange;
                                                                } else if (activeTab === 'stroke') {
                                                                    el = strokeTextareaRef.current;
                                                                    setCursorFn = setStrokeCursorPosition;
                                                                    setTextFn = handleStrokeTextChange;
                                                                } else if (activeTab === 'bol') {
                                                                    el = bolTextareaRef.current;
                                                                    setCursorFn = setBolCursorPosition;
                                                                    setTextFn = handleBolTextChange;
                                                                } else if (activeTab === 'finger') {
                                                                    el = fingerTextareaRef.current;
                                                                    setCursorFn = setFingerCursorPosition;
                                                                    setTextFn = handleFingerTextChange;
                                                                }

                                                                if (!el) return;
                                                                if (pill.label === '←') return moveCursorInInput(el, -1, setCursorFn);
                                                                if (pill.label === '→') return moveCursorInInput(el, 1, setCursorFn);
                                                                if (pill.label === 'Del') return deleteInInput(el, setTextFn, setCursorFn);
                                                                if (pill.insert) insertAtCursor(pill.insert);
                                                            }}
                                                        >
                                                            {pill.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>



                                        </>
                                    )}

                                    {activeTab === 'layakari' && (
                                        <>
                                            <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                {layakariText.length > 0 && layakariCursorPosition >= 0 && (
                                                    <div
                                                        ref={layakariOverlayRef}
                                                        className="notation-cursor-indicator-overlay"
                                                        style={{
                                                            pointerEvents: 'none',
                                                            zIndex: 5,
                                                            fontFamily: 'inherit',
                                                            fontWeight: 600,
                                                            fontSize: '16px',
                                                            lineHeight: '1.5',
                                                            padding: '10px 12px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            color: '#2d2d2d',
                                                            userSelect: 'none',
                                                            overflow: 'hidden',
                                                            backgroundColor: 'transparent'
                                                        }}
                                                    >
                                                        {layakariText.split('').map((char, index) => {
                                                            return (
                                                                <span
                                                                    key={index}
                                                                    className={index === layakariCursorPosition ? 'notation-cursor-block' : undefined}
                                                                    style={{
                                                                        borderRadius: index === layakariCursorPosition ? '3px' : '0',
                                                                        padding: index === layakariCursorPosition ? '1px 2px' : '0',
                                                                        display: 'inline',
                                                                        ...(char === '.' ? { fontSize: '1.2em', display: 'inline-block', transform: 'translateY(4px)', margin: '0 -2px' } : {})
                                                                    }}
                                                                >
                                                                    {char === '.' ? '\u2022' : char}
                                                                </span>
                                                            );
                                                        })}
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
                                                    ref={layakariTextareaRef}
                                                    className={`form-input layakari-textarea ${layakariText.length > 0 && layakariCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                    style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                    placeholder="1, 2, 3, 4, ."
                                                    value={layakariText}
                                                    onChange={(e) => handleLayakariTextChange(e.target.value)}
                                                    onSelect={(e) => setLayakariCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onKeyUp={(e) => setLayakariCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onClick={(e) => setLayakariCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onFocus={(e) => setLayakariCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onScroll={(e) => {
                                                        if (layakariOverlayRef.current) {
                                                            layakariOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                        }
                                                    }}
                                                />
                                            </div>

                                            <div className="button-grid-section">
                                                <div className="notation-pill-list" style={{ paddingBottom: '8px', marginBottom: '8px', borderBottom: '1px solid #d0d4d8' }}>
                                                    {layakariPills.map((pill) => (
                                                        <button
                                                            key={pill.label}
                                                            type="button"
                                                            className="notation-pill"
                                                            onClick={() => insertAtCursor(pill.insert)}
                                                        >
                                                            {pill.label}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '12px', /* borderTop: '1px solid #d0d4d8',  */paddingTop: '2px' }}>
                                                    {navigationPills.map((pill) => (
                                                        <button
                                                            key={pill.label}
                                                            type="button"
                                                            className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                            onClick={() => {
                                                                const el = layakariTextareaRef.current;
                                                                if (!el) return;
                                                                if (pill.label === '←') return moveCursorInInput(el, -1, setLayakariCursorPosition);
                                                                if (pill.label === '→') return moveCursorInInput(el, 1, setLayakariCursorPosition);
                                                                if (pill.label === 'Del') return deleteInInput(el, handleLayakariTextChange, setLayakariCursorPosition);
                                                                if (pill.insert) insertAtCursor(pill.insert);
                                                            }}
                                                        >
                                                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </>
                                    )}

                                    {activeTab === 'stroke' && (
                                        <>
                                            <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                {strokeText.length > 0 && strokeCursorPosition >= 0 && (
                                                    <div
                                                        ref={strokeOverlayRef}
                                                        className="notation-cursor-indicator-overlay"
                                                        style={{
                                                            pointerEvents: 'none',
                                                            zIndex: 5,
                                                            fontFamily: 'inherit',
                                                            fontWeight: 600,
                                                            fontSize: '16px',
                                                            lineHeight: '1.5',
                                                            padding: '10px 12px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            color: '#2d2d2d',
                                                            userSelect: 'none',
                                                            overflow: 'hidden',
                                                            backgroundColor: 'transparent'
                                                        }}
                                                    >
                                                        {strokeText.split('').map((char, index) => {
                                                            return (
                                                                <span
                                                                    key={index}
                                                                    className={index === strokeCursorPosition ? 'notation-cursor-block' : undefined}
                                                                    style={{
                                                                        borderRadius: index === strokeCursorPosition ? '3px' : '0',
                                                                        padding: index === strokeCursorPosition ? '1px 2px' : '0',
                                                                        display: 'inline',
                                                                        ...(char === '.' ? { fontSize: '1.2em', display: 'inline-block', transform: 'translateY(4px)', margin: '0 -2px' } : {})
                                                                    }}
                                                                >
                                                                    {char === '.' ? '\u2022' : char}
                                                                </span>
                                                            );
                                                        })}
                                                        {strokeCursorPosition === strokeText.length && (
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
                                                    ref={strokeTextareaRef}
                                                    className={`form-input ${strokeText.length > 0 && strokeCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                    style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                    placeholder={`Enter strokes separated by commas (e.g. ${strokePills.slice(0, 3).map(p => p.label).join(', ')})`}
                                                    value={strokeText}
                                                    onChange={(e) => handleStrokeTextChange(e.target.value)}
                                                    onSelect={(e) => setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onKeyUp={(e) => setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onClick={(e) => setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onFocus={(e) => setStrokeCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onScroll={(e) => {
                                                        if (strokeOverlayRef.current) {
                                                            strokeOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <div className="notation-pill-list">
                                                {strokePills.map(pill => (
                                                    <button key={pill.label} type="button" className="notation-pill" onClick={() => insertAtCursor(pill.insert)}>{pill.label}</button>
                                                ))}
                                            </div>
                                            <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '12px', borderTop: '1px solid #d0d4d8', paddingTop: '12px' }}>

                                                {navigationPills.map((pill) => (
                                                    <button
                                                        key={pill.label}
                                                        type="button"
                                                        className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                        onClick={() => {
                                                            const el = strokeTextareaRef.current;
                                                            if (!el) return;
                                                            if (pill.label === '←') return moveCursorInInput(el, -1, setStrokeCursorPosition);
                                                            if (pill.label === '→') return moveCursorInInput(el, 1, setStrokeCursorPosition);
                                                            if (pill.label === 'Del') return deleteInInput(el, handleStrokeTextChange, setStrokeCursorPosition);
                                                            if (pill.insert) insertAtCursor(pill.insert);
                                                        }}
                                                    >
                                                        {pill.label}
                                                    </button>
                                                ))}
                                            </div>


                                        </>
                                    )}

                                    {activeTab === 'bol' && (
                                        <>
                                            <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                {bolText.length > 0 && bolCursorPosition >= 0 && (
                                                    <div
                                                        ref={bolOverlayRef}
                                                        className="notation-cursor-indicator-overlay"
                                                        style={{
                                                            pointerEvents: 'none',
                                                            zIndex: 5,
                                                            fontFamily: 'inherit',
                                                            fontWeight: 600,
                                                            fontSize: '16px',
                                                            lineHeight: '1.5',
                                                            padding: '10px 12px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            color: '#2d2d2d',
                                                            userSelect: 'none',
                                                            overflow: 'hidden',
                                                            backgroundColor: 'transparent'
                                                        }}
                                                    >
                                                        {bolText.split('').map((char, index) => {
                                                            return (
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
                                                            );
                                                        })}
                                                        {bolCursorPosition === bolText.length && (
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
                                                    ref={bolTextareaRef}
                                                    className={`form-input ${bolText.length > 0 && bolCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                    style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                    placeholder="Enter bol separated by commas (e.g. Dha, Dhin, Ge)"
                                                    value={bolText}
                                                    onChange={(e) => handleBolTextChange(e.target.value)}
                                                    onSelect={(e) => setBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onKeyUp={(e) => setBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onClick={(e) => setBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onFocus={(e) => setBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onScroll={(e) => {
                                                        if (bolOverlayRef.current) {
                                                            bolOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                        }
                                                    }}
                                                />
                                            </div>
                                             <div className="bol-language-toggle-row">
                                                 <div className="bol-language-toggle">
                                                     <button
                                                         type="button"
                                                         className={bolLanguage === 'en' ? 'active' : ''}
                                                         onClick={() => setBolLanguage('en')}
                                                     >
                                                         EN
                                                     </button>
                                                     <button
                                                         type="button"
                                                         className={bolLanguage === 'hi' ? 'active' : ''}
                                                         onClick={() => setBolLanguage('hi')}
                                                     >
                                                         HI
                                                     </button>
                                                 </div>
                                             </div>
                                             <div className="bol-sections-container">
                                                 <div className="bol-sections-top-row">
                                                     {(['left', 'right', 'both'] as const).map((sectionKey) => {
                                                         const handLabel = sectionKey.charAt(0).toUpperCase() + sectionKey.slice(1);
                                                         const defaultItems = TABLA_BOL_GROUPS.filter(
                                                             (it) => !('isDivider' in it) && it.section === sectionKey &&
                                                                     !customBolByInstrument.tabla.some(c => c.id === it.id)
                                                         );
                                                         const customItems = customBolByInstrument.tabla.filter((c) => c.section === sectionKey);
                                                         const items = [...defaultItems, ...customItems];

                                                         return (
                                                             <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                                                 <span className="bol-section-label" title={sectionKey === 'left' ? 'Left hand' : sectionKey === 'right' ? 'Right hand' : 'Both hands'}>
                                                                     {handLabel}
                                                                 </span>
                                                                 <div className="notation-pill-list bol-section-pills">
                                                                     {items.map((item) => {
                                                                         const mainBolObj = (item as any).mainBol ?? { en: (item as any).label || '', hi: '' };
                                                                         const additional = (item as any).additionalBols || [];
                                                                         const options = [mainBolObj, ...additional];

                                                                         const visibleOptions = options.map((bolObj, idx) => {
                                                                             const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                                                             return isBolVisible('tabla', visibilityId) ? bolObj : null;
                                                                         });

                                                                         if (visibleOptions.every(opt => opt === null)) return null;

                                                                         return (
                                                                             <div key={item.id} className="bol-group-wrapper">
                                                                                 {visibleOptions.map((bolObj, idx) => {
                                                                                     if (!bolObj) return null;
                                                                                     return (
                                                                                         <button
                                                                                             key={`${item.id}-${idx}`}
                                                                                             type="button"
                                                                                             className="notation-pill bol-pill"
                                                                                             style={{ padding: '6px 8px', fontSize: '13px' }}
                                                                                             onClick={() => insertAtCursor(bolObj[bolLanguage] || bolObj.en)}
                                                                                         >
                                                                                             <div className="bol-pill-content">
                                                                                                 {bolLanguage === 'hi' && bolObj.hi ? (
                                                                                                     <span style={{ display: 'flex' }}>{renderBolText(bolObj.hi)}</span>
                                                                                                 ) : (
                                                                                                     <span>{renderBolText(bolObj.en)}</span>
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
                                                             (it) => !('isDivider' in it) && it.section === sectionKey &&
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
                                                                         const mainBolObj = (item as any).mainBol ?? { en: (item as any).label || '', hi: '' };
                                                                         const additional = (item as any).additionalBols || [];
                                                                         const options = [mainBolObj, ...additional];

                                                                         const visibleOptions = options.map((bolObj, idx) => {
                                                                             const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                                                             return isBolVisible('tabla', visibilityId) ? bolObj : null;
                                                                         });

                                                                         if (visibleOptions.every(opt => opt === null)) return null;

                                                                         return (
                                                                             <div key={item.id} className="bol-group-wrapper">
                                                                                 {visibleOptions.map((bolObj, idx) => {
                                                                                     if (!bolObj) return null;
                                                                                     return (
                                                                                         <button
                                                                                             key={`${item.id}-${idx}`}
                                                                                             type="button"
                                                                                             className="notation-pill bol-pill"
                                                                                             style={{ padding: '6px 8px', fontSize: '13px' }}
                                                                                             onClick={() => insertAtCursor(bolObj[bolLanguage] || bolObj.en)}
                                                                                         >
                                                                                             <div className="bol-pill-content">
                                                                                                 {bolLanguage === 'hi' && bolObj.hi ? (
                                                                                                     <span style={{ display: 'flex' }}>{renderBolText(bolObj.hi)}</span>
                                                                                                 ) : (
                                                                                                     <span>{renderBolText(bolObj.en)}</span>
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
                                            <div className="bol-manage-row">
                                                <button type="button" className="bol-manage-link" onClick={() => setBolManageModalInstrument('tabla')}>
                                                    Manage Bols
                                                </button>
                                            </div>
                                            <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '12px', borderTop: '1px solid #d0d4d8', paddingTop: '12px' }}>

                                                {navigationPills.filter((p) => ['←', ',', '-', 'Spc', 'Del', '→'].includes(p.label)).map((pill) => (
                                                    <React.Fragment key={pill.label}>
                                                        {pill.label === 'Spc' && isBolVisible('tabla', 'avagraha') && (
                                                            <button
                                                                type="button"
                                                                className="notation-pill bol-pill"
                                                                onClick={() => insertAtCursor('S ')}
                                                                title="Avagraha (ऽ)"
                                                            >
                                                                ऽ
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className={`notation-pill ${['-', ','].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                            onClick={() => {
                                                                const el = bolTextareaRef.current;
                                                                if (!el) return;
                                                                if (pill.label === '←') return moveCursorInInput(el, -1, setBolCursorPosition);
                                                                if (pill.label === '→') return moveCursorInInput(el, 1, setBolCursorPosition);
                                                                if (pill.label === 'Del') return deleteInInput(el, handleBolTextChange, setBolCursorPosition);
                                                                if (pill.insert) insertAtCursor(pill.insert);
                                                            }}
                                                        >
                                                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                                                        </button>
                                                    </React.Fragment>
                                                ))}
                                            </div>


                                        </>
                                    )}

                                    {activeTab === 'pakhawajBol' && (
                                        <>
                                            <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                {pakhawajBolText.length > 0 && pakhawajBolCursorPosition >= 0 && (
                                                    <div
                                                        ref={pakhawajBolOverlayRef}
                                                        className="notation-cursor-indicator-overlay"
                                                        style={{
                                                            pointerEvents: 'none',
                                                            zIndex: 5,
                                                            fontFamily: 'inherit',
                                                            fontWeight: 600,
                                                            fontSize: '16px',
                                                            lineHeight: '1.5',
                                                            padding: '10px 12px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            color: '#2d2d2d',
                                                            userSelect: 'none',
                                                            overflow: 'hidden',
                                                            backgroundColor: 'transparent'
                                                        }}
                                                    >
                                                        {pakhawajBolText.split('').map((char, index) => {
                                                            return (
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
                                                            );
                                                        })}
                                                        {pakhawajBolCursorPosition === pakhawajBolText.length && (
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
                                                    ref={pakhawajBolTextareaRef}
                                                    className={`form-input ${pakhawajBolText.length > 0 && pakhawajBolCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                    style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                    placeholder="Enter pakhawaj bol separated by commas (e.g. Dha, DhitTa)"
                                                    value={pakhawajBolText}
                                                    onChange={(e) => handlePakhawajBolTextChange(e.target.value)}
                                                    onSelect={(e) => setPakhawajBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onKeyUp={(e) => setPakhawajBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onClick={(e) => setPakhawajBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onFocus={(e) => setPakhawajBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onScroll={(e) => {
                                                        if (pakhawajBolOverlayRef.current) {
                                                            pakhawajBolOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                        }
                                                    }}
                                                />
                                            </div>
                                             <div className="bol-language-toggle-row">
                                                 <div className="bol-language-toggle">
                                                     <button
                                                         type="button"
                                                         className={bolLanguage === 'en' ? 'active' : ''}
                                                         onClick={() => setBolLanguage('en')}
                                                     >
                                                         EN
                                                     </button>
                                                     <button
                                                         type="button"
                                                         className={bolLanguage === 'hi' ? 'active' : ''}
                                                         onClick={() => setBolLanguage('hi')}
                                                     >
                                                         HI
                                                     </button>
                                                 </div>
                                             </div>
                                             <div className="bol-sections-container">
                                                 <div className="bol-sections-top-row">
                                                     {(['left', 'right', 'both'] as const).map((sectionKey) => {
                                                         const handLabel = sectionKey.charAt(0).toUpperCase() + sectionKey.slice(1);
                                                         const defaultItems = PAKHAVAJ_BOL_GROUPS.filter(
                                                             (it) => !('isDivider' in it) && it.section === sectionKey &&
                                                                     !customBolByInstrument.pakhawaj.some(c => c.id === it.id)
                                                         );
                                                         const customItems = customBolByInstrument.pakhawaj.filter((c) => c.section === sectionKey);
                                                         const items = [...defaultItems, ...customItems];

                                                         return (
                                                             <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                                                 <span className="bol-section-label" title={sectionKey === 'left' ? 'Left hand' : sectionKey === 'right' ? 'Right hand' : 'Both hands'}>
                                                                     {handLabel}
                                                                 </span>
                                                                 <div className="notation-pill-list bol-section-pills">
                                                                     {items.map((item) => {
                                                                         const mainBolObj = (item as any).mainBol ?? { en: (item as any).label || '', hi: '' };
                                                                         const additional = (item as any).additionalBols || [];
                                                                         const options = [mainBolObj, ...additional];

                                                                         const visibleOptions = options.map((bolObj, idx) => {
                                                                             const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                                                             return isBolVisible('pakhawaj', visibilityId) ? bolObj : null;
                                                                         });

                                                                         if (visibleOptions.every(opt => opt === null)) return null;

                                                                         return (
                                                                             <div key={item.id} className="bol-group-wrapper">
                                                                                 {visibleOptions.map((bolObj, idx) => {
                                                                                     if (!bolObj) return null;
                                                                                     return (
                                                                                         <button
                                                                                             key={`${item.id}-${idx}`}
                                                                                             type="button"
                                                                                             className="notation-pill bol-pill"
                                                                                             style={{ padding: '6px 8px', fontSize: '13px' }}
                                                                                             onClick={() => insertAtCursor(bolObj[bolLanguage] || bolObj.en)}
                                                                                         >
                                                                                             <div className="bol-pill-content">
                                                                                                 {bolLanguage === 'hi' && bolObj.hi ? (
                                                                                                     <span style={{ display: 'flex' }}>{renderBolText(bolObj.hi)}</span>
                                                                                                 ) : (
                                                                                                     <span>{renderBolText(bolObj.en)}</span>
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
                                                             (it) => !('isDivider' in it) && it.section === sectionKey &&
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
                                                                         const mainBolObj = (item as any).mainBol ?? { en: (item as any).label || '', hi: '' };
                                                                         const additional = (item as any).additionalBols || [];
                                                                         const options = [mainBolObj, ...additional];

                                                                         const visibleOptions = options.map((bolObj, idx) => {
                                                                             const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                                                             return isBolVisible('pakhawaj', visibilityId) ? bolObj : null;
                                                                         });

                                                                         if (visibleOptions.every(opt => opt === null)) return null;

                                                                         return (
                                                                             <div key={item.id} className="bol-group-wrapper">
                                                                                 {visibleOptions.map((bolObj, idx) => {
                                                                                     if (!bolObj) return null;
                                                                                     return (
                                                                                         <button
                                                                                             key={`${item.id}-${idx}`}
                                                                                             type="button"
                                                                                             className="notation-pill bol-pill"
                                                                                             style={{ padding: '6px 8px', fontSize: '13px' }}
                                                                                             onClick={() => insertAtCursor(bolObj[bolLanguage] || bolObj.en)}
                                                                                         >
                                                                                             <div className="bol-pill-content">
                                                                                                 {bolLanguage === 'hi' && bolObj.hi ? (
                                                                                                     <span style={{ display: 'flex' }}>{renderBolText(bolObj.hi)}</span>
                                                                                                 ) : (
                                                                                                     <span>{renderBolText(bolObj.en)}</span>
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
                                            <div className="bol-manage-row">
                                                <button type="button" className="bol-manage-link" onClick={() => setBolManageModalInstrument('pakhawaj')}>
                                                    Manage Bols
                                                </button>
                                            </div>
                                            <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '12px', borderTop: '1px solid #d0d4d8', paddingTop: '12px' }}>

                                                {navigationPills.filter((p) => ['←', ',', '-', 'Spc', 'Del', '→'].includes(p.label)).map((pill) => (
                                                    <React.Fragment key={pill.label}>
                                                        {pill.label === 'Spc' && isBolVisible('pakhawaj', 'avagraha') && (
                                                            <button
                                                                type="button"
                                                                className="notation-pill bol-pill"
                                                                onClick={() => insertAtCursor('S ')}
                                                                title="Avagraha (ऽ)"
                                                            >
                                                                ऽ
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className={`notation-pill ${['-', ','].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                            onClick={() => {
                                                                const el = pakhawajBolTextareaRef.current;
                                                                if (!el) return;
                                                                if (pill.label === '←') return moveCursorInInput(el, -1, setPakhawajBolCursorPosition);
                                                                if (pill.label === '→') return moveCursorInInput(el, 1, setPakhawajBolCursorPosition);
                                                                if (pill.label === 'Del') return deleteInInput(el, handlePakhawajBolTextChange, setPakhawajBolCursorPosition);
                                                                if (pill.insert) insertAtCursor(pill.insert);
                                                            }}
                                                        >
                                                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                                                        </button>
                                                    </React.Fragment>
                                                ))}
                                            </div>


                                        </>
                                    )}

                                    {activeTab === 'mridangamBol' && (
                                        <>
                                            <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                {mridangamBolText.length > 0 && mridangamBolCursorPosition >= 0 && (
                                                    <div
                                                        ref={mridangamBolOverlayRef}
                                                        className="notation-cursor-indicator-overlay"
                                                        style={{
                                                            pointerEvents: 'none',
                                                            zIndex: 5,
                                                            fontFamily: 'inherit',
                                                            fontWeight: 600,
                                                            fontSize: '16px',
                                                            lineHeight: '1.5',
                                                            padding: '10px 12px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            color: '#2d2d2d',
                                                            userSelect: 'none',
                                                            overflow: 'hidden',
                                                            backgroundColor: 'transparent'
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
                                                                    color: 'inherit',
                                                                }}
                                                            >
                                                                {'\u00A0'}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                                <textarea
                                                    ref={mridangamBolTextareaRef}
                                                    className={`form-input ${mridangamBolText.length > 0 && mridangamBolCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                    style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                    placeholder="Enter mridangam bol separated by commas (e.g. Tha, Dhi, Thom, Nam)"
                                                    value={mridangamBolText}
                                                    onChange={(e) => handleMridangamBolTextChange(e.target.value)}
                                                    onSelect={(e) => setMridangamBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onKeyUp={(e) => setMridangamBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onClick={(e) => setMridangamBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onFocus={(e) => setMridangamBolCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onScroll={(e) => {
                                                        if (mridangamBolOverlayRef.current) {
                                                            mridangamBolOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                            mridangamBolOverlayRef.current.scrollLeft = e.currentTarget.scrollLeft;
                                                        }
                                                    }}
                                                />
                                            </div>

                                            <div className="bol-language-toggle-row">
                                                <div className="bol-language-toggle">
                                                    <button
                                                        type="button"
                                                        className={bolLanguage === 'en' ? 'active' : ''}
                                                        onClick={() => setBolLanguage('en')}
                                                    >
                                                        EN
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={bolLanguage === 'hi' ? 'active' : ''}
                                                        onClick={() => setBolLanguage('hi')}
                                                    >
                                                        HI
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="bol-sections-container">
                                                <div className="bol-sections-top-row">
                                                    {(['left', 'right', 'both'] as const).map((sectionKey) => {
                                                        const handLabel = sectionKey.charAt(0).toUpperCase() + sectionKey.slice(1);
                                                        const defaultItems = MRIDANGAM_BOL_GROUPS.filter(
                                                            (it) => !('isDivider' in it) && it.section === sectionKey &&
                                                                    !customBolByInstrument.mridangam.some(c => c.id === it.id)
                                                        );
                                                        const customItems = customBolByInstrument.mridangam.filter((c) => c.section === sectionKey);
                                                        const items = [...defaultItems, ...customItems];

                                                        return (
                                                            <div key={sectionKey} className="bol-section" data-section={sectionKey}>
                                                                <span className="bol-section-label" title={sectionKey === 'left' ? 'Left hand' : sectionKey === 'right' ? 'Right hand' : 'Both hands'}>
                                                                    {handLabel}
                                                                </span>
                                                                <div className="notation-pill-list bol-section-pills">
                                                                    {items.map((item) => {
                                                                        const mainBolObj = (item as any).mainBol ?? { en: (item as any).label || '', hi: '' };
                                                                        const additional = (item as any).additionalBols || [];
                                                                        const options = [mainBolObj, ...additional];

                                                                        const visibleOptions = options.map((bolObj, idx) => {
                                                                            const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                                                            return isBolVisible('mridangam', visibilityId) ? bolObj : null;
                                                                        });

                                                                        if (visibleOptions.every(opt => opt === null)) return null;

                                                                        return (
                                                                            <div key={item.id} className="bol-group-wrapper">
                                                                                {visibleOptions.map((bolObj, idx) => {
                                                                                    if (!bolObj) return null;
                                                                                    return (
                                                                                        <button
                                                                                            key={`${item.id}-${idx}`}
                                                                                            type="button"
                                                                                            className="notation-pill bol-pill"
                                                                                            style={{ padding: '6px 8px', fontSize: '13px' }}
                                                                                            onClick={() => insertAtCursor(bolObj[bolLanguage] || bolObj.en)}
                                                                                        >
                                                                                            <div className="bol-pill-content">
                                                                                                {bolLanguage === 'hi' && bolObj.hi ? (
                                                                                                    <span style={{ display: 'flex' }}>{renderBolText(bolObj.hi)}</span>
                                                                                                ) : (
                                                                                                    <span>{renderBolText(bolObj.en)}</span>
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
                                                            (it) => !('isDivider' in it) && it.section === sectionKey &&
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
                                                                        const mainBolObj = (item as any).mainBol ?? { en: (item as any).label || '', hi: '' };
                                                                        const additional = (item as any).additionalBols || [];
                                                                        const options = [mainBolObj, ...additional];

                                                                        const visibleOptions = options.map((bolObj, idx) => {
                                                                            const visibilityId = idx === 0 ? item.id : `${item.id}_add_${idx - 1}`;
                                                                            return isBolVisible('mridangam', visibilityId) ? bolObj : null;
                                                                        });

                                                                        if (visibleOptions.every(opt => opt === null)) return null;

                                                                        return (
                                                                            <div key={item.id} className="bol-group-wrapper">
                                                                                {visibleOptions.map((bolObj, idx) => {
                                                                                    if (!bolObj) return null;
                                                                                    return (
                                                                                        <button
                                                                                            key={`${item.id}-${idx}`}
                                                                                            type="button"
                                                                                            className="notation-pill bol-pill"
                                                                                            style={{ padding: '6px 8px', fontSize: '13px' }}
                                                                                            onClick={() => insertAtCursor(bolObj[bolLanguage] || bolObj.en)}
                                                                                        >
                                                                                            <div className="bol-pill-content">
                                                                                                {bolLanguage === 'hi' && bolObj.hi ? (
                                                                                                    <span style={{ display: 'flex' }}>{renderBolText(bolObj.hi)}</span>
                                                                                                ) : (
                                                                                                    <span>{renderBolText(bolObj.en)}</span>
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

                                            <div className="bol-manage-row">
                                                <button type="button" className="bol-manage-link" onClick={() => setBolManageModalInstrument('mridangam')}>
                                                    Manage Bols
                                                </button>
                                            </div>
                                            <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '12px', borderTop: '1px solid #d0d4d8', paddingTop: '12px' }}>
                                                {navigationPills.filter((p) => ['←', ',', '-', 'Spc', 'Del', '→'].includes(p.label)).map((pill) => (
                                                    <React.Fragment key={pill.label}>
                                                        {pill.label === 'Spc' && isBolVisible('mridangam', 'avagraha') && (
                                                            <button
                                                                type="button"
                                                                className="notation-pill bol-pill"
                                                                onClick={() => insertAtCursor('S ')}
                                                                title="Avagraha (ऽ)"
                                                            >
                                                                ऽ
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className={`notation-pill ${['-', ','].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                            onClick={() => {
                                                                const el = mridangamBolTextareaRef.current;
                                                                if (!el) return;
                                                                if (pill.label === '←') return moveCursorInInput(el, -1, setMridangamBolCursorPosition);
                                                                if (pill.label === '→') return moveCursorInInput(el, 1, setMridangamBolCursorPosition);
                                                                if (pill.label === 'Del') return deleteInInput(el, handleMridangamBolTextChange, setMridangamBolCursorPosition);
                                                                if (pill.insert) insertAtCursor(pill.insert);
                                                            }}
                                                        >
                                                            {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                                                        </button>
                                                    </React.Fragment>
                                                ))}
                                            </div>
                                        </>
                                    )}

                                    {activeTab === 'lyrics' && (
                                        <>
                                            <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                {lyricsText.length > 0 && lyricsCursorPosition >= 0 && (
                                                    <div
                                                        ref={lyricsOverlayRef}
                                                        className="notation-cursor-indicator-overlay"
                                                        style={{
                                                            pointerEvents: 'none',
                                                            zIndex: 5,
                                                            fontFamily: 'inherit',
                                                            fontWeight: 600,
                                                            fontSize: '16px',
                                                            lineHeight: '1.5',
                                                            padding: '10px 12px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            color: '#2d2d2d',
                                                            userSelect: 'none',
                                                            overflow: 'hidden',
                                                            backgroundColor: 'transparent'
                                                        }}
                                                    >
                                                        {lyricsText.split('').map((char, index) => {
                                                            return (
                                                                <span
                                                                    key={index}
                                                                    className={index === lyricsCursorPosition ? 'notation-cursor-block' : undefined}
                                                                    style={{
                                                                        borderRadius: index === lyricsCursorPosition ? '3px' : '0',
                                                                        padding: index === lyricsCursorPosition ? '1px 2px' : '0',
                                                                        display: 'inline',
                                                                    }}
                                                                >
                                                                    {char}
                                                                </span>
                                                            );
                                                        })}
                                                        {lyricsCursorPosition === lyricsText.length && (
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
                                                    ref={lyricsTextareaRef}
                                                    className={`form-input ${lyricsText.length > 0 && lyricsCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                    style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                    placeholder="Enter lyrics separated by commas (e.g. Stha, yi, , ,)"
                                                    value={lyricsText}
                                                    onChange={(e) => handleLyricsTextChange(e.target.value)}
                                                    onSelect={(e) => setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onKeyUp={(e) => setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onClick={(e) => setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onFocus={(e) => setLyricsCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onScroll={(e) => {
                                                        if (lyricsOverlayRef.current) {
                                                            lyricsOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                            lyricsOverlayRef.current.scrollLeft = e.currentTarget.scrollLeft;
                                                        }
                                                    }}
                                                />
                                            </div>

                                            <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '12px', borderTop: '1px solid #d0d4d8', paddingTop: '12px' }}>

                                                {navigationPills.map((pill) => (
                                                    <button
                                                        key={pill.label}
                                                        type="button"
                                                        className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                        onClick={() => {
                                                            const el = lyricsTextareaRef.current;
                                                            if (!el) return;
                                                            if (pill.label === '←') return moveCursorInInput(el, -1, setLyricsCursorPosition);
                                                            if (pill.label === '→') return moveCursorInInput(el, 1, setLyricsCursorPosition);
                                                            if (pill.label === 'Del') return deleteInInput(el, handleLyricsTextChange, setLyricsCursorPosition);
                                                            if (pill.insert) insertAtCursor(pill.insert);
                                                        }}
                                                    >
                                                        {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                                                    </button>
                                                ))}
                                            </div>

                                        </>
                                    )}

                                    {activeTab === 'finger' && (
                                        <>
                                            <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                                {fingerText.length > 0 && fingerCursorPosition >= 0 && (
                                                    <div
                                                        ref={fingerOverlayRef}
                                                        className="notation-cursor-indicator-overlay"
                                                        style={{
                                                            pointerEvents: 'none',
                                                            zIndex: 5,
                                                            fontFamily: 'inherit',
                                                            fontWeight: 600,
                                                            fontSize: '16px',
                                                            lineHeight: '1.5',
                                                            padding: '10px 12px',
                                                            whiteSpace: 'pre-wrap',
                                                            wordBreak: 'break-word',
                                                            color: '#2d2d2d',
                                                            userSelect: 'none',
                                                            overflow: 'hidden',
                                                            backgroundColor: 'transparent'
                                                        }}
                                                    >
                                                        {fingerText.split('').map((char, index) => {
                                                            return (
                                                                <span
                                                                    key={index}
                                                                    className={index === fingerCursorPosition ? 'notation-cursor-block' : undefined}
                                                                    style={{
                                                                        borderRadius: index === fingerCursorPosition ? '3px' : '0',
                                                                        padding: index === fingerCursorPosition ? '1px 2px' : '0',
                                                                        display: 'inline',
                                                                    }}
                                                                >
                                                                    {char}
                                                                </span>
                                                            );
                                                        })}
                                                        {fingerCursorPosition === fingerText.length && (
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
                                                    ref={fingerTextareaRef}
                                                    className={`form-input ${fingerText.length > 0 && fingerCursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                                    style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                                    placeholder={t('newExercise.enterFingersPlaceholder')}
                                                    value={fingerText}
                                                    onChange={(e) => handleFingerTextChange(e.target.value)}
                                                    onSelect={(e) => setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onKeyUp={(e) => setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onClick={(e) => setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onFocus={(e) => setFingerCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                                    onScroll={(e) => {
                                                        if (fingerOverlayRef.current) {
                                                            fingerOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <div className="notation-pill-list">                                                
                                                {(isSitar || isRudraVeena || (isSitar && isSarod)) && ['1', '2', '3'].map(pill => (
                                                    <button key={pill} type="button" className="notation-pill" onClick={() => insertAtCursor(`${pill} `)}>{pill}</button>
                                                ))}
                                                {isSarod && !isSitar && !isRudraVeena && ['1', '2'].map(pill => (
                                                    <button key={pill} type="button" className="notation-pill" onClick={() => insertAtCursor(`${pill} `)}>{pill}</button>
                                                ))}
                                                {isFlute && ['L1', 'L2', 'L3', 'L4', 'R1', 'R2', 'R3', 'R4'].map(pill => (
                                                    <button key={pill} type="button" className="notation-pill" onClick={() => insertAtCursor(`${pill} `)}>{pill}</button>
                                                ))}
                                            </div>
                                            <div className="notation-pill-list cursor-controls-list" style={{ marginTop: '12px', borderTop: '1px solid #d0d4d8', paddingTop: '12px' }}>

                                                {navigationPills.map((pill) => (
                                                    <button
                                                        key={pill.label}
                                                        type="button"
                                                        className={`notation-pill ${['-', '/', ',', '*', '(', ')', '|'].includes(pill.label) ? 'notation-pill--large-symbol' : ''} ${pill.label === '←' || pill.label === '→' ? 'cursor-arrow-pill' : ''}`}
                                                        onClick={() => {
                                                            const el = fingerTextareaRef.current;
                                                            if (!el) return;
                                                            if (pill.label === '←') return moveCursorInInput(el, -1, setFingerCursorPosition);
                                                            if (pill.label === '→') return moveCursorInInput(el, 1, setFingerCursorPosition);
                                                            if (pill.label === 'Del') return deleteInInput(el, handleFingerTextChange, setFingerCursorPosition);
                                                            if (pill.insert) insertAtCursor(pill.insert);
                                                        }}
                                                    >
                                                        {pill.label === 'Spc' ? t('addNotation.spc') : pill.label === 'Del' ? t('addNotation.del') : pill.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </>
                                    )}

                                    <div style={{ marginTop: '24px' }}>
                                        {(() => {
                                            const separatorIndices = getBreakdownIndices(beatsBreakdown);
                                            const isSwarEmpty = !noteText.trim();
                                            const numRows = Math.max(noteRows.length, bolRows.length, pakhawajBolRows.length, mridangamBolRows.length, lyricsRows.length, fingerRows.length, layakariRows.length);
                                            return (
                                                <>
                                                    {Array.from({ length: numRows }).map((_, rowIdx) => {
                                                        const row = noteRows[rowIdx] || Array(notesPerRow).fill('');
                                                        return (
                                                            <div key={rowIdx} style={{ marginBottom: '12px' }}>
                                                                <div className="notes-grid" style={{ gridTemplateColumns: buildGridColumns(row.length, separatorIndices) }}>
                                                                    {row.map((note, cellIdx) => {
                                                                        const cellIdxOverall = rowIdx * notesPerRow + cellIdx;
                                                                        const isCurrentIndex = cellIdxOverall === activeBeatIndex || (focusedCell && (focusedCell.row * notesPerRow + focusedCell.col) === cellIdxOverall);

                                                                        let displayValue = note;
                                                                        let onValChange = (v: string) => handleNoteCellChange(rowIdx, cellIdx, v);
                                                                        let focusType: any = 'swar';
                                                                        let isBolPrimary = false;

                                                                        if (isSwarEmpty) {
                                                                            if (activeTab === 'bol') {
                                                                                displayValue = bolRows[rowIdx]?.[cellIdx] || '';
                                                                                onValChange = (v) => handleBolCellChange(rowIdx, cellIdx, v);
                                                                                focusType = 'bol';
                                                                                isBolPrimary = true;
                                                                            } else if (activeTab === 'pakhawajBol') {
                                                                                displayValue = pakhawajBolRows[rowIdx]?.[cellIdx] || '';
                                                                                onValChange = (v) => handlePakhawajBolCellChange(rowIdx, cellIdx, v);
                                                                                focusType = 'pakhawajBol';
                                                                                isBolPrimary = true;
                                                                            } else if (activeTab === 'mridangamBol') {
                                                                                displayValue = mridangamBolRows[rowIdx]?.[cellIdx] || '';
                                                                                onValChange = (v) => handleMridangamBolCellChange(rowIdx, cellIdx, v);
                                                                                focusType = 'mridangamBol';
                                                                                isBolPrimary = true;
                                                                            } else if (activeTab === 'layakari') {
                                                                                displayValue = layakariRows[rowIdx]?.[cellIdx] || '';
                                                                                onValChange = (v) => handleLayakariCellChange(rowIdx, cellIdx, v);
                                                                                focusType = 'layakari';
                                                                                isBolPrimary = true;
                                                                            }
                                                                        }

                                                                        return (
                                                                            <React.Fragment key={`${rowIdx}-${cellIdx}`}>
                                                                                <div style={{
                                                                                    display: 'flex',
                                                                                    flexDirection: 'column',
                                                                                    gap: '4px',
                                                                                    alignSelf: 'flex-start',
                                                                                    ...(isCurrentIndex ? {
                                                                                        width: '86%',
                                                                                        backgroundColor: '#c2d2fd',
                                                                                        borderRadius: '8px',
                                                                                        boxSizing: 'border-box'
                                                                                    } : {})
                                                                                }}>
                                                                                    {(strokeText.trim().length > 0 && rowIdx === 0) && (
                                                                                        <input
                                                                                            className="note-input stroke-input-small"
                                                                                            style={{ fontSize: '11px', height: '28px', backgroundColor: isCurrentIndex ? 'transparent' : '#f9f9f9' }}
                                                                                            value={strokeRows[rowIdx]?.[cellIdx] || ''}
                                                                                            onChange={(e) => handleStrokeCellChange(rowIdx, cellIdx, e.target.value)}
                                                                                            onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: 'stroke' })}
                                                                                            placeholder="str"
                                                                                        />
                                                                                    )}
                                                                                    {(fingerText.trim().length > 0) && (
                                                                                        <input
                                                                                            className="note-input finger-input-small"
                                                                                            style={{ fontSize: '11px', height: '28px', backgroundColor: isCurrentIndex ? 'transparent' : '#fff7ed' }}
                                                                                            value={fingerRows[rowIdx]?.[cellIdx] || ''}
                                                                                            onChange={(e) => handleFingerCellChange(rowIdx, cellIdx, e.target.value)}
                                                                                            onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: 'finger' })}
                                                                                            placeholder=""
                                                                                        />
                                                                                    )}
                                                                                    <input
                                                                                        className={`note-input ${isBolPrimary ? 'bol-as-primary' : ''} ${mode === 'anchored' && anchorPattern?.[cellIdx]?.trim() ? 'anchor-locked' : ''}`}
                                                                                        value={displayValue}
                                                                                        onChange={(e) => onValChange(e.target.value)}
                                                                                        onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: focusType })}
                                                                                        readOnly={mode === 'anchored' && !!anchorPattern?.[cellIdx]?.trim() && !isBolPrimary}
                                                                                        style={{
                                                                                            ...(mode === 'anchored' && anchorPattern?.[cellIdx]?.trim() && !isBolPrimary ? {
                                                                                                backgroundColor: '#f5f5f5',
                                                                                                color: '#666',
                                                                                                cursor: 'not-allowed',
                                                                                                fontWeight: 'normal'
                                                                                            } : (isCurrentIndex ? { backgroundColor: 'transparent' } : {}))
                                                                                        }}
                                                                                    />
                                                                                    {(bolText.trim().length > 0 && !(isBolPrimary && activeTab === 'bol')) && (
                                                                                        <input
                                                                                            className="note-input bol-input-small"
                                                                                            style={{ fontSize: '11px', height: '28px', backgroundColor: isCurrentIndex ? 'transparent' : '#f0f4f8' }}
                                                                                            value={bolRows[rowIdx]?.[cellIdx] || ''}
                                                                                            onChange={(e) => handleBolCellChange(rowIdx, cellIdx, e.target.value)}
                                                                                            onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: 'bol' })}
                                                                                            placeholder=""
                                                                                        />
                                                                                    )}
                                                                                    {(pakhawajBolText.trim().length > 0 && !(isBolPrimary && activeTab === 'pakhawajBol')) && (
                                                                                        <input
                                                                                            className="note-input bol-input-small pakhawaj-input"
                                                                                            style={{ fontSize: '11px', height: '28px', backgroundColor: isCurrentIndex ? 'transparent' : '#f0f4f8' }}
                                                                                            value={pakhawajBolRows[rowIdx]?.[cellIdx] || ''}
                                                                                            onChange={(e) => handlePakhawajBolCellChange(rowIdx, cellIdx, e.target.value)}
                                                                                            onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: 'pakhawajBol' })}
                                                                                            placeholder=""
                                                                                        />
                                                                                    )}
                                                                                    {(mridangamBolText.trim().length > 0 && !(isBolPrimary && activeTab === 'mridangamBol')) && (
                                                                                        <input
                                                                                            className="note-input bol-input-small mridangam-input"
                                                                                            style={{ fontSize: '11px', height: '28px', backgroundColor: isCurrentIndex ? 'transparent' : '#f0f4f8' }}
                                                                                            value={mridangamBolRows[rowIdx]?.[cellIdx] || ''}
                                                                                            onChange={(e) => handleMridangamBolCellChange(rowIdx, cellIdx, e.target.value)}
                                                                                            onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: 'mridangamBol' })}
                                                                                            placeholder=""
                                                                                        />
                                                                                    )}
                                                                                    {(layakariText.trim().length > 0 && !(isBolPrimary && activeTab === 'layakari')) && (
                                                                                        <input
                                                                                            className="note-input bol-input-small layakari-input"
                                                                                            style={{ fontSize: '11px', height: '28px', backgroundColor: isCurrentIndex ? 'transparent' : '#f0f4f8' }}
                                                                                            value={layakariRows[rowIdx]?.[cellIdx] || ''}
                                                                                            onChange={(e) => handleLayakariCellChange(rowIdx, cellIdx, e.target.value)}
                                                                                            onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: 'layakari' })}
                                                                                            placeholder=""
                                                                                        />
                                                                                    )}
                                                                                </div>
                                                                                {separatorIndices.has(cellIdx) && (
                                                                                    <div style={{
                                                                                        width: '2px',
                                                                                        height: (() => {
                                                                                            const visibleRows = 1 + // Primary Row
                                                                                                (strokeText.trim().length > 0 ? 1 : 0) +
                                                                                                (fingerText.trim().length > 0 ? 1 : 0) +
                                                                                                (bolText.trim().length > 0 && !(isBolPrimary && activeTab === 'bol') ? 1 : 0) +
                                                                                                (pakhawajBolText.trim().length > 0 && !(isBolPrimary && activeTab === 'pakhawajBol') ? 1 : 0) +
                                                                                                (mridangamBolText.trim().length > 0 && !(isBolPrimary && activeTab === 'mridangamBol') ? 1 : 0) +
                                                                                                (layakariText.trim().length > 0 && !(isBolPrimary && activeTab === 'layakari') ? 1 : 0);
                                                                                            return (28 * visibleRows) + (4 * (visibleRows - 1));
                                                                                        })(),
                                                                                        backgroundColor: '#999',
                                                                                        margin: '0 4px',
                                                                                        // alignSelf: 'flex-start'
                                                                                    }} />
                                                                                )}
                                                                            </React.Fragment>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </>
                                            );
                                        })()}
                                    </div>

                                    <div className="fill-in-notes-footer">
                                        <button type="button" className="add-row-btn" onClick={handleAddRow}>{t('newExercise.addRow')}</button>
                                        {autoGenerate && (
                                            <button
                                                type="button"
                                                className="add-row-btn"
                                                onClick={handleAutoGenerate}
                                                disabled={isGenerating}
                                            >
                                                {isGenerating ? t('profile.saving') : t('newExercise.autoGenerate')}
                                            </button>
                                        )}
                                    </div>
                                    {generationError && (
                                        <div style={{ color: '#b00020', fontSize: '12px', marginTop: '8px', padding: '4px 0' }}>
                                            {generationError}
                                        </div>
                                    )}

                                    {noteRowsWithSections.length > 0 && (() => {
                                        const groupedSections: { section: 'arohan' | 'avarohan', rows: PatternRowWithSection[] }[] = [];
                                        let currentGroup: { section: 'arohan' | 'avarohan', rows: PatternRowWithSection[] } | null = null;

                                        noteRowsWithSections.forEach((item) => {
                                            if (!currentGroup || currentGroup.section !== item.section) {
                                                currentGroup = { section: item.section, rows: [] };
                                                groupedSections.push(currentGroup);
                                            }
                                            currentGroup.rows.push(item);
                                        });

                                        groupedSections.sort((a, b) => (a.section === 'arohan' && b.section === 'avarohan' ? -1 : a.section === 'avarohan' && b.section === 'arohan' ? 1 : 0));
                                        const separatorIndices = getBreakdownIndices(beatsBreakdown);
                                        const beats = parseInt(beatsPerCycle, 10) || 8;
                                        const noteSize = beats <= 8 ? '36px' : beats <= 12 ? '32px' : '28px';
                                        const noteFontSize = beats <= 8 ? '14px' : beats <= 12 ? '12px' : '11px';
                                        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 640;
                                        const maxFirstRowNotes = Math.max(
                                            ...(groupedSections
                                                .map((g) => g.rows?.[0]?.row?.filter((n) => n && String(n).trim() !== '').length ?? 0)
                                                .filter((n) => typeof n === 'number')),
                                            0,
                                        );
                                        const stackSections = isMobile && groupedSections.length === 2 && maxFirstRowNotes > 4;

                                        return (
                                            <div style={{ marginTop: '20px', borderTop: '1px solid #e0e0e0', paddingTop: '16px' }}>
                                                <div style={{
                                                    display: 'flex',
                                                    flexDirection: stackSections ? 'column' : 'row',
                                                    flexWrap: stackSections ? 'nowrap' : 'wrap',
                                                    gap: '16px',
                                                    alignItems: 'flex-start',
                                                }}>
                                                    {groupedSections.map((group) => (
                                                        <div
                                                            key={group.section}
                                                            style={{
                                                                ...(stackSections
                                                                    ? {
                                                                        flex: '0 0 auto',
                                                                        width: '100%',
                                                                        minWidth: 0,
                                                                        maxWidth: '100%',
                                                                    }
                                                                    : {
                                                                        flex: '1 1 140px',
                                                                        minWidth: '140px',
                                                                        maxWidth: '100%',
                                                                    }),
                                                            }}
                                                        >
                                                            <div style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                padding: '4px 10px',
                                                                backgroundColor: group.section === 'arohan' ? '#e3f2fd' : '#fce4ec',
                                                                borderRadius: '20px',
                                                                borderLeft: `3px solid ${group.section === 'arohan' ? '#2196f3' : '#e91e63'}`,
                                                                fontWeight: 600,
                                                                fontSize: '11px',
                                                                color: group.section === 'arohan' ? '#1565c0' : '#c62828',
                                                                textTransform: 'uppercase',
                                                                letterSpacing: '0.5px',
                                                                marginBottom: '12px',
                                                            }}>
                                                                {group.section === 'arohan' ? `↗ ${t('exerciseCollection.arohan')}` : `↘ ${t('exerciseCollection.avarohan')}`}
                                                            </div>
                                                            {strokeText.trim().length > 0 && (
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px', flexWrap: 'wrap', rowGap: '4px' }}>
                                                                    {(strokeRows[0] || Array(notesPerRow).fill('')).map((stroke, cellIdx) => (
                                                                        <React.Fragment key={`gen-stroke-${group.section}-${cellIdx}`}>
                                                                            <div
                                                                                className="generated-note-block"
                                                                                style={{
                                                                                    flex: '1 0 0',
                                                                                    minWidth: noteSize,
                                                                                    height: noteSize,
                                                                                    borderRadius: '6px',
                                                                                    backgroundColor: '#f9fafb',
                                                                                    display: 'flex',
                                                                                    alignItems: 'center',
                                                                                    justifyContent: 'center',
                                                                                    fontSize: 11,
                                                                                    fontWeight: 600,
                                                                                    color: stroke ? '#374151' : '#d1d5db',
                                                                                    userSelect: 'none',
                                                                                }}
                                                                            >
                                                                                {stroke || '–'}
                                                                            </div>
                                                                            {separatorIndices.has(cellIdx) && (
                                                                                <div style={{
                                                                                    width: '2px',
                                                                                    height: noteSize,
                                                                                    backgroundColor: '#999',
                                                                                    margin: '0 2px',
                                                                                    alignSelf: 'center',
                                                                                    flexShrink: 0,
                                                                                }} />
                                                                            )}
                                                                        </React.Fragment>
                                                                    ))}
                                                                </div>
                                                            )}
                                                            {group.rows.map((item, rowIdx) => (
                                                                <div key={`gen-${group.section}-${rowIdx}`} style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '14px', flexWrap: 'wrap', rowGap: '4px' }}>
                                                                    {item.row.map((note, cellIdx) => (
                                                                        <React.Fragment key={`gen-${group.section}-${rowIdx}-${cellIdx}`}>
                                                                            <div
                                                                                className="generated-note-block"
                                                                                style={{
                                                                                    flex: '1 0 0',
                                                                                    minWidth: noteSize,
                                                                                    height: noteSize,
                                                                                    borderRadius: '6px',
                                                                                    backgroundColor: '#fff',
                                                                                    display: 'flex',
                                                                                    alignItems: 'center',
                                                                                    justifyContent: 'center',
                                                                                    fontSize: noteFontSize,
                                                                                    fontWeight: 700,
                                                                                    color: note ? '#1a1a1a' : '#bbb',
                                                                                    userSelect: 'none',
                                                                                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                                                                                    position: 'relative'
                                                                                }}
                                                                            >
                                                                                {note ? renderSwarButtonContent(note) : '–'}
                                                                            </div>
                                                                            {separatorIndices.has(cellIdx) && (
                                                                                <div style={{
                                                                                    width: '2px',
                                                                                    height: noteSize,
                                                                                    backgroundColor: '#999',
                                                                                    margin: '0 2px',
                                                                                    alignSelf: 'center',
                                                                                    flexShrink: 0,
                                                                                }} />
                                                                            )}
                                                                        </React.Fragment>
                                                                    ))}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>
                        ) : (
                            <div>
                                <label className="form-label" style={{ display: 'block', marginBottom: '8px' }}>Fill in notes</label>
                                <div className="textarea-with-clear" style={{ width: '100%', marginBottom: '12px', position: 'relative' }}>
                                    {noteText.length > 0 && cursorPosition >= 0 && (
                                        <div
                                            ref={overlayRef}
                                            className="notation-cursor-indicator-overlay"
                                            style={{
                                                pointerEvents: 'none',
                                                zIndex: 5,
                                                fontFamily: 'inherit',
                                                fontWeight: 600,
                                                fontSize: '16px',
                                                lineHeight: '1.5',
                                                padding: '10px 12px',
                                                whiteSpace: 'pre-wrap',
                                                wordBreak: 'break-word',
                                                color: '#2d2d2d',
                                                userSelect: 'none',
                                                overflow: 'hidden',
                                                backgroundColor: 'transparent'
                                            }}
                                        >
                                            {noteText.split('').map((char, index) => {
                                                return (
                                                    <span
                                                        key={index}
                                                        className={index === cursorPosition ? 'notation-cursor-block' : undefined}
                                                        style={{
                                                            borderRadius: index === cursorPosition ? '3px' : '0',
                                                            padding: index === cursorPosition ? '1px 2px' : '0',
                                                            display: 'inline',
                                                        }}
                                                    >
                                                        {char}
                                                    </span>
                                                );
                                            })}
                                            {cursorPosition === noteText.length && (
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
                                        ref={noteTextareaRef}
                                        className={`form-input ${noteText.length > 0 && cursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                                        style={{ width: '100%', minHeight: '60px', resize: 'none', overflow: 'hidden !important', lineHeight: '1.5' }}
                                        placeholder={t('newExercise.enterNotesPlaceholder')}
                                        value={noteText}
                                        onChange={(e) => handleNoteTextChange(e.target.value)}
                                        onSelect={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                        onKeyUp={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                        onClick={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                        onFocus={(e) => setCursorPosition(e.currentTarget.selectionStart ?? e.currentTarget.value.length)}
                                        onScroll={(e) => {
                                            if (overlayRef.current) {
                                                overlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                            }
                                        }}
                                    />
                                </div>
                                {(() => {
                                    const separatorIndices = getBreakdownIndices(beatsBreakdown);
                                    return noteRows.map((row, rowIdx) => (
                                        <div key={rowIdx} className="notes-grid" style={{ marginBottom: '8px', gridTemplateColumns: buildGridColumns(row.length, separatorIndices) }}>
                                            {row.map((note, cellIdx) => {
                                                const cellIdxOverall = rowIdx * notesPerRow + cellIdx;
                                                const isCurrentIndex = cellIdxOverall === activeBeatIndex || (focusedCell && (focusedCell.row * notesPerRow + focusedCell.col) === cellIdxOverall);
                                                return (
                                                    <React.Fragment key={`${rowIdx}-${cellIdx}`}>
                                                        <input
                                                            className="note-input"
                                                            value={note}
                                                            onChange={(e) => handleNoteCellChange(rowIdx, cellIdx, e.target.value)}
                                                            onFocus={() => setFocusedCell({ row: rowIdx, col: cellIdx, type: 'swar' })}
                                                            placeholder={cellIdx % 2 === 0 ? "S" : "R"}
                                                            style={{
                                                                ...(isCurrentIndex ? {
                                                                    backgroundColor: '#c2d2fd',
                                                                    borderRadius: '8px',
                                                                    boxSizing: 'border-box'
                                                                } : {})
                                                            }}
                                                        />
                                                        {separatorIndices.has(cellIdx) && (
                                                            <div style={{
                                                                width: '2px',
                                                                alignSelf: 'stretch',
                                                                backgroundColor: '#999',
                                                                margin: '0 4px',
                                                            }} />
                                                        )}
                                                    </React.Fragment>
                                                );
                                            })}
                                        </div>
                                    ));
                                })()}
                                <div className="fill-in-notes-footer">
                                    <button type="button" className="add-row-btn" onClick={handleAddRow}>{t('newExercise.addRow')}</button>
                                    {autoGenerate && (
                                        <button
                                            type="button"
                                            className="add-row-btn"
                                            onClick={handleAutoGenerate}
                                            disabled={isGenerating}
                                        >
                                            {isGenerating ? t('profile.saving') : t('newExercise.autoGenerate')}
                                        </button>
                                    )}
                                </div>
                                {generationError && (
                                    <div style={{ color: '#b00020', fontSize: '12px', marginTop: '8px', padding: '4px 0' }}>
                                        {generationError}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Exercise Collection Dropdown (Only when editing) */}
                    {isEditMode && instructorId && (
                        <div className="new-ex-form-group" style={{ 
                            marginTop: '24px', 
                            borderTop: '1px solid #f1f5f9', 
                            paddingTop: '20px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px'
                        }}>
                            <label className="new-ex-label" style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '8px',
                                fontSize: '14px',
                                fontWeight: 600,
                                color: '#334155'
                            }}>
                                Exercise Collection
                                {loadingCollections && <div className="spinner-mini" style={{ width: '12px', height: '12px', border: '2px solid #ccc', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.6s linear infinite' }} />}
                            </label>
                            <select 
                                className="new-ex-input"
                                style={{ 
                                    width: '100%', 
                                    padding: '10px 12px', 
                                    borderRadius: '8px', 
                                    border: '1px solid #e2e8f0',
                                    fontSize: '14px',
                                    background: '#fff'
                                }}
                                value={targetCollectionId}
                                onChange={(e) => setTargetCollectionId(e.target.value)}
                            >
                                {collections.map(col => (
                                    <option key={col.id} value={col.id}>
                                        {col.title}
                                    </option>
                                ))}
                            </select>
                            <p style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                                Change which collection this exercise belongs to.
                            </p>
                        </div>
                    )}
                </div>

                <div className="new-exercise-modal-footer">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <label className="checkbox-label" style={{ margin: 0 }}>
                            <input
                                type="checkbox"
                                checked={autoGenerate}
                                onChange={(e) => {
                                    setAutoGenerate(e.target.checked);
                                    setGenerationError('');
                                }}
                            />
                            {t('newExercise.autoGenerate')}
                        </label>
                        <button className="btn-cancel" onClick={onClose}>{t('common.cancel')}</button>
                    </div>
                    <button className="btn-save" onClick={handleSave}>{isEditMode ? t('common.update') : t('common.save')}</button>
                </div>
            </div>
            {typeof document !== 'undefined' && openBolMenuId && bolMenuPos && createPortal(
                <div
                    id="bol-popup-menu"
                    className="bol-popup-menu"
                    style={{
                        top: bolMenuPos.top,
                        left: bolMenuPos.left,
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    {(() => {
                        const allGroups = [...TABLA_BOL_GROUPS, ...PAKHAVAJ_BOL_GROUPS, ...MRIDANGAM_BOL_GROUPS];
                        const group = allGroups.find(g => g.id === openBolMenuId);
                        if (!group || !('mainBol' in group)) return null;
                        const opts = [group.mainBol.en, ...group.additionalBols.map(b => b.en)];
                        return opts.map((opt, i, arr) => (
                            <React.Fragment key={opt}>
                                <button
                                    type="button"
                                    className="bol-popup-item"
                                    onClick={() => {
                                        insertAtCursor(opt);
                                        setOpenBolMenuId(null);
                                    }}
                                >
                                    {opt}
                                </button>
                                {i < arr.length - 1 && <div className="bol-popup-divider" />}
                            </React.Fragment>
                        ));
                    })()}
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
                                ? TABLA_BOL_GROUPS
                                : bolManageModalInstrument === 'pakhawaj'
                                ? PAKHAVAJ_BOL_GROUPS
                                : MRIDANGAM_BOL_GROUPS
                    }
                    customButtons={customBolByInstrument[bolManageModalInstrument]}
                    onSaveCustom={currentUser?.uid ? async (custom) => {
                        await setCustomBolButtons(currentUser.uid, bolManageModalInstrument!, custom);
                        setCustomBolByInstrument((prev) => ({ ...prev, [bolManageModalInstrument!]: custom }));
                    } : undefined}
                    onSave={() => setBolPrefsVersion((v) => v + 1)}
                />,
                document.body
            )}
        </div>,
        document.body
    );
};
export default NewExerciseModal;
