import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { MdClose, MdDelete, MdMoreVert, MdChevronLeft } from 'react-icons/md';
import { useAuth } from '../contexts/AuthContext';
import { getAllRaags, getGatBandishEntries, type RaagData, type GatBandishEntry } from '../services/raagService';
import { getAllExercises, type ExerciseData } from '../services/exerciseService';
import { getAllExerciseCollections, type ExerciseCollectionData } from '../services/exerciseCollectionService';
import { getSharedItemIdsForStudent, getSharedItemIdsForInstructor } from '../services/shareService';
import { fetchUserData } from '../services/userService';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import './WeeklyPracticePlanModal.css';

/* ───────────────────────── Types ───────────────────────── */

export type PracticeContentType = 'raag' | 'song' | 'exercise';

export type PracticeAccompaniment = 'tabla' | 'metronome' | 'none';

export interface PracticeExercise {
    id: string;
    contentType: PracticeContentType;
    contentId: string;
    contentName: string;
    bpms: number[];
    repetitions: number;
    accompaniment: PracticeAccompaniment;
    parentContentId?: string;
}

export interface PracticePart {
    id: string;
    minutes: number;
    exercises: PracticeExercise[];
}

export interface WeeklyPracticePlanModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (parts: PracticePart[], selectedDate?: string) => void | Promise<void>;
    totalMinutes?: number;
    weekLabel?: string;
    weekDescription?: string;
    initialParts?: PracticePart[] | null;
    initialDate?: string;
    mode?: 'add' | 'edit';
    isSaving?: boolean;
}

/* ────────────────── helpers ────────────────── */

