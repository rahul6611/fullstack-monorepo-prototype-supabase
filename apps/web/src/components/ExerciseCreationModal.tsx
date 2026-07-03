import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import DifferentExercisesImg from '../assets/As different exercises.png';
import AnchoredNotesImg from '../assets/With anchored notes.png';
import { handleFileUploadCloudinaryOnly } from '../services/mediaUploadService';
import { MdCheckCircle, MdCheck, MdClose, MdImage } from 'react-icons/md';
import { useRef } from 'react';
import './ExerciseCreationModal.css';

interface ExerciseCreationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onNext: (data: any) => void;
    onPrevious?: () => void;
    isEditMode?: boolean;
    initialData?: {
        collectionName?: string;
        patternType?: 'music' | 'percussion';
        creationMode?: 'different' | 'anchored';
        beatsPerCycle?: string;
        beatsBreakdown?: string;
        hasStroke?: boolean;
        patternInput?: string[];
        images?: Array<{ url: string; fileName: string }>;
    };
    category?: 'exercises' | 'laya' | 'tihai';
}

type PatternType = 'music' | 'percussion';
type CreationMode = 'different' | 'anchored';

const ExerciseCreationModal: React.FC<ExerciseCreationModalProps> = ({ isOpen, onClose, onNext, onPrevious, isEditMode = false, initialData, category = 'exercises' }) => {
    const { t } = useTranslation();
    const [collectionName, setCollectionName] = useState('');
    const [patternType, setPatternType] = useState<PatternType>('music');
    const [creationMode, setCreationMode] = useState<CreationMode>('different');
    const [beatsPerCycle, setBeatsPerCycle] = useState('8 (Adi Talam)');
    const [beatsBreakdown, setBeatsBreakdown] = useState('4/2/2');
    const [hasStroke, setHasStroke] = useState(false);
    const [patternInput, setPatternInput] = useState<string[]>(Array(8).fill(''));
    const [exerciseImages, setExerciseImages] = useState<Array<{ url: string; fileName: string }>>([]);
    const [imageUploading, setImageUploading] = useState(false);
    const [imageUploadProgress, setImageUploadProgress] = useState(0);
    const imageInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen && initialData) {
            if (initialData.collectionName !== undefined) setCollectionName(initialData.collectionName);
            if (initialData.patternType !== undefined) setPatternType(initialData.patternType);
            if (initialData.creationMode !== undefined) setCreationMode(initialData.creationMode);
            if (initialData.beatsPerCycle !== undefined) setBeatsPerCycle(initialData.beatsPerCycle);
            if (initialData.beatsBreakdown !== undefined) setBeatsBreakdown(initialData.beatsBreakdown);
            if (initialData.hasStroke !== undefined) setHasStroke(initialData.hasStroke);
            if (initialData.patternInput?.length) setPatternInput(initialData.patternInput);
            if (initialData.images?.length) setExerciseImages(initialData.images);
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handlePatternInputChange = (index: number, value: string) => {
        const newPattern = [...patternInput];
        newPattern[index] = value;
        setPatternInput(newPattern);
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImageUploading(true);
        setImageUploadProgress(0);
        try {
            await handleFileUploadCloudinaryOnly(
                file,
                (progress) => setImageUploadProgress(progress.progress),
                (result) => {
                    setExerciseImages(prev => [...prev, { url: result.url, fileName: result.fileName }]);
                    setImageUploading(false);
                    setImageUploadProgress(0);
                },
                (error) => {
                    console.error('Image upload failed:', error);
                    setImageUploading(false);
                    setImageUploadProgress(0);
                }
            );
        } catch {
            setImageUploading(false);
            setImageUploadProgress(0);
        }
        if (imageInputRef.current) imageInputRef.current.value = '';
    };

    const handleRemoveImage = (index: number) => {
        setExerciseImages(prev => prev.filter((_, i) => i !== index));
    };

    return (
        <div className="exercise-modal-overlay" onClick={onClose}>
            <div className="exercise-modal-content" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="exercise-modal-header">
                    <div className="step-indicator">2</div>
                    <h2 className="modal-title">
                        {isEditMode ? t('exerciseModal.editPrefix') : ''}
                        {category === 'laya' ? 'Laya Mode' : category === 'tihai' ? 'Tihai Mode' : t('exerciseModal.exerciseMode')}
                    </h2>
                    <button className="modal-close-btn" onClick={onClose} aria-label={t('exerciseModal.closeModal')}>
                        <MdClose />
                    </button>
                </div>

                {/* Body */}
                <div className="exercise-modal-body">
                    {/* Collection Name */}
                    <div className="form-group">
                        <div className="section-label-container">
                            <span className="step-badge">1</span>
                            <label className="form-label">{t('exerciseModal.collectionNameOptional')}</label>
                        </div>
                        <input
                            type="text"
                            className="form-input"
                            placeholder={t('exerciseModal.typeNameHere')}
                            value={collectionName}
                            onChange={(e) => setCollectionName(e.target.value)}
                        />
                    </div>
                    <div className="form-group">
                        <div className="section-label-container">
                            <span className="step-badge">2</span>
                            <label className="form-label">{t('exerciseModal.images', 'Images')}</label>
                        </div>
                        <div className="image-upload-grid">
                            {exerciseImages.map((img, idx) => (
                                <div key={idx} className="image-preview-card">
                                    <img src={img.url} alt={img.fileName} className="image-preview-img" />
                                    <button
                                        type="button"
                                        className="image-remove-btn"
                                        onClick={() => handleRemoveImage(idx)}
                                        aria-label="Remove image"
                                    >
                                        <MdClose size={14} />
                                    </button>
                                </div>
                            ))}
                            {exerciseImages.length < 1 && (
                                <button
                                    type="button"
                                    className="image-add-trigger"
                                    onClick={() => imageInputRef.current?.click()}
                                    disabled={imageUploading}
                                >
                                    <div className="image-add-icon-box">
                                        <MdImage size={22} />
                                    </div>
                                    <span className="image-add-text">
                                        {imageUploading ? `${Math.round(imageUploadProgress)}%` : t('exerciseModal.addImage', 'Add image')}
                                    </span>
                                </button>
                            )}
                        </div>
                        <input
                            ref={imageInputRef}
                            type="file"
                            accept="image/*,.webp,image/webp"
                            onChange={handleImageUpload}
                            style={{ display: 'none' }}
                        />
                    </div>

                    <div className="form-group">
                        <div className="section-label-container">
                            <span className="step-badge">3</span>
                            <label className="form-label">{t('exerciseModal.whichPattern')}</label>
                        </div>
                        <div className={`pattern-selection-group ${isEditMode ? 'read-only' : ''}`}>
                            <div
                                className={`pattern-option ${patternType === 'music' ? 'selected' : ''} ${isEditMode ? 'read-only' : ''}`}
                                onClick={isEditMode ? undefined : () => setPatternType('music')}
                            >
                                <span>{t('exerciseModal.musicNotes')}</span>
                                {patternType === 'music' && <div className="pattern-option-check"><MdCheckCircle /></div>}
                            </div>
                            <div
                                className={`pattern-option ${patternType === 'percussion' ? 'selected' : ''} ${isEditMode ? 'read-only' : ''}`}
                                onClick={isEditMode ? undefined : () => setPatternType('percussion')}
                            >
                                <span>{t('exerciseModal.percussion')}</span>
                                {patternType === 'percussion' && <div className="pattern-option-check"><MdCheckCircle /></div>}
                            </div>
                        </div>
                    </div>

                    {/* Creation Mode Selection */}
                    <div className="form-group">
                        <div className="section-label-container">
                            <span className="step-badge">4</span>
                            <label className="form-label">{t('exerciseModal.howToCreate')}</label>
                        </div>
                        <div className={`creation-mode-grid ${isEditMode ? 'read-only' : ''}`}>
                            <div
                                className={`creation-card ${creationMode === 'different' ? 'selected' : ''} ${isEditMode ? 'read-only' : ''}`}
                                onClick={isEditMode ? undefined : () => setCreationMode('different')}
                            >
                                {creationMode === 'different' && <MdCheckCircle className="creation-card-check" />}
                                <img src={DifferentExercisesImg} alt={t('exerciseModal.asDifferentExercises')} className="creation-card-image" />
                                <h3 className="creation-card-title">{t('exerciseModal.asDifferentExercises')}</h3>
                                <p className="creation-card-desc">{t('exerciseModal.asDifferentExercisesDesc')}</p>
                            </div>

                            <div
                                className={`creation-card ${creationMode === 'anchored' ? 'selected' : ''} ${isEditMode ? 'read-only' : ''}`}
                                onClick={isEditMode ? undefined : () => setCreationMode('anchored')}
                            >
                                {creationMode === 'anchored' && <MdCheckCircle className="creation-card-check" />}
                                <img src={AnchoredNotesImg} alt={t('exerciseModal.withAnchoredNotes')} className="creation-card-image" />
                                <h3 className="creation-card-title">{t('exerciseModal.withAnchoredNotes')}</h3>
                                <p className="creation-card-desc">{t('exerciseModal.withAnchoredNotesDesc')}</p>
                            </div>
                        </div>
                    </div>

                    {/* Extra Fields for Anchored Mode */}
                    {creationMode === 'anchored' && (
                        <div className="extra-form-section">
                            <div className="row-2-cols">
                                <div className="form-group">
                                    <label className="form-label">{t('exerciseModal.beatsCycle')}</label>
                                    <select
                                        className="form-input"
                                        value={beatsPerCycle}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setBeatsPerCycle(val);
                                            const numMatch = val.match(/^(\d+)/);
                                            if (numMatch) {
                                                const newSize = parseInt(numMatch[1], 10);
                                                setPatternInput(prev => {
                                                    const next = Array(newSize).fill('');
                                                    prev.forEach((v, i) => {
                                                        if (i < newSize) next[i] = v;
                                                    });
                                                    return next;
                                                });
                                                if (newSize === 16) setBeatsBreakdown('4/4/4/4');
                                                else if (newSize === 12) setBeatsBreakdown('2/2/2/2/2/2');
                                                else if (newSize === 8) setBeatsBreakdown('4/2/2');
                                            }
                                        }}
                                    >
                                        <option>8 (Adi Talam)</option>
                                        <option>16 (Teentaal)</option>
                                        <option>12 (Ektaal)</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">{t('exerciseModal.beatsBreakdown')}</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={beatsBreakdown}
                                        onChange={(e) => setBeatsBreakdown(e.target.value)}
                                        placeholder={t('exerciseModal.beatsBreakdownPlaceholder')}
                                    />
                                </div>
                                <label className="checkbox-label" style={{ paddingBottom: '4px' }}>
                                    <input
                                        type="checkbox"
                                        checked={hasStroke}
                                        onChange={(e) => setHasStroke(e.target.checked)}
                                    />
                                    {t('exerciseModal.stroke')}
                                </label>
                            </div>

                            <div className="form-group">
                                <div className="pattern-table-label-row">
                                    <label className="form-label">{t('exerciseModal.enterPattern')}</label>
                                    <span className="add-row-link">{t('exerciseModal.addRow')}</span>
                                </div>
                                <div
                                    className="pattern-input-grid"
                                    style={{
                                        display: 'flex',
                                        flexWrap: 'wrap',
                                        gap: '8px',
                                        alignItems: 'center',
                                        width: '100%',
                                        maxWidth: '100%',
                                        boxSizing: 'border-box'
                                    }}
                                >
                                    {(() => {
                                        const numBeats = parseInt(beatsPerCycle, 10) || 8;
                                        const segments = beatsBreakdown.split(/[/,]/).map(n => parseInt(n.trim(), 10)).filter(n => !isNaN(n));
                                        const separatorIndices = new Set<number>();
                                        let current = 0;
                                        for (let i = 0; i < segments.length - 1; i++) {
                                            current += segments[i];
                                            separatorIndices.add(current - 1);
                                        }

                                        return patternInput.map((val, idx) => (
                                            <React.Fragment key={idx}>
                                                <input
                                                    type="text"
                                                    className="pattern-cell-input"
                                                    style={{ width: '38px', height: '38px', flexShrink: 0 }}
                                                    value={val}
                                                    onChange={(e) => handlePatternInputChange(idx, e.target.value)}
                                                    maxLength={3}
                                                    placeholder={idx % 2 === 0 ? "" : ""}
                                                />
                                                {separatorIndices.has(idx) && (
                                                    <div style={{
                                                        width: '1px',
                                                        height: '24px',
                                                        backgroundColor: '#ccc',
                                                        margin: '0 4px',
                                                        flexShrink: 0
                                                    }} />
                                                )}
                                            </React.Fragment>
                                        ));
                                    })()}
                                </div>
                            </div>
                        </div>
                    )}                    
                </div>

                {/* Footer */}
                <div className="exercise-modal-footer">
                    <button className="btn-previous" onClick={onPrevious || onClose}>
                        {onPrevious ? t('exerciseModal.previous') : t('common.cancel')}
                    </button>
                    <button className="btn-next" onClick={() => onNext({ collectionName, patternType, creationMode, beatsPerCycle, beatsBreakdown, hasStroke, patternInput, images: exerciseImages })}>{isEditMode ? t('common.save') : t('exerciseModal.next')}</button>
                </div>
            </div>
        </div>
    );
};

export default ExerciseCreationModal;
