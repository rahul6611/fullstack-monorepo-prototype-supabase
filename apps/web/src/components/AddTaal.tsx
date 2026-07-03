import React, { useState, useRef } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MdCloudUpload } from 'react-icons/md';
import { GoChevronLeft } from 'react-icons/go';
import { createRaag, getRaagData, updateRaagInfo } from '../services/raagService';
import { ROUTES } from '../utils/routes';
import {
    handleFileUploadCloudinaryOnly,
    type UploadProgress
} from '../services/mediaUploadService';
import { useAuth } from '../contexts/AuthContext';
import './AddRaag.css';
import './Library.css';

const AddTaal: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const { currentUser } = useAuth();
    const locationState = location.state as any;
    const systemDefaultConfig = locationState?.systemDefaultConfig as
        | { musicSubStyleTypes?: string[] }
        | undefined;
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [heroImage, setHeroImage] = useState('');
    const [heroImagePublicId, setHeroImagePublicId] = useState<string>('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const params = useParams();
    const isEditMode = locationState?.mode === 'edit' || !!params.taalId;
    const editingTaalId = locationState?.taalId || params.taalId;

    React.useEffect(() => {
        const loadTaalData = async () => {
            if (isEditMode && editingTaalId) {
                try {
                    const data = await getRaagData(editingTaalId, 'taals');
                    if (data) {
                        setName(data.name);
                        setDescription(data.description || '');
                        setHeroImage(data.heroImage || '');
                    }
                } catch (err) {
                    console.error("Error loading taal data", err);
                    setError(t('addTaal.failedToLoad', 'Failed to load taal data'));
                }
            }
        };
        loadTaalData();
    }, [isEditMode, editingTaalId]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!name.trim()) {
            setError(t('addTaal.nameRequired', 'Taal name is required'));
            return;
        }

        setSaving(true);
        setError(null);

        try {
            if (isEditMode && editingTaalId) {
                await updateRaagInfo(
                    editingTaalId,
                    name.trim(),
                    heroImage.trim() || undefined,
                    description.trim() || undefined,
                    'taals'
                );

                navigate(ROUTES.TAAL_DETAIL.replace(':id', editingTaalId), {
                    state: { from: ROUTES.LIBRARY, category: 'taal' }
                });
            } else {
                const taalId = await createRaag(
                    name.trim(),
                    description.trim() || undefined,
                    heroImage.trim() || undefined,
                    {
                        ...(systemDefaultConfig
                            ? {
                                musicSubStyleTypes: systemDefaultConfig.musicSubStyleTypes || [],
                                isSystemDefault: true,
                            }
                            : {
                                musicSubStyleTypes: ['Percussion'],
                            }),
                        ...(currentUser?.uid ? { createdBy: currentUser.uid } : {}),
                    },
                    'taals'
                );

                navigate(ROUTES.TAAL_DETAIL.replace(':id', taalId), {
                    state: { from: ROUTES.LIBRARY, category: 'taal' }
                });
            }
        } catch (err) {
            console.error(`Error saving taal:`, err);
            setError(t('addTaal.failedToSave', 'Failed to save taal'));
            setSaving(false);
        }
    };

    const handleCancel = () => {
        const returnTo = (location.state as any)?.returnTo;
        if (returnTo) {
            navigate(returnTo);
        } else {
            navigate(`${ROUTES.LIBRARY}/taal`);
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setError(t('addRaag.pleaseSelectImage'));
            return;
        }

        setUploading(true);
        setError(null);
        setUploadProgress(null);

        try {
            await handleFileUploadCloudinaryOnly(
                file,
                (progress) => {
                    setUploadProgress(progress);
                },
                ({ url, publicId }) => {
                    setHeroImage(url);
                    setHeroImagePublicId(publicId);
                    setUploading(false);
                    setUploadProgress(null);
                    if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                    }
                },
                (error) => {
                    setError(`${t('addRaag.uploadFailed')}: ${error}`);
                    setUploading(false);
                    setUploadProgress(null);
                }
            );
        } catch (err) {
            console.error('Error uploading image:', err);
            setError(t('addRaag.failedToUpload'));
            setUploading(false);
            setUploadProgress(null);
        }
    };

    return (
        <>
            <div className="add-raag-header-wrap">
                <header className="library-header">
                    <div className="header-left">
                        <button
                            onClick={handleCancel}
                            className="back-button"
                            type="button"
                            aria-label={t('addRaag.goBack')}
                        >
                            <GoChevronLeft />
                        </button>
                        <h1 className="library-title">
                            {isEditMode ? t('addTaal.editTaal', 'Edit Taal') : t('addTaal.addNewTaal', 'Add New Taal')}
                        </h1>
                    </div>
                </header>
            </div>
            <div className="add-raag-container">
                <form className="add-raag-form" onSubmit={handleSubmit}>
                    {error && (
                        <div className="error-message">
                            {error}
                        </div>
                    )}

                    <div className="form-group">
                        <label htmlFor="taal-name">
                            {t('addTaal.taalName', 'Taal Name')} <span className="required">*</span>
                        </label>
                        <input
                            id="taal-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={t('addTaal.taalNamePlaceholder', 'Enter taal name')}
                            className="form-control"
                            required
                            disabled={saving}
                        />
                    </div>

                    <div className="form-group form-group-description">
                        <label htmlFor="description">{t('addRaag.descriptionOptional')}</label>
                        <textarea
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder={t('addTaal.taalDescriptionPlaceholder', 'Enter taal description')}
                            className="form-control"
                            rows={1}
                            disabled={saving}
                        />
                    </div>

                    <div className="form-group form-group-hero">
                        <label htmlFor="hero-image">{t('addRaag.heroImageOptional')}</label>
                        <div className="hero-image-section">
                            <div className="image-upload-controls">
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                    className="file-input"
                                    id="image-upload"
                                    disabled={saving || uploading}
                                />
                                <label
                                    htmlFor="image-upload"
                                    className="upload-zone"
                                    onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#4a90e2'; }}
                                    onDragLeave={(e) => { e.currentTarget.style.borderColor = ''; }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        e.currentTarget.style.borderColor = '';
                                        const file = e.dataTransfer.files?.[0];
                                        if (file && file.type.startsWith('image/')) {
                                            const syntheticEvent = { target: { files: e.dataTransfer.files } } as unknown as React.ChangeEvent<HTMLInputElement>;
                                            handleImageUpload(syntheticEvent);
                                        }
                                    }}
                                >
                                    <span className="upload-zone-row">
                                        <span className="upload-zone-icon">
                                            <MdCloudUpload />
                                        </span>
                                        <span className="upload-zone-text">
                                            {uploading ? t('addRaag.uploading') : t('addRaag.dragDropUpload')}
                                        </span>
                                    </span>
                                    <span className="upload-zone-hint">{t('addRaag.supportedFormats')}</span>
                                </label>
                            </div>

                            {uploadProgress && (
                                <div className="upload-progress-container">
                                    <div className="upload-progress-info">
                                        <span>{uploadProgress.chunkInfo || uploadProgress.name}</span>
                                        <span>{Math.round(uploadProgress.progress)}%</span>
                                    </div>
                                    <div className="upload-progress-bar-container">
                                        <div
                                            className={`upload-progress-bar ${uploadProgress.status}`}
                                            style={{ width: `${uploadProgress.progress}%` }}
                                        />
                                    </div>
                                    {uploadProgress.status === 'failed' && uploadProgress.error && (
                                        <div className="upload-progress-error">{uploadProgress.error}</div>
                                    )}
                                </div>
                            )}

                            {heroImage && !uploading && (
                                <div className="image-preview-container">
                                    <img src={heroImage} alt="Hero preview" className="image-preview" />
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            setHeroImage('');
                                            setHeroImagePublicId('');
                                            if (isEditMode && editingTaalId) {
                                                try {
                                                    await updateRaagInfo(editingTaalId, name.trim(), '', description.trim() || undefined, 'taals');
                                                } catch (err) {
                                                    console.error('Failed to clear hero image in Firestore:', err);
                                                }
                                            }
                                        }}
                                        className="remove-image-btn"
                                        aria-label={t('addRaag.removeImage')}
                                        disabled={saving}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="form-actions">
                        <button
                            type="button"
                            onClick={handleCancel}
                            className="btn btn-secondary"
                            disabled={saving || uploading}
                        >
                            {t('common.cancel')}
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={saving || uploading || !name.trim()}
                        >
                            {saving ? t('profile.saving') : uploading ? t('addRaag.uploadingImage') : (isEditMode ? t('addRaag.saveChanges') : t('addTaal.createTaal', 'Create Taal'))}
                        </button>
                    </div>
                </form>
            </div>
        </>
    );
};

export default AddTaal;