const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function getCurrentDate(locale: string): string {
    const today = new Date();
    return today.toLocaleDateString(locale === 'gu' ? 'gu-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

/* ───────── Time-bar colours ───────── */
export const PRACTICE_PLAN_PART_COLORS = [
    { bg: '#97B6FF', cardBg: '#E8EFFF', border: '#97B6FF', text: '#1E3A8A' },
    { bg: '#BF9FF5', cardBg: '#F3EDFC', border: '#BF9FF5', text: '#4C1D95' },
    { bg: '#6ADD90', cardBg: '#E8F9EE', border: '#6ADD90', text: '#14532D' },
    { bg: '#EA9ED5', cardBg: '#FDF2F9', border: '#EA9ED5', text: '#831843' },
    { bg: '#E1D97E', cardBg: '#FBF9E8', border: '#E1D97E', text: '#713F12' },
];

const PART_COLORS = PRACTICE_PLAN_PART_COLORS;

const WeeklyPracticePlanModal: React.FC<WeeklyPracticePlanModalProps> = ({
    isOpen,
    onClose,
    onSave,
    totalMinutes: initialTotal = 60,
    weekLabel,
    weekDescription,
    initialParts = null,
    initialDate,
    mode = 'add',
    isSaving = false,
}) => {
    const { t, i18n } = useTranslation();
    /* ──── state ──── */
    const [totalMinutes, setTotalMinutes] = useState(initialTotal);
    const [parts, setParts] = useState<PracticePart[]>(() => [
        { id: uid(), minutes: 10, exercises: [] },
        { id: uid(), minutes: 20, exercises: [] },
        { id: uid(), minutes: 30, exercises: [] },
    ]);
    const [planDate, setPlanDate] = useState<string>(() => getCurrentDate(i18n.language));
    const [selectedDateIso, setSelectedDateIso] = useState<string>(() => new Date().toISOString().slice(0, 10));

    const { currentUser } = useAuth();

    const [raagItems, setRaagItems] = useState<RaagData[]>([]);
    const [songItems, setSongItems] = useState<RaagData[]>([]);
    const [exerciseItems, setExerciseItems] = useState<Array<{ id: string; name: string; description?: string }>>([]);
    const [loadingLibrary, setLoadingLibrary] = useState(false);

    const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
    const [selectedParentName, setSelectedParentName] = useState<string>('');
    const [compositionItems, setCompositionItems] = useState<Array<{ id: string; name: string; description?: string }>>([]);
    const [isSelectingComposition, setIsSelectingComposition] = useState(false);
    const [selectedCompositionIds, setSelectedCompositionIds] = useState<string[]>([]);
    const [selectedCompositionNames, setSelectedCompositionNames] = useState<Record<string, string>>({});
    const [loadingList, setLoadingList] = useState(false);

    const [activePartId, setActivePartId] = useState<string | null>(null);
    const [showAssignmentSelector, setShowAssignmentSelector] = useState(false);
    const [selectorStep, setSelectorStep] = useState<'type' | 'list' | 'settings'>('type');
    const [selectedContentType, setSelectedContentType] = useState<PracticeContentType | null>(null);
    const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
    const [selectedContentName, setSelectedContentName] = useState<string>('');
    const [selectedBpms, setSelectedBpms] = useState<number[]>([30]);
    const [selectedRepetitions, setSelectedRepetitions] = useState<number>(5);
    const [selectedAccompaniment, setSelectedAccompaniment] = useState<PracticeAccompaniment>('tabla');
    const [openAssignmentMenu, setOpenAssignmentMenu] = useState<{ partId: string; exId: string } | null>(null);
    const [editingAssignment, setEditingAssignment] = useState<{ partId: string; exId: string } | null>(null);
    const [removeAssignmentConfirmation, setRemoveAssignmentConfirmation] = useState<{
        partId: string;
        exId: string;
        exName: string;
    } | null>(null);
    const [removePartConfirmation, setRemovePartConfirmation] = useState<{
        partId: string;
        partMinutes: number;
    } | null>(null);

    const barRef = useRef<HTMLDivElement>(null);
    const draggingIdx = useRef<number | null>(null);

    const sumMinutes = parts.reduce((s, p) => s + p.minutes, 0);

    useEffect(() => {
        if (isOpen) {
            setTotalMinutes(initialTotal);
            setPlanDate(getCurrentDate(i18n.language));
            setSelectedDateIso(initialDate ?? new Date().toISOString().slice(0, 10));
            if (initialParts && initialParts.length > 0) {
                setParts(
                    initialParts.map((p) => ({
                        ...p,
                        exercises: p.exercises.map((ex) => ({ ...ex })),
                    })),
                );
            } else {
                setParts([
                    { id: uid(), minutes: 10, exercises: [] },
                    { id: uid(), minutes: 20, exercises: [] },
                    { id: uid(), minutes: 30, exercises: [] },
                ]);
            }

            const loadLibrary = async () => {
                try {
                    setLoadingLibrary(true);
                    const ownerId = currentUser?.uid;

                    const [raags, songs, exercises, exerciseCollections, userData] = await Promise.all([
                        getAllRaags('raags'),
                        getAllRaags('songs'),
                        getAllExercises(),
                        getAllExerciseCollections(),
                        ownerId ? fetchUserData(ownerId) : Promise.resolve(null)
                    ]);

                    let sharedRaagIds: string[] = [];
                    let sharedSongIds: string[] = [];
                    let sharedExerciseCollectionIds: string[] = [];

                    if (ownerId && userData) {
                        if (userData.accountType === 'Student') {
                            [sharedRaagIds, sharedSongIds, sharedExerciseCollectionIds] = await Promise.all([
                                getSharedItemIdsForStudent(ownerId, 'raag'),
                                getSharedItemIdsForStudent(ownerId, 'song'),
                                getSharedItemIdsForStudent(ownerId, 'exerciseCollection'),
                            ]);
                        } else if (userData.accountType === 'Instructor') {
                            [sharedRaagIds, sharedSongIds, sharedExerciseCollectionIds] = await Promise.all([
                                getSharedItemIdsForInstructor(ownerId, 'raag'),
                                getSharedItemIdsForInstructor(ownerId, 'song'),
                                getSharedItemIdsForInstructor(ownerId, 'exerciseCollection'),
                            ]);
                        }
                    }

                    const filterByItems = <T extends { id: string; createdBy?: string; isSystemDefault?: boolean }>(
                        items: T[],
                        sharedIds: string[] = []
                    ): T[] => {
                        if (!ownerId) return items;
                        return items.filter(
                            (item) => {
                                const isOwn = item.createdBy === ownerId;
                                const isShared = sharedIds.includes(item.id);
                                const isSystem = item.isSystemDefault === true || !item.createdBy;
                                if (isOwn || isShared) return true;
                                if (userData?.accountType === 'Student') return false;
                                return isSystem;
                            }
                        );
                    };

                    const allFetchedItems = [...raags, ...songs];
                    const itemsMap = new Map<string, RaagData>();
                    allFetchedItems.forEach((item) => {
                        if (!itemsMap.has(item.id)) {
                            itemsMap.set(item.id, item);
                        }
                    });

                    const combinedRaags = Array.from(itemsMap.values())
                        .filter(raag => !raag.musicSubStyleTypes?.some(t => t.toLowerCase() === 'songs'));
                    const combinedSongs = Array.from(itemsMap.values())
                        .filter(raag => raag.musicSubStyleTypes?.some(t => t.toLowerCase() === 'songs'));

                    setRaagItems(filterByItems(combinedRaags, sharedRaagIds));
                    setSongItems(filterByItems(combinedSongs, sharedSongIds));

                    const filteredExercises = filterByItems(exercises);
                    const filteredCollections = filterByItems(exerciseCollections, sharedExerciseCollectionIds);

                    const exerciseOptions: Array<{ id: string; name: string; description?: string }> = [
                        ...filteredExercises.map((ex) => ({
                            id: ex.id,
                            name: ex.title,
                            description: ex.description || '',
                        })),
                        ...filteredCollections.map((col: ExerciseCollectionData) => ({
                            id: col.id,
                            name: col.title,
                            description: col.description || '',
                        })),
                    ];

                    setExerciseItems(exerciseOptions);
                } catch (e) {
                    console.error('Error loading raag/song library for practice plan:', e);
                } finally {
                    setLoadingLibrary(false);
                }
            };

            void loadLibrary();
        }
    }, [isOpen, initialTotal, initialDate, i18n.language]);

    const resetSelector = () => {
        setShowAssignmentSelector(false);
        setSelectorStep('type');
        setSelectedContentType(null);
        setSelectedContentId(null);
        setSelectedContentName('');
        setSelectedBpms([30]);
        setSelectedRepetitions(5);
        setSelectedAccompaniment('tabla');
        setActivePartId(null);
        setEditingAssignment(null);
        setSelectedParentId(null);
        setSelectedParentName('');
        setCompositionItems([]);
        setIsSelectingComposition(false);
        setSelectedCompositionIds([]);
        setSelectedCompositionNames({});
        setLoadingList(false);
        setOpenAssignmentMenu(null);
    };

    const bpmOptions = [30, 60, 80, 100, 120, 160, 180];

    const buildContentList = (type: PracticeContentType) => {
        if (type === 'exercise') {
            return exerciseItems;
        }

        if (isSelectingComposition && (type === 'raag' || type === 'song')) {
            return compositionItems;
        }

        if (type === 'raag') {
            return raagItems.map((raag) => ({
                id: raag.id,
                name: raag.name,
                description: raag.description,
            }));
        }

        return songItems.map((song) => ({
            id: song.id,
            name: song.name,
            description: song.description,
        }));
    };

    const handleStartAddAssignment = (partId: string) => {
        setActivePartId(partId);
        setShowAssignmentSelector(true);
        setSelectorStep('type');
        setSelectedContentType(null);
        setSelectedContentId(null);
        setSelectedContentName('');
        setSelectedBpms([30]);
        setSelectedRepetitions(5);
        setSelectedAccompaniment('tabla');
        setEditingAssignment(null);
        setSelectedParentId(null);
        setSelectedParentName('');
        setCompositionItems([]);
        setIsSelectingComposition(false);
        setSelectedCompositionIds([]);
        setSelectedCompositionNames({});
        setLoadingList(false);
    };

    const handleConfirmAssignment = () => {
        if (!activePartId || !selectedContentType) return;

        const bpmsToUse = selectedBpms.length > 0 ? selectedBpms : [30];

        setParts((prev) =>
            prev.map((p) => {
                if (p.id !== activePartId) return p;

                if (editingAssignment && editingAssignment.partId === activePartId) {
                    const updatedExercises = p.exercises.map((ex) =>
                        ex.id === editingAssignment.exId
                            ? {
                                  ...ex,
                                  bpms: bpmsToUse,
                                  repetitions: selectedRepetitions,
                                  accompaniment: selectedAccompaniment,
                              }
                            : ex,
                    );
                    return {
                        ...p,
                        exercises: updatedExercises,
                    };
                }

                const toAdd: PracticeExercise[] = [];

                if (isSelectingComposition && (selectedContentType === 'raag' || selectedContentType === 'song')) {
                    if (!selectedParentId || selectedCompositionIds.length === 0) return p;

                    selectedCompositionIds.forEach((compId) => {
                        const compName =
                            selectedCompositionNames[compId] ||
                            compositionItems.find((c) => c.id === compId)?.name ||
                            'Composition';
                        toAdd.push({
                            id: uid(),
                            contentType: selectedContentType,
                            contentId: compId,
                            contentName: selectedParentName ? `${selectedParentName} — ${compName}` : compName,
                            bpms: bpmsToUse,
                            repetitions: selectedRepetitions,
                            accompaniment: selectedAccompaniment,
                            parentContentId: selectedParentId || undefined,
                        });
                    });
                } else {
                    if (!selectedContentId || !selectedContentName) return p;
                    toAdd.push({
                        id: uid(),
                        contentType: selectedContentType,
                        contentId: selectedContentId,
                        contentName: selectedContentName,
                        bpms: bpmsToUse,
                        repetitions: selectedRepetitions,
                        accompaniment: selectedAccompaniment,
                    });
                }

                return {
                    ...p,
                    exercises: [...p.exercises, ...toAdd],
                };
            }),
        );

        resetSelector();
    };

    /* ──── bar drag logic ──── */
    const handleDividerMouseDown = useCallback(
        (idx: number) => (e: React.MouseEvent) => {
            e.preventDefault();
            draggingIdx.current = idx;

            const move = (ev: MouseEvent) => {
                if (draggingIdx.current === null || !barRef.current) return;
                const rect = barRef.current.getBoundingClientRect();
                const x = ev.clientX - rect.left;
                const pct = Math.max(0, Math.min(1, x / rect.width));
                const cumulativeMinAtClick = pct * totalMinutes;

                setParts((prev) => {
                    const next = [...prev];
                    const i = draggingIdx.current!;
                    // Sum of all parts before i
                    const sumBefore = next.slice(0, i).reduce((s, p) => s + p.minutes, 0);
                    // Sum of all parts after i+1
                    const sumAfter = next.slice(i + 2).reduce((s, p) => s + p.minutes, 0);

                    let leftMin = Math.round(cumulativeMinAtClick - sumBefore);
                    const available = totalMinutes - sumBefore - sumAfter;

                    // Clamp: each part at least 5 min
                    leftMin = Math.max(5, Math.min(available - 5, leftMin));
                    const rightMin = available - leftMin;

                    next[i] = { ...next[i], minutes: leftMin };
                    next[i + 1] = { ...next[i + 1], minutes: rightMin };
                    return next;
                });
            };

            const up = () => {
                draggingIdx.current = null;
                window.removeEventListener('mousemove', move);
                window.removeEventListener('mouseup', up);
            };

            window.addEventListener('mousemove', move);
            window.addEventListener('mouseup', up);
        },
        [totalMinutes],
    );

    /* Touch drag support */
    const handleDividerTouchStart = useCallback(
        (idx: number) => (e: React.TouchEvent) => {
            e.preventDefault();
            draggingIdx.current = idx;

            const move = (ev: TouchEvent) => {
                if (draggingIdx.current === null || !barRef.current) return;
                const touch = ev.touches[0];
                const rect = barRef.current.getBoundingClientRect();
                const x = touch.clientX - rect.left;
                const pct = Math.max(0, Math.min(1, x / rect.width));
                const cumulativeMinAtClick = pct * totalMinutes;

                setParts((prev) => {
                    const next = [...prev];
                    const i = draggingIdx.current!;
                    const sumBefore = next.slice(0, i).reduce((s, p) => s + p.minutes, 0);
                    const sumAfter = next.slice(i + 2).reduce((s, p) => s + p.minutes, 0);
                    let leftMin = Math.round(cumulativeMinAtClick - sumBefore);
                    const available = totalMinutes - sumBefore - sumAfter;
                    leftMin = Math.max(5, Math.min(available - 5, leftMin));
                    const rightMin = available - leftMin;
                    next[i] = { ...next[i], minutes: leftMin };
                    next[i + 1] = { ...next[i + 1], minutes: rightMin };
                    return next;
                });
            };

            const end = () => {
                draggingIdx.current = null;
                window.removeEventListener('touchmove', move);
                window.removeEventListener('touchend', end);
            };

            window.addEventListener('touchmove', move, { passive: false });
            window.addEventListener('touchend', end);
        },
        [totalMinutes],
    );

    /* ──── part CRUD ──── */
    const addPart = () => {
        const newMin = 10;
        setParts((prev) => {
            if (prev.length === 0) return [{ id: uid(), minutes: totalMinutes, exercises: [] }];
            
            const next = [...prev];
            const lastIdx = next.length - 1;
            const lastPart = next[lastIdx];
            
            const canTake = lastPart.minutes - 5;
            const amountToTake = Math.min(newMin, canTake);
            
            if (amountToTake <= 0) {
                return prev;
            }

            next[lastIdx] = { ...lastPart, minutes: lastPart.minutes - amountToTake };
            next.push({ id: uid(), minutes: amountToTake, exercises: [] });
            return next;
        });
    };

    const removePart = (partId: string) => {
        setParts((prev) => {
            if (prev.length <= 1) return prev;
            const idx = prev.findIndex((p) => p.id === partId);
            if (idx < 0) return prev;
            const removed = prev[idx];
            const next = prev.filter((p) => p.id !== partId);
            if (next.length > 0) {
                const neighbourIdx = Math.min(idx, next.length - 1);
                next[neighbourIdx] = { ...next[neighbourIdx], minutes: next[neighbourIdx].minutes + removed.minutes };
            }
            return next;
        });
    };

    const removeExercise = (partId: string, exId: string) => {
        setParts((prev) =>
            prev.map((p) =>
                p.id === partId ? { ...p, exercises: p.exercises.filter((e) => e.id !== exId) } : p,
            ),
        );
        setOpenAssignmentMenu((current) =>
            current && current.partId === partId && current.exId === exId ? null : current,
        );
    };

    if (!isOpen) return null;

    const cumulativeOffsets: number[] = [];
    let cum = 0;
    for (let i = 0; i < parts.length; i++) {
        cum += parts[i].minutes;
        cumulativeOffsets.push(cum);
    }

    return (
        <div className="wpp-overlay" onClick={onClose}>
            <div className="wpp-modal" onClick={(e) => e.stopPropagation()}>
                {/* ── Header ── */}
                <div className="wpp-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 28px 8px' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                        <h2 className="wpp-title" style={{ fontSize: '1.25rem' }}>
                            {mode === 'edit' ? t('practicePlanModal.editAssignment') : t('practicePlanModal.addAssignment')}
                        </h2>
                        {mode === 'edit' && initialDate ? (
                            <label className="wpp-date-picker-wrap" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="wpp-date" style={{ fontSize: '0.9rem', fontWeight: 600, color: '#64748b' }}>
                                    {t('practicePlanModal.date')}:
                                </span>
                                <input
                                    type="date"
                                    className="wpp-date-input"
                                    value={selectedDateIso}
                                    onChange={(e) => setSelectedDateIso(e.target.value)}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #cbd5e1',
                                        fontSize: '0.9rem',
                                        color: '#334155',
                                    }}
                                />
                            </label>
                        ) : (
                            <span className="wpp-date" style={{ fontSize: '0.9rem', fontWeight: 600, color: '#64748b' }}>
                                ({planDate})
                            </span>
                        )}
                    </div>
                    <button className="wpp-close-btn" onClick={onClose} aria-label={t('practicePlanModal.close')}>
                        <MdClose />
                    </button>
                </div>

                <p className="wpp-subtitle" style={{ margin: '0 28px 16px', fontSize: '13px', color: '#94a3b8' }}>
                    {weekDescription || t('practicePlanModal.setWhatStudentShouldPractice')}
                </p>

                <div className="wpp-time-bar-section">
                    <div className="wpp-time-bar-header">
                        <span className="wpp-time-bar-label">
                            {t('practicePlanModal.distributeMinutes', { minutes: totalMinutes })}
                        </span>
                        <button className="wpp-add-part-link" onClick={addPart} type="button">
                            {t('practicePlanModal.addPart')}
                        </button>
                    </div>

                    <div className="wpp-time-bar" ref={barRef}>
                        {parts.map((part, i) => {
                            const color = PRACTICE_PLAN_PART_COLORS[i % PRACTICE_PLAN_PART_COLORS.length];
                            const widthPct = (part.minutes / totalMinutes) * 100;
                            return (
                                <React.Fragment key={part.id}>
                                    <div
                                        className="wpp-time-bar-segment"
                                        style={{
                                            width: `${widthPct}%`,
                                            backgroundColor: color.bg,
                                            color: color.text,
                                            borderColor: color.border,
                                            borderWidth: '1px'
                                        }}
                                    >
                                        {part.minutes} {t('practicePlanModal.min')}
                                    </div>
                                    {i < parts.length - 1 && (
                                        <div
                                            className="wpp-time-bar-divider"
                                            onMouseDown={handleDividerMouseDown(i)}
                                            onTouchStart={handleDividerTouchStart(i)}
                                            role="separator"
                                            aria-label={t('practicePlanModal.dragToAdjust', { a: i + 1, b: i + 2 })}
                                        >
                                            <div className="wpp-divider-line" />
                                            <div className="wpp-divider-line" />
                                        </div>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>
                </div>

                <div className="wpp-parts-list">
                    {parts.map((part, partIdx) => {
                        const color = PRACTICE_PLAN_PART_COLORS[partIdx % PRACTICE_PLAN_PART_COLORS.length];
                        return (
                            <div className="wpp-part-card" key={part.id} style={{ backgroundColor: color.cardBg, borderColor: color.border }}>
                                <div className="wpp-part-header">
                                    <span className="wpp-part-minutes" style={{ color: color.text }}>
                                        {part.minutes} {t('practicePlanModal.min')}
                                    </span>
                                    {parts.length > 1 && (
                                        <button
                                            className="wpp-part-delete-btn"
                                            onClick={() => setRemovePartConfirmation({ partId: part.id, partMinutes: part.minutes })}
                                            aria-label={t('practicePlanModal.deletePart')}
                                        >
                                            <MdDelete />
                                        </button>
                                    )}
                                </div>

                                {part.exercises.map((ex) => (
                                    <div className="wpp-assignment-card" key={ex.id}>
                                        <div className="wpp-assignment-header">
                                            <div className="wpp-assignment-title-block">
                                                <span className="wpp-assignment-type-pill">
                                                    {ex.contentType === 'raag'
                                                        ? t('students.raag')
                                                        : ex.contentType === 'song'
                                                        ? t('students.song')
                                                        : t('students.exercise')}
                                                </span>
                                                <span className="wpp-assignment-title">{ex.contentName}</span>
                                            </div>
                                            <div style={{ position: 'relative' }}>
                                                <button
                                                    className="wpp-assignment-menu-btn"
                                                    type="button"
                                                    aria-label={t('practicePlanModal.assignmentOptions')}
                                                    onClick={() => {
                                                        setOpenAssignmentMenu((current) =>
                                                            current &&
                                                            current.partId === part.id &&
                                                            current.exId === ex.id
                                                                ? null
                                                                : { partId: part.id, exId: ex.id },
                                                        );
                                                    }}
                                                >
                                                    <MdMoreVert />
                                                </button>
                                                {openAssignmentMenu &&
                                                    openAssignmentMenu.partId === part.id &&
                                                    openAssignmentMenu.exId === ex.id && (
                                                        <div className="wpp-assignment-menu">
                                                            <button
                                                                type="button"
                                                                className="wpp-assignment-menu-item"
                                                                onClick={() => {
                                                                    setEditingAssignment({ partId: part.id, exId: ex.id });
                                                                    setActivePartId(part.id);
                                                                    setSelectedContentType(ex.contentType);
                                                                    setSelectedContentId(ex.contentId);
                                                                    setSelectedContentName(ex.contentName);
                                                                    setSelectedBpms(ex.bpms);
                                                                    setSelectedRepetitions(ex.repetitions);
                                                                    setSelectedAccompaniment(ex.accompaniment);
                                                                    setSelectedParentId(null);
                                                                    setSelectedParentName('');
                                                                    setCompositionItems([]);
                                                                    setIsSelectingComposition(false);
                                                                    setSelectedCompositionIds([]);
                                                                    setSelectedCompositionNames({});
                                                                    setLoadingList(false);
                                                                    setShowAssignmentSelector(true);
                                                                    setSelectorStep('settings');
                                                                    setOpenAssignmentMenu(null);
                                                                }}
                                                            >
                                                                {t('practicePlanModal.editAssignmentItem')}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="wpp-assignment-menu-item danger"
                                                                onClick={() => {
                                                                    setRemoveAssignmentConfirmation({
                                                                        partId: part.id,
                                                                        exId: ex.id,
                                                                        exName: ex.contentName,
                                                                    });
                                                                    setOpenAssignmentMenu(null);
                                                                }}
                                                            >
                                                                {t('practicePlanModal.removeAssignment')}
                                                            </button>
                                                        </div>
                                                    )}
                                            </div>
                                        </div>
                                        <div className="wpp-assignment-meta">
                                            <span className="wpp-assignment-meta-chip">
                                                BPM {ex.bpms.join(', ')}
                                            </span>
                                            <span className="wpp-assignment-meta-chip">{ex.repetitions} {t('practicePlanModal.repetitions')}</span>
                                            <span className="wpp-assignment-meta-chip">
                                                {ex.accompaniment === 'tabla'
                                                    ? t('students.tabla')
                                                    : ex.accompaniment === 'metronome'
                                                    ? t('students.metronome')
                                                    : t('practicePlanModal.noAccompaniment')}
                                            </span>
                                        </div>
                                    </div>
                                ))}

                                <button
                                    className="wpp-add-exercise-link"
                                    onClick={() => handleStartAddAssignment(part.id)}
                                    type="button"
                                >
                                    {t('practicePlanModal.addAssignmentBtn')}
                                </button>
                            </div>
                        );
                    })}
                </div>

                <div className="wpp-footer">
                    <button className="wpp-cancel-btn" onClick={onClose} type="button" disabled={isSaving}>
                        {t('practicePlanModal.cancel')}
                    </button>
                    <button
                        className={`wpp-save-btn ${isSaving ? 'wpp-save-btn--loading' : ''}`}
                        onClick={() => onSave(parts, mode === 'edit' && initialDate ? selectedDateIso : undefined)}
                        type="button"
                        disabled={isSaving}
                    >
                        {isSaving ? (
                            <>
                                <span className="wpp-save-btn-spinner" aria-hidden />
                                {t('practicePlanModal.saving')}
                            </>
                        ) : (
                            t('practicePlanModal.save')
                        )}
                    </button>
                </div>

                {showAssignmentSelector && (() => {
                    const activePart = parts.find((p) => p.id === activePartId);
                    const activePartMinutes = activePart?.minutes ?? 0;
                    const activePartIdx = activePart ? parts.findIndex((p) => p.id === activePartId) : 0;
                    const activePartColor = PRACTICE_PLAN_PART_COLORS[activePartIdx % PRACTICE_PLAN_PART_COLORS.length];
                    return (
                    <div className="wpp-selector-overlay" onClick={resetSelector}>
                        <div
                            className="wpp-selector-modal"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="wpp-selector-header-row">
                                <div className="wpp-selector-header-left">
                                    {selectorStep !== 'type' && (
                                        <button
                                            type="button"
                                            className="wpp-selector-back-btn"
                                            onClick={() => {
                                                if (selectorStep === 'settings') {
                                                    setSelectorStep('list');
                                                } else if (selectorStep === 'list') {
                                                    if (isSelectingComposition && (selectedContentType === 'raag' || selectedContentType === 'song')) {
                                                        setIsSelectingComposition(false);
                                                        setSelectedCompositionIds([]);
                                                        setSelectedCompositionNames({});
                                                        setCompositionItems([]);
                                                    } else {
                                                        setSelectorStep('type');
                                                        setSelectedContentType(null);
                                                    }
                                                }
                                            }}
                                        >
                                            <MdChevronLeft />
                                        </button>
                                    )}
                                    <h3 className="wpp-selector-title">
                                        {selectorStep === 'type'
                                            ? t('practicePlanModal.chooseAssignmentType')
                                            : selectorStep === 'list'
                                            ? selectedContentType === 'raag'
                                                ? isSelectingComposition
                                                    ? t('practicePlanModal.selectComposition')
                                                    : t('practicePlanModal.selectRaag')
                                                : selectedContentType === 'song'
                                                ? isSelectingComposition
                                                    ? t('practicePlanModal.selectComposition')
                                                    : t('practicePlanModal.selectSong')
                                                : t('practicePlanModal.selectExercise')
                                            : editingAssignment
                                            ? t('practicePlanModal.editAssignmentSettings')
                                            : t('practicePlanModal.practiceSettings')}
                                    </h3>
                                </div>
                                <span
                                    className="wpp-selector-minutes-badge"
                                    style={{
                                        backgroundColor: activePartColor.bg,
                                        color: activePartColor.text,
                                        borderColor: activePartColor.border,
                                    }}
                                >
                                    {activePartMinutes} / {totalMinutes} {t('practicePlanModal.min')}
                                </span>
                            </div>

                            {selectorStep === 'type' && (
                                <div className="wpp-selector-step">
                                    <div className="wpp-selector-options">
                                        <button
                                            type="button"
                                            className="wpp-selector-option"
                                            onClick={() => {
                                                setSelectedContentType('raag');
                                                setSelectorStep('list');
                                            }}
                                        >
                                            {t('students.raag')}
                                        </button>
                                        <button
                                            type="button"
                                            className="wpp-selector-option"
                                            onClick={() => {
                                                setSelectedContentType('song');
                                                setSelectorStep('list');
                                            }}
                                        >
                                            {t('students.song')}
                                        </button>
                                        <button
                                            type="button"
                                            className="wpp-selector-option"
                                            onClick={() => {
                                                setSelectedContentType('exercise');
                                                setSelectorStep('list');
                                            }}
                                        >
                                            {t('students.exercise')}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {selectorStep === 'list' && selectedContentType && (
                                <div className="wpp-selector-step">
                                    {isSelectingComposition && (selectedContentType === 'raag' || selectedContentType === 'song') && (
                                        <button
                                            type="button"
                                            className="wpp-selector-select-all"
                                            onClick={() => {
                                                const allIds = compositionItems.map((c) => c.id);
                                                const allSelected =
                                                    allIds.length > 0 &&
                                                    allIds.every((id) => selectedCompositionIds.includes(id));
                                                if (allSelected) {
                                                    setSelectedCompositionIds([]);
                                                    setSelectedCompositionNames({});
                                                } else {
                                                    setSelectedCompositionIds(allIds);
                                                    const names: Record<string, string> = {};
                                                    compositionItems.forEach((c) => {
                                                        names[c.id] = c.name;
                                                    });
                                                    setSelectedCompositionNames(names);
                                                }
                                            }}
                                        >
                                            {(() => {
                                                const allIds = compositionItems.map((c) => c.id);
                                                const allSelected =
                                                    allIds.length > 0 &&
                                                    allIds.every((id) => selectedCompositionIds.includes(id));
                                                return allSelected ? t('practicePlanModal.deselectAll') : t('practicePlanModal.selectAll');
                                            })()}
                                        </button>
                                    )}
                                    <div className="wpp-selector-list">
                                        {loadingLibrary || loadingList ? (
                                            <div className="wpp-selector-loading">Loading...</div>
                                        ) : (
                                            buildContentList(selectedContentType).map((item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    className={`wpp-selector-list-item ${
                                                        (!isSelectingComposition && selectedParentId === item.id) ||
                                                        (isSelectingComposition && selectedCompositionIds.includes(item.id))
                                                            ? 'selected'
                                                            : ''
                                                    }`}
                                                    onClick={async () => {
                                                        // Exercises: single step (no compositions)
                                                        if (selectedContentType === 'exercise') {
                                                            setSelectedContentId(item.id);
                                                            setSelectedContentName(item.name);
                                                            setSelectorStep('settings');
                                                            return;
                                                        }

                                                        // Raag / Song: 2-step (parent -> compositions)
                                                        if (!isSelectingComposition) {
                                                            setSelectedParentId(item.id);
                                                            setSelectedParentName(item.name);
                                                            setLoadingList(true);
                                                            try {
                                                                const entries: GatBandishEntry[] =
                                                                    await getGatBandishEntries(
                                                                        item.id,
                                                                        selectedContentType === 'song' ? 'songs' : 'raags',
                                                                    );
                                                                const comps = entries.map((entry) => ({
                                                                    id: entry.id || '',
                                                                    name: entry.name || 'Composition',
                                                                    description: [
                                                                        entry.type,
                                                                        entry.taal,
                                                                        entry.laya,
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(' • ') || undefined,
                                                                })).filter((c) => c.id);
                                                                setCompositionItems(comps);
                                                                setIsSelectingComposition(true);
                                                            } catch (e) {
                                                                console.error('Error loading compositions:', e);
                                                                setCompositionItems([]);
                                                                setIsSelectingComposition(true);
                                                            } finally {
                                                                setLoadingList(false);
                                                            }
                                                        } else {
                                                            setSelectedCompositionIds((prev) =>
                                                                prev.includes(item.id)
                                                                    ? prev.filter((id) => id !== item.id)
                                                                    : [...prev, item.id],
                                                            );
                                                            setSelectedCompositionNames((prev) => ({
                                                                ...prev,
                                                                [item.id]: item.name,
                                                            }));
                                                        }
                                                    }}
                                                >
                                                    {isSelectingComposition && (selectedContentType === 'raag' || selectedContentType === 'song') && (
                                                        <span
                                                            className={`wpp-selector-checkbox ${
                                                                selectedCompositionIds.includes(item.id) ? 'checked' : ''
                                                            }`}
                                                        >
                                                            {selectedCompositionIds.includes(item.id) ? '✓' : ''}
                                                        </span>
                                                    )}
                                                    <span className="wpp-selector-list-title">{item.name}</span>
                                                    {item.description && (
                                                        <span className="wpp-selector-list-description">
                                                            {item.description}
                                                        </span>
                                                    )}
                                                </button>
                                            ))
                                        )}
                                    </div>

                                    {isSelectingComposition && (selectedContentType === 'raag' || selectedContentType === 'song') && (
                                        <div className="wpp-selector-footer">
                                            <button
                                                type="button"
                                                className="wpp-selector-cancel"
                                                onClick={resetSelector}
                                            >
                                                {t('practicePlanModal.cancel')}
                                            </button>
                                            <button
                                                type="button"
                                                className="wpp-selector-confirm"
                                                disabled={selectedCompositionIds.length === 0}
                                                onClick={() => {
                                                    if (selectedCompositionIds.length > 0) {
                                                        setSelectorStep('settings');
                                                    }
                                                }}
                                            >
                                                {t('exerciseModal.next')}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {selectorStep === 'settings' && selectedContentType && (
                                <div className="wpp-selector-step">
                                    <div className="wpp-settings-group">
                                        <span className="wpp-settings-label">{t('practicePlanModal.practiceWithAccompaniment')}</span>
                                        <div className="wpp-settings-radio-row">
                                            <label className="wpp-radio-pill">
                                                <input
                                                    type="radio"
                                                    name="accompaniment"
                                                    checked={selectedAccompaniment === 'tabla'}
                                                    onChange={() => setSelectedAccompaniment('tabla')}
                                                />
                                                <span>{t('students.tabla')}</span>
                                            </label>
                                            <label className="wpp-radio-pill">
                                                <input
                                                    type="radio"
                                                    name="accompaniment"
                                                    checked={selectedAccompaniment === 'metronome'}
                                                    onChange={() => setSelectedAccompaniment('metronome')}
                                                />
                                                <span>{t('students.metronome')}</span>
                                            </label>
                                            <label className="wpp-radio-pill">
                                                <input
                                                    type="radio"
                                                    name="accompaniment"
                                                    checked={selectedAccompaniment === 'none'}
                                                    onChange={() => setSelectedAccompaniment('none')}
                                                />
                                                <span>{t('students.none')}</span>
                                            </label>
                                        </div>
                                    </div>

                                    <div className="wpp-settings-group">
                                        <span className="wpp-settings-label">BPM</span>
                                        <div className="wpp-bpm-pills">
                                            {bpmOptions.map((bpm) => {
                                                const isActive = selectedBpms.includes(bpm);
                                                return (
                                                    <button
                                                        key={bpm}
                                                        type="button"
                                                        className={`wpp-bpm-pill ${isActive ? 'active' : ''}`}
                                                        onClick={() => {
                                                            setSelectedBpms((prev) => {
                                                                if (prev.includes(bpm)) {
                                                                    const next = prev.filter((v) => v !== bpm);
                                                                    return next.length > 0 ? next : [bpm];
                                                                }
                                                                return [...prev, bpm].sort((a, b) => a - b);
                                                            });
                                                        }}
                                                    >
                                                        {bpm}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="wpp-settings-group">
                                        <span className="wpp-settings-label">{t('practicePlanModal.numberOfRepetitions')}</span>
                                        <select
                                            className="wpp-repetitions-select"
                                            value={selectedRepetitions}
                                            onChange={(e) => setSelectedRepetitions(Number(e.target.value))}
                                        >
                                            {Array.from({ length: 20 }).map((_, idx) => {
                                                const value = idx + 1;
                                                return (
                                                    <option key={value} value={value}>
                                                        {value}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>

                                    <div className="wpp-selector-footer">
                                        <button
                                            type="button"
                                            className="wpp-selector-cancel"
                                            onClick={resetSelector}
                                        >
                                            {t('practicePlanModal.cancel')}
                                        </button>
                                        <button
                                            type="button"
                                            className="wpp-selector-confirm"
                                            onClick={handleConfirmAssignment}
                                        >
                                            {t('practicePlanModal.saveAssignment')}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ); })()}

                <DeleteConfirmationModal
                    isOpen={!!removeAssignmentConfirmation}
                    onClose={() => setRemoveAssignmentConfirmation(null)}
                    onConfirm={() => {
                        if (removeAssignmentConfirmation) {
                            removeExercise(removeAssignmentConfirmation.partId, removeAssignmentConfirmation.exId);
                        }
                    }}
                    title={t('practicePlanModal.removeAssignmentTitle')}
                    message={t('practicePlanModal.removeAssignmentMessage')}
                    itemName={removeAssignmentConfirmation?.exName}
                />
                <DeleteConfirmationModal
                    isOpen={!!removePartConfirmation}
                    onClose={() => setRemovePartConfirmation(null)}
                    onConfirm={() => {
                        if (removePartConfirmation) {
                            removePart(removePartConfirmation.partId);
                        }
                    }}
                    title={t('practicePlanModal.removePartTitle')}
                    message={t('practicePlanModal.removePartMessage')}
                    itemName={removePartConfirmation ? `${removePartConfirmation.partMinutes} ${t('practicePlanModal.min')}` : undefined}
                />
            </div>
        </div>
    );
};

export default WeeklyPracticePlanModal;
