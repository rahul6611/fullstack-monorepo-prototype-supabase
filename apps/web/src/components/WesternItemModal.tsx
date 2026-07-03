import { useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { MdClose, MdCloudUpload, MdDelete, MdImage, MdPictureAsPdf, MdAdd } from 'react-icons/md';
import { uploadToCloudinary } from '../services/mediaUploadService';
import type { WesternNotationFile } from '../services/westernService';
import './WesternItemModal.css';

const WESTERN_INSTRUMENTS = [
  { id: 'piano', label: 'Piano' },
  { id: 'violin', label: 'Violin' },
  { id: 'cello', label: 'Cello' },
];

interface WesternItemModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    description: string;
    instrument: string;
    notationFiles: WesternNotationFile[];
  }) => void;
  itemType: 'composition' | 'exercise';
  initialData?: {
    name?: string;
    description?: string;
    instrument?: string;
    notationFiles?: WesternNotationFile[];
  };
}

const WesternItemModal: React.FC<WesternItemModalProps> = ({
  open,
  onClose,
  onSave,
  itemType,
  initialData,
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState(initialData?.name || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [instrument, setInstrument] = useState(initialData?.instrument || '');
  const [notationFiles, setNotationFiles] = useState<WesternNotationFile[]>(
    initialData?.notationFiles || []
  );
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isComposition = itemType === 'composition';
  const modalTitle = initialData
    ? (isComposition ? t('western.editComposition') : t('western.editExercise'))
    : (isComposition ? t('western.addComposition') : t('western.addExercise'));

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError('');

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isImage = file.type.startsWith('image/');
      const isPdf = file.type === 'application/pdf';

      if (!isImage && !isPdf) {
        setError('Only images (JPG, PNG) and PDFs are supported.');
        continue;
      }

      if (file.size > 50 * 1024 * 1024) {
        setError('File size exceeds 50MB limit.');
        continue;
      }

      try {
        setUploadProgress(0);
        const result = await uploadToCloudinary(file, (percent) => {
          setUploadProgress(percent);
        });

        const newFile: WesternNotationFile = {
          id: `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
          url: result.secure_url,
          fileName: file.name,
          fileType: isPdf ? 'pdf' : 'image',
          order: notationFiles.length + i + 1,
        };

        setNotationFiles(prev => [...prev, newFile]);
      } catch (err: any) {
        console.error('Upload failed:', err);
        setError(err.message || 'Upload failed. Please try again.');
      }
    }

    setUploading(false);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [notationFiles.length]);

  const handleRemoveFile = (fileId: string) => {
    setNotationFiles(prev =>
      prev
        .filter(f => f.id !== fileId)
        .map((f, idx) => ({ ...f, order: idx + 1 }))
    );
  };

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    const input = fileInputRef.current;
    if (input) {
      const dataTransfer = new DataTransfer();
      for (let i = 0; i < files.length; i++) {
        dataTransfer.items.add(files[i]);
      }
      input.files = dataTransfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleSave = () => {
    if (!name.trim()) {
      setError(isComposition ? 'Composition name is required.' : 'Exercise name is required.');
      return;
    }
    onSave({
      name: name.trim(),
      description: description.trim(),
      instrument,
      notationFiles,
    });
  };

  if (!open) return null;

  return (
    <div className="western-modal-overlay" onClick={onClose}>
      <div className="western-modal-container" onClick={e => e.stopPropagation()}>
        <div className="western-modal-header">
          <h2>{modalTitle}</h2>
          <button className="western-modal-close" onClick={onClose}>
            <MdClose size={20} />
          </button>
        </div>

        <div className="western-modal-body">
          <div className="western-modal-field">
            <label>{isComposition ? t('western.compositionName') : t('western.exerciseName')}</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={isComposition ? t('western.compositionNamePlaceholder') : t('western.exerciseNamePlaceholder')}
              className="western-modal-input"
              autoFocus
            />
          </div>

          <div className="western-modal-field">
            <label>{t('western.description')}</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={t('western.descriptionPlaceholder')}
              className="western-modal-textarea"
              rows={3}
            />
          </div>

          <div className="western-modal-field">
            <label>{t('western.instrument')}</label>
            <select
              value={instrument}
              onChange={e => setInstrument(e.target.value)}
              className="western-modal-select"
            >
              <option value="">{t('western.selectInstrument')}</option>
              {WESTERN_INSTRUMENTS.map(inst => (
                <option key={inst.id} value={inst.id}>
                  {inst.label}
                </option>
              ))}
            </select>
          </div>

          <div className="western-modal-field">
            <label>{t('western.sheetNotation')}</label>

            {notationFiles.length > 0 && (
              <div className="western-notation-files">
                {notationFiles.map(file => (
                  <div key={file.id} className="western-notation-file-item">
                    <div className="western-notation-file-info">
                      {file.fileType === 'pdf' ? (
                        <MdPictureAsPdf className="file-icon pdf-icon" />
                      ) : (
                        <MdImage className="file-icon image-icon" />
                      )}
                      <span className="file-name">{file.fileName}</span>
                    </div>
                    {file.fileType === 'image' && (
                      <div className="western-notation-file-preview">
                        <img src={file.url} alt={file.fileName} />
                      </div>
                    )}
                    {file.fileType === 'pdf' && (
                      <div className="western-notation-file-preview pdf-preview">
                        <a href={file.url} target="_blank" rel="noopener noreferrer">
                          View PDF
                        </a>
                      </div>
                    )}
                    <button
                      className="western-notation-file-remove"
                      onClick={() => handleRemoveFile(file.id)}
                      title="Remove"
                    >
                      <MdDelete size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div
              className={`western-upload-zone ${uploading ? 'uploading' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
            >
              {uploading ? (
                <div className="western-upload-progress">
                  <div className="western-upload-progress-bar">
                    <div
                      className="western-upload-progress-fill"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <span className="western-upload-progress-text">
                    Uploading... {uploadProgress}%
                  </span>
                </div>
              ) : (
                <>
                  <MdCloudUpload className="western-upload-icon" />
                  <span className="western-upload-text">{t('western.dragDropUpload')}</span>
                  <span className="western-upload-hint">{t('western.supportedFormats')}</span>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                multiple
                style={{ display: 'none' }}
                onChange={handleFileSelect}
              />
            </div>
          </div>

          {error && <div className="western-modal-error">{error}</div>}
        </div>

        <div className="western-modal-footer">
          <button className="western-modal-btn cancel" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            className="western-modal-btn save"
            onClick={handleSave}
            disabled={uploading || !name.trim()}
          >
            {initialData ? t('common.update') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WesternItemModal;
