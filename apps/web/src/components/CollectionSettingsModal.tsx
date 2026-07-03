import React, { useState, useEffect, useRef } from 'react';
import { MdClose, MdContentCopy, MdDeleteOutline, MdKeyboardArrowDown, MdAdd } from 'react-icons/md';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import { getAllRaags, type RaagData } from '../services/raagService';
import './CollectionSettingsModal.css';

export interface LevelData {
    id: string;
    name: string;
    expanded: boolean;
    active: boolean;
    patternType: 'metronome' | 'tabla' | 'none';
    bpmVariants: string[];
    laya: string[];
    raag: string;
    practiceAmountType: 'time' | 'repetitions' | 'none';
    practiceAmountValue?: string[];
}

interface CollectionSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onNext: (data: any) => void;
    onPrevious?: () => void;
    initialLevels?: Array<{ id: string; name: string; patternType?: string; bpmVariants?: string[]; laya?: string | string[]; raag?: string; practiceAmountType?: 'time' | 'repetitions' | 'none'; practiceAmountValue?: string | string[] }>;
    isEditFlow?: boolean;
    collectionName?: string;
}

const defaultLevels: LevelData[] = [
    {
        id: 'beginner',
        name: 'Beginner',
        expanded: true,
        active: true,
        patternType: 'none',
        bpmVariants: [],
        laya: [],
        raag: '',
        practiceAmountType: 'none',
        practiceAmountValue: []
    },
    {
        id: 'intermediate',
        name: 'Intermediate',
        expanded: false,
        active: false,
        patternType: 'none',
        bpmVariants: [],
        laya: [],
        raag: '',
        practiceAmountType: 'none',
        practiceAmountValue: []
    },
    {
        id: 'advanced',
        name: 'Advanced',
        expanded: false,
        active: false,
        patternType: 'none',
        bpmVariants: [],
        laya: [],
        raag: '',
        practiceAmountType: 'none',
        practiceAmountValue: []
    }
];

