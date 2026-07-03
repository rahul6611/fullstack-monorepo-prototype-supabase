import React, { useState, useRef } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MdCloudUpload } from 'react-icons/md';
import { GoChevronLeft } from 'react-icons/go';
import { createRaag, getRaagData, updateRaagInfo, addGatBandishEntry } from '../services/raagService';
import { ROUTES } from '../utils/routes';
import {
  handleFileUploadCloudinaryOnly,
  type UploadProgress
} from '../services/mediaUploadService';
import { useAuth } from '../contexts/AuthContext';
import './AddRaag.css';
import './Library.css';

const AddRaag: React.FC = () => {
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
  const isEditMode = locationState?.mode === 'edit' || !!params.raagId || !!params.songId || !!params.layaId || !!params.tihaiId;
  const editingRaagId = locationState?.raagId || params.raagId || params.songId || params.layaId || params.tihaiId;
  const isSongMode = locationState?.category === 'songs' || !!params.songId;
  const isLayaMode = locationState?.category === 'laya' || !!params.layaId;
  const isTihaiMode = locationState?.category === 'tihai' || !!params.tihaiId;

  const collectionName = isSongMode ? 'songs' : isLayaMode ? 'laya' : isTihaiMode ? 'tihai' : 'raags';
  const categoryId = isSongMode ? 'songs' : isLayaMode ? 'laya' : isTihaiMode ? 'tihai' : 'raag';

  React.useEffect(() => {
    const loadRaagData = async () => {
      if (isEditMode && editingRaagId) {
        try {
          const data = await getRaagData(editingRaagId, collectionName);
          if (data) {
            setName(data.name);
            setDescription(data.description || '');
            setHeroImage(data.heroImage || '');
          }
        } catch (err) {
          console.error("Error loading raag data", err);
          setError(t('addRaag.failedToLoad'));
        }
      }
    };
    loadRaagData();
  }, [isEditMode, editingRaagId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setError(t('addRaag.nameRequired', { type: isSongMode ? t('addRaag.song') : t('addRaag.raag') }));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (isEditMode && editingRaagId) {
        await updateRaagInfo(
          editingRaagId,
          name.trim(),
          heroImage.trim() || undefined,
          description.trim() || undefined,
          collectionName
        );
        const detailRoute = isSongMode
          ? ROUTES.SONG_DETAIL.replace(':id', editingRaagId)
          : isLayaMode
            ? ROUTES.LAYA_DETAIL.replace(':id', editingRaagId)
            : isTihaiMode
              ? ROUTES.TIHAI_DETAIL.replace(':id', editingRaagId)
              : ROUTES.RAAG_DETAIL.replace(':id', editingRaagId);

        navigate(detailRoute, {
          state: { from: ROUTES.LIBRARY, category: categoryId }
        });
      } else {
        const raagId = await createRaag(
          name.trim(),
          description.trim() || undefined,
          heroImage.trim() || undefined,
          {
            ...(systemDefaultConfig
              ? {
                musicSubStyleTypes: systemDefaultConfig.musicSubStyleTypes || [],
                isSystemDefault: true,
              }
              : isSongMode ? {
                musicSubStyleTypes: ['Songs'],
              } : isLayaMode ? {
                musicSubStyleTypes: ['Laya'],
              } : isTihaiMode ? {
                musicSubStyleTypes: ['Tihai'],
              } : {}),
            ...(currentUser?.uid ? { createdBy: currentUser.uid } : {}),
          },
          collectionName
        );

        if (isSongMode) {
          try {
            await addGatBandishEntry(raagId, {
              name: name.trim(),
              type: 'छोटा ख्याल',
              taal: 'Teental',
            }, 'songs');
          } catch (err) {
            console.error('Error creating default gat/bandish entry for song:', err);
          }
        }

        const detailRoute = isSongMode
          ? ROUTES.SONG_DETAIL.replace(':id', raagId)
          : isLayaMode
            ? ROUTES.LAYA_DETAIL.replace(':id', raagId)
            : isTihaiMode
              ? ROUTES.TIHAI_DETAIL.replace(':id', raagId)
              : ROUTES.RAAG_DETAIL.replace(':id', raagId);

        navigate(detailRoute, {
          state: { from: ROUTES.LIBRARY, category: categoryId }
        });
      }
    } catch (err) {
      console.error(`Error saving ${isSongMode ? 'song' : 'raag'}:`, err);
      setError(t('addRaag.failedToSave', {
        action: isEditMode ? t('addRaag.update') : t('addRaag.create'),
        type: isSongMode ? t('addRaag.song') : isLayaMode ? t('addRaag.laya') : isTihaiMode ? t('addRaag.tihai') : t('addRaag.raag'),
      }));
      setSaving(false);
    }
  };

  const handleCancel = () => {
    const returnTo = (location.state as any)?.returnTo;
    if (returnTo) {
      navigate(returnTo);
    } else {
      navigate(`${ROUTES.LIBRARY}/${categoryId}`);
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
              {isEditMode 
                ? (isSongMode ? t('addRaag.editSong') : isLayaMode ? t('addRaag.editLaya') : isTihaiMode ? t('addRaag.editTihai') : t('addRaag.editRaag')) 
                : (isSongMode ? t('addRaag.addNewSong') : isLayaMode ? t('addRaag.addNewLaya') : isTihaiMode ? t('addRaag.addNewTihai') : t('addRaag.addNewRaag'))}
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
            <label htmlFor="raag-name">
              {isSongMode ? t('addRaag.songName') : isLayaMode ? t('addRaag.layaName') : isTihaiMode ? t('addRaag.tihaiName') : t('addRaag.raagName')} <span className="required">*</span>
            </label>
            <input
              id="raag-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isSongMode ? t('addRaag.songNamePlaceholder') : isLayaMode ? t('addRaag.layaNamePlaceholder') : isTihaiMode ? t('addRaag.tihaiNamePlaceholder') : t('addRaag.raagNamePlaceholder')}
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
              placeholder={isSongMode ? t('addRaag.songDescriptionPlaceholder') : isLayaMode ? t('addRaag.layaDescriptionPlaceholder') : isTihaiMode ? t('addRaag.tihaiDescriptionPlaceholder') : t('addRaag.raagDescriptionPlaceholder')}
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
                      if (isEditMode && editingRaagId) {
                        try {
                          await updateRaagInfo(editingRaagId, name.trim(), '', description.trim() || undefined, isSongMode ? 'songs' : 'raags');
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
              {saving ? t('profile.saving') : uploading ? t('addRaag.uploadingImage') : (isEditMode ? t('addRaag.saveChanges') : (isSongMode ? t('addRaag.createSong') : isLayaMode ? t('addRaag.createLaya') : isTihaiMode ? t('addRaag.createTihai') : t('addRaag.createRaag')))}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};

export default AddRaag;