const CollectionSettingsModal: React.FC<CollectionSettingsModalProps> = ({ isOpen, onClose, onNext, onPrevious, initialLevels, isEditFlow, collectionName }) => {
    const [levels, setLevels] = useState<LevelData[]>(defaultLevels);
    const [raags, setRaags] = useState<RaagData[]>([]);
    const levelCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
    const modalBodyRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;
        getAllRaags().then((list) => {
            if (!cancelled) setRaags(list);
        }).catch(() => { });
        return () => { cancelled = true; };
    }, [isOpen]);

    const [deleteConfirmation, setDeleteConfirmation] = useState<{
        isOpen: boolean;
        levelId: string | null;
        levelName: string;
    }>({ isOpen: false, levelId: null, levelName: '' });

    useEffect(() => {
        if (!isOpen) return;
        if (initialLevels === undefined) return; /* create flow: keep current state */
        if (initialLevels.length) {
            const mapped: LevelData[] = initialLevels.map((l, i) => ({
                id: l.id || String(i + 1),
                name: l.name || `Level ${i + 1}`,
                expanded: i === 0,
                active: true,
                patternType: (l.patternType === 'metronome' || l.patternType === 'tabla' || l.patternType === 'none' ? l.patternType : 'none') as 'metronome' | 'tabla' | 'none',
                bpmVariants: Array.isArray(l.bpmVariants) ? l.bpmVariants : [],
                laya: Array.isArray(l.laya) ? l.laya : (l.laya ? [l.laya] : []),
                raag: l.raag || '',
                practiceAmountType: l.practiceAmountType || 'none',
                practiceAmountValue: Array.isArray(l.practiceAmountValue) ? l.practiceAmountValue : (l.practiceAmountValue ? [l.practiceAmountValue] : [])
            }));
            setLevels(mapped);
        } else {
            setLevels(defaultLevels);
        }
    }, [isOpen, initialLevels]);

    if (!isOpen) return null;

    const toggleExpand = (id: string) => {
        const wasExpanded = levels.find(l => l.id === id)?.expanded;
        setLevels(levels.map(l => l.id === id
            ? { ...l, expanded: !l.expanded, active: !wasExpanded ? true : l.active }
            : l
        ));

        if (!wasExpanded) {
            setTimeout(() => {
                const cardElement = levelCardRefs.current.get(id);
                if (cardElement && modalBodyRef.current) {
                    const cardRect = cardElement.getBoundingClientRect();
                    const bodyRect = modalBodyRef.current.getBoundingClientRect();
                    const scrollTop = modalBodyRef.current.scrollTop;

                    const cardTop = cardRect.top - bodyRect.top + scrollTop;
                    const cardBottom = cardTop + cardRect.height;
                    const visibleTop = scrollTop;
                    const visibleBottom = scrollTop + bodyRect.height;

                    if (cardTop < visibleTop) {
                        modalBodyRef.current.scrollTo({
                            top: cardTop - 20,
                            behavior: 'smooth'
                        });
                    } else if (cardBottom > visibleBottom) {
                        modalBodyRef.current.scrollTo({
                            top: cardBottom - bodyRect.height + 20,
                            behavior: 'smooth'
                        });
                    }
                }
            }, 100);
        }
    };

    const requestDeleteLevel = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (levels.length <= 1) return;
        const level = levels.find(l => l.id === id);
        if (level) {
            setDeleteConfirmation({ isOpen: true, levelId: id, levelName: level.name });
        }
    };

    const confirmDeleteLevel = () => {
        if (deleteConfirmation.levelId) {
            setLevels(levels.filter(l => l.id !== deleteConfirmation.levelId));
            setDeleteConfirmation({ isOpen: false, levelId: null, levelName: '' });
        }
    };

    const closeDeleteConfirmation = () => {
        setDeleteConfirmation({ isOpen: false, levelId: null, levelName: '' });
    };

    const copyLevel = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const levelToCopy = levels.find(l => l.id === id);
        if (levelToCopy) {
            const newLevel = {
                ...levelToCopy,
                id: Date.now().toString(),
                name: `Level ${levels.length + 1}`,
                expanded: true,
                active: true
            };
            setLevels([...levels, newLevel]);
        }
    };

    const addLevel = () => {
        const newLevel: LevelData = {
            id: Date.now().toString(),
            name: `Level ${levels.length + 1}`,
            expanded: true,
            active: true,
            patternType: 'none',
            bpmVariants: [],
            laya: [],
            raag: '',
            practiceAmountType: 'none',
            practiceAmountValue: []
        };
        setLevels([...levels, newLevel]);
    };

    const updateLevel = (id: string, updates: Partial<LevelData>) => {
        setLevels(levels.map(l => l.id === id ? { ...l, ...updates } : l));
    };

    const BPM_OPTIONS = ['30', '60', '80', '100', '120'];

    const toggleBpm = (id: string, bpm: string) => {
        const level = levels.find(l => l.id === id);
        if (!level) return;
        const selected = level.bpmVariants.includes(bpm)
            ? level.bpmVariants.filter(b => b !== bpm)
            : [...level.bpmVariants, bpm];
        updateLevel(id, { bpmVariants: selected });
    };

    const togglePracticeAmountValue = (id: string, val: string) => {
        const level = levels.find(l => l.id === id);
        if (!level) return;
        const current = level.practiceAmountValue || [];
        const selected = current.includes(val)
            ? current.filter(v => v !== val)
            : [...current, val];
        updateLevel(id, { practiceAmountValue: selected });
    };

    const LAYA_OPTIONS = ['1x', '2x', '2.5x', '3x', '4x'];

    const toggleLaya = (id: string, layaVal: string) => {
        const level = levels.find(l => l.id === id);
        if (!level) return;
        const selected = level.laya.includes(layaVal)
            ? level.laya.filter(v => v !== layaVal)
            : [...level.laya, layaVal];
        updateLevel(id, { laya: selected });
    };

    const titlePrefix = isEditFlow ? 'Edit: ' : '';
    const namePart = collectionName ? `${collectionName} - ` : '';

    return (
        <>
            <div className="collection-settings-modal-overlay" onClick={onClose}>
                <div className="collection-settings-modal-content" onClick={(e) => e.stopPropagation()}>
                    {/* Header */}
                    <div className="collection-settings-modal-header">
                        <div className="step-indicator">3</div>
                        <h2 className="modal-title">{titlePrefix}{namePart}Collection settings</h2>
                        <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
                            <MdClose />
                        </button>
                    </div>

                    {/* Body - scrollable */}
                    <div className="collection-settings-modal-body" ref={modalBodyRef}>
                        <div className="collection-settings-modal-body-inner">
                            <div className="difficulty-header">
                                <span className="difficulty-title">Set difficulty levels</span>
                                {/* <button className="add-level-btn" onClick={addLevel}>
                                    <MdAdd /> Add level
                                </button> */}
                            </div>

                            {levels.map((level) => (
                                <div
                                    key={level.id}
                                    className="level-card"
                                    style={!level.active ? { backgroundColor: '#ebebeb' } : undefined}
                                    ref={(el) => {
                                        if (el) {
                                            levelCardRefs.current.set(level.id, el);
                                        } else {
                                            levelCardRefs.current.delete(level.id);
                                        }
                                    }}
                                >
                                    <div className="level-card-header" onClick={() => toggleExpand(level.id)}>
                                        <div className="level-title-group">
                                            <MdKeyboardArrowDown className={`collapse-icon ${level.expanded ? '' : 'collapsed'}`} />
                                            <span className="level-title" style={!level.active ? { color: '#666' } : undefined}>
                                                {level.name}
                                            </span>
                                        </div>
                                        <div className="level-actions">
                                            {/* <button className="action-icon-btn" onClick={(e) => copyLevel(level.id, e)} title="Duplicate level">
                                                <MdContentCopy />
                                            </button>
                                            <button className="action-icon-btn" onClick={(e) => requestDeleteLevel(level.id, e)} title="Delete level">
                                                <MdDeleteOutline />
                                            </button> */}
                                        </div>
                                    </div>

                                    {level.expanded && (
                                        <div className="level-card-body">
                                            {/* Pattern Type */}
                                            <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                                    <span style={{
                                                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                        width: '24px', height: '24px', borderRadius: '50%',
                                                        backgroundColor: '#ddd9f5', color: '#3d3580',
                                                        fontSize: '12px', fontWeight: 700, flexShrink: 0
                                                    }}>1</span>
                                                    <label className="level-label" style={{ margin: 0 }}>Practice with accompaniment:</label>
                                                </div>
                                                <div className="radio-group-control">
                                                    {(['metronome', 'tabla', 'none'] as const).map(type => (
                                                        <label key={type} className={`radio-option-label ${level.patternType === type ? 'selected' : ''}`}>
                                                            <input
                                                                type="radio"
                                                                name={`patternType-${level.id}`}
                                                                value={type}
                                                                checked={level.patternType === type}
                                                                onChange={() => updateLevel(level.id, { patternType: type })}
                                                                className="radio-input"
                                                            />
                                                            <span className="radio-text">
                                                                {type === 'metronome' ? 'Metronome' :
                                                                    type === 'tabla' ? 'Tabla' : 'None'}
                                                            </span>
                                                            <span className="radio-custom-circle"></span>
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Practice Amount Section */}
                                            {(() => {
                                                let stepNum = 2;
                                                return (
                                                    <>
                                                        <div className="practice-amount-section" style={{ marginTop: '4px' }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                                                <span style={{
                                                                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                                    width: '24px', height: '24px', borderRadius: '50%',
                                                                    backgroundColor: '#ddd9f5', color: '#3d3580',
                                                                    fontSize: '12px', fontWeight: 700, flexShrink: 0
                                                                }}>{stepNum++}</span>
                                                                <label className="level-label" style={{ margin: 0 }}>Practice based on:</label>
                                                            </div>
                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
                                                                <div className="radio-group-control">

                                                                    <label className={`radio-option-label ${level.practiceAmountType === 'repetitions' ? 'selected' : ''}`}>
                                                                        <input
                                                                            type="radio"
                                                                            name={`practiceAmountType-${level.id}`}
                                                                            value="repetitions"
                                                                            checked={level.practiceAmountType === 'repetitions'}
                                                                            onChange={() => updateLevel(level.id, { practiceAmountType: 'repetitions', practiceAmountValue: [] })}
                                                                            className="radio-input"
                                                                        />
                                                                        <span className="radio-text">Repetitions</span>
                                                                        <span className="radio-custom-circle"></span>
                                                                    </label>
                                                                    {/* <label className={`radio-option-label ${level.practiceAmountType === 'time' ? 'selected' : ''}`}>
                                                                    <input
                                                                        type="radio"
                                                                        name={`practiceAmountType-${level.id}`}
                                                                        value="time"
                                                                        checked={level.practiceAmountType === 'time'}
                                                                        onChange={() => updateLevel(level.id, { practiceAmountType: 'time', practiceAmountValue: [] })}
                                                                        className="radio-input"
                                                                    />
                                                                    <span className="radio-text">Time</span>
                                                                    <span className="radio-custom-circle"></span>
                                                                </label>
                                                            */}
                                                                    <label className={`radio-option-label ${level.practiceAmountType === 'none' ? 'selected' : ''}`}>
                                                                        <input
                                                                            type="radio"
                                                                            name={`practiceAmountType-${level.id}`}
                                                                            value="none"
                                                                            checked={level.practiceAmountType === 'none'}
                                                                            onChange={() => updateLevel(level.id, { practiceAmountType: 'none', practiceAmountValue: [] })}
                                                                            className="radio-input"
                                                                        />
                                                                        <span className="radio-text">None</span>
                                                                        <span className="radio-custom-circle"></span>
                                                                    </label>
                                                                </div>

                                                                {level.practiceAmountType === 'repetitions' && (
                                                                    <div style={{ marginTop: '8px' }}>
                                                                        <label className="level-label" style={{ marginBottom: '8px', display: 'block' }}>Repetitions:</label>
                                                                        <div className="bpm-selector" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                                                            {['10', '20', '50', '100', '200'].map(reps => (
                                                                                <button
                                                                                    key={reps}
                                                                                    type="button"
                                                                                    className={`bpm-option ${level.practiceAmountValue?.includes(reps) ? 'selected' : ''}`}
                                                                                    onClick={() => togglePracticeAmountValue(level.id, reps)}
                                                                                >
                                                                                    {reps}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                )}

                                                                {/* {level.practiceAmountType === 'time' && (
                                                                <div style={{ marginTop: '8px' }}>
                                                                    <label className="level-label" style={{ marginBottom: '8px', display: 'block' }}>Time in Minutes:</label>
                                                                    <div className="bpm-selector" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                                                        {['5', '10', '15', '30', '60'].map(time => (
                                                                            <button
                                                                                key={time}
                                                                                type="button"
                                                                                className={`bpm-option ${level.practiceAmountValue?.includes(time) ? 'selected' : ''}`}
                                                                                onClick={() => togglePracticeAmountValue(level.id, time)}
                                                                            >
                                                                                {time}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                             )} */}
                                                            </div>
                                                        </div>

                                                        {/* BPM Variants — only when Metronome or Tabla selected */}
                                                        {level.patternType !== 'none' && (
                                                            <div>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                                                    <span style={{
                                                                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                                        width: '24px', height: '24px', borderRadius: '50%',
                                                                        backgroundColor: '#ddd9f5', color: '#3d3580',
                                                                        fontSize: '12px', fontWeight: 700, flexShrink: 0
                                                                    }}>{stepNum++}</span>
                                                                    <label className="level-label" style={{ margin: 0 }}>BPM variants:</label>
                                                                </div>
                                                                <div className="bpm-selector">
                                                                    {BPM_OPTIONS.map(bpm => (
                                                                        <button
                                                                            key={bpm}
                                                                            type="button"
                                                                            className={`bpm-option ${level.bpmVariants.includes(bpm) ? 'selected' : ''}`}
                                                                            onClick={() => toggleBpm(level.id, bpm)}
                                                                        >
                                                                            {bpm}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Laya — always visible */}
                                                        <div>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                                                <span style={{
                                                                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                                    width: '24px', height: '24px', borderRadius: '50%',
                                                                    backgroundColor: '#ddd9f5', color: '#3d3580',
                                                                    fontSize: '12px', fontWeight: 700, flexShrink: 0
                                                                }}>{stepNum++}</span>
                                                                <label className="level-label" style={{ margin: 0 }}>Laya:</label>
                                                            </div>
                                                            <div className="laya-selector">
                                                                {LAYA_OPTIONS.map(layaVal => (
                                                                    <button
                                                                        key={layaVal}
                                                                        type="button"
                                                                        className={`laya-option ${level.laya.includes(layaVal) ? 'selected' : ''}`}
                                                                        onClick={() => toggleLaya(level.id, layaVal)}
                                                                    >
                                                                        {layaVal}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </>
                                                );
                                            })()}

                                            {/* Raag */}
                                            {/* <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                                    <span style={{
                                                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                        width: '24px', height: '24px', borderRadius: '50%',
                                                        backgroundColor: '#ddd9f5', color: '#3d3580',
                                                        fontSize: '12px', fontWeight: 700, flexShrink: 0
                                                    }}>5</span>
                                                    <label className="level-label" style={{ margin: 0 }}>Raag:</label>
                                                </div>
                                                <select
                                                    className="raag-select"
                                                    value={level.raag}
                                                    onChange={(e) => updateLevel(level.id, { raag: e.target.value })}
                                                >
                                                    <option value="" disabled>Select raag</option>
                                                    {raags.map((r) => (
                                                        <option key={r.id} value={r.id}>{r.name ?? r.id}</option>
                                                    ))}
                                                </select>
                                            </div> */}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Footer */}
                    < div className="collection-settings-modal-footer" >
                        <button className="btn-previous" onClick={onPrevious || onClose}>
                            {onPrevious ? 'Previous' : 'Cancel'}
                        </button>
                        <button className="btn-next" onClick={() => onNext({ levels })}>Next</button>
                    </div>
                </div>
            </div>

            <DeleteConfirmationModal
                isOpen={deleteConfirmation.isOpen}
                onClose={closeDeleteConfirmation}
                onConfirm={confirmDeleteLevel}
                title="Delete difficulty level"
                message="Are you sure you want to delete this level? This action cannot be undone."
                itemName={deleteConfirmation.levelName}
            />
        </>
    );
};

export default CollectionSettingsModal;
