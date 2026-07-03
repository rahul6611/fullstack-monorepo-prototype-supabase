import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
    MdClose,
    MdCloudUpload,
    MdVideocam,
    MdStop,
    MdAudiotrack,
    MdImage,
    MdWarning,
    MdRefresh
} from "react-icons/md";
import { FiPlus, FiChevronDown, FiPlay, FiFileText, FiCheck } from "react-icons/fi";
import {
    startCamera,
    stopCamera,
    createMediaRecorder,
    startRecording,
    stopRecording,
    handleFileUploadCloudinaryOnly,
    processRecordingChunksCloudinaryOnly,
    type MediaType,
    type UploadProgress
} from "../services/mediaUploadService";
import { getSocialTypeLabel, parseSocialVideo, type SocialVideoType } from "../utils/socialEmbed";
import "./AddMediaModal.css";
import VideoPlayer from "./VideoPlayer";

interface AddMediaModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: SavedMediaData) => Promise<void>;
    title?: string;
    allowCommunityShare?: boolean;
    defaultShareInCommunity?: boolean;
    defaultType?: SavedMediaData['type'];
    userRole?: string;
}

export interface SavedMediaData {
    type: 'text' | 'youtube' | 'facebook' | 'instagram' | 'tiktok' | 'video' | 'audio' | 'image' | 'pdf';
    title: string;
    url: string;
    notes: string;
    fileName?: string;
    fileSize?: number;
    youtubeId?: string;
    socialType?: SocialVideoType;
    socialId?: string;
    shareInCommunity?: boolean;
    uploadType?: 'Instruction' | 'Performance' | 'Feedback' | 'Practice';
}
type FormMediaType = SavedMediaData['type'] | 'link';

const AddMediaModal: React.FC<AddMediaModalProps> = ({
    isOpen,
    onClose,
    onSave,
    title: titleProp,
    allowCommunityShare = false,
    defaultShareInCommunity = true,
    defaultType,
    userRole
}) => {
    const { t } = useTranslation();
    const title = titleProp ?? t('addMedia.title');
    const initialType: FormMediaType =
        defaultType && (defaultType === 'youtube' || defaultType === 'facebook' || defaultType === 'instagram' || defaultType === 'tiktok')
            ? 'link'
            : (defaultType || 'link');
    const initialFormState = {
        type: initialType,
        title: '',
        url: '',
        notes: '',
        fileResult: null as { url: string; fileName: string; fileSize?: number } | null,
        fileUploading: false,
        shareInCommunity: defaultShareInCommunity,
        uploadType: '' as SavedMediaData['uploadType'] | ''
    };

    const [form, setForm] = useState(initialFormState);

    // Reset state when modal opens/closes
    useEffect(() => {
        if (!isOpen) {
            cleanupCamera();
            setForm(initialFormState);
            setUploadProgress(0);
        }
    }, [isOpen]);

    const [uploadProgress, setUploadProgress] = useState<number>(0);
    const [cameraActive, setCameraActive] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [permissionsGranted, setPermissionsGranted] = useState({ video: false, audio: false });

    const fileInputRef = useRef<HTMLInputElement>(null);
    const videoPreviewRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            cleanupCamera();
        };
    }, []);

    const cleanupCamera = () => {
        if (streamRef.current) {
            stopCamera(streamRef.current, videoPreviewRef.current);
            streamRef.current = null;
        }
        setCameraActive(false);
        setIsRecording(false);
    };

    const isLinkType = (type: FormMediaType): type is 'link' => type === 'link';

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setForm(f => ({ ...f, fileUploading: true }));
        setUploadProgress(0);

        try {
            await handleFileUploadCloudinaryOnly(
                file,
                (p: UploadProgress) => setUploadProgress(Math.round(p.progress)),
                (result) => {
                    setForm(f => ({
                        ...f,
                        fileResult: result,
                        fileUploading: false,
                        title: f.title || result.fileName.split('.')[0]
                    }));
                },
                (err) => {
                    console.error(err);
                    alert(err);
                    setForm(f => ({ ...f, fileUploading: false }));
                }
            );
        } catch (err) {
            console.error(err);
            setForm(f => ({ ...f, fileUploading: false }));
        }
    };

    const initiateRecording = async (type: 'video' | 'audio') => {
        try {
            const stream = await startCamera(type, type === 'video' ? videoPreviewRef.current : null);
            streamRef.current = stream;
            setCameraActive(true);
            setPermissionsGranted(prev => ({ ...prev, [type]: true }));
        } catch (err: any) {
            alert(err.message);
        }
    };

    const handleStartRecording = () => {
        if (!streamRef.current) return;

        chunksRef.current = [];
        const mediaRecorder = createMediaRecorder(
            streamRef.current,
            form.type as MediaType,
            (chunk) => chunksRef.current.push(chunk),
            () => {
                console.log("Recording stopped, processing chunks...");
                processChunks();
            }
        );

        mediaRecorderRef.current = mediaRecorder;
        startRecording(mediaRecorder);
        setIsRecording(true);
    };

    const handleStopRecording = () => {
        if (mediaRecorderRef.current) {
            stopRecording(mediaRecorderRef.current);
            setIsRecording(false);
        }
    };

    const processChunks = async () => {
        if (chunksRef.current.length === 0) return;

        setForm(f => ({ ...f, fileUploading: true }));
        setUploadProgress(0);

        const extension = (form.type as string) === 'video' ? 'webm' : 'webm';
        const fileName = `${form.type}_recording_${Date.now()}.${extension}`;

        try {
            await processRecordingChunksCloudinaryOnly(
                chunksRef.current,
                form.type as MediaType,
                fileName,
                (p: UploadProgress) => setUploadProgress(Math.round(p.progress)),
                (result) => {
                    setForm(f => ({
                        ...f,
                        fileResult: result,
                        fileUploading: false,
                        title: f.title || t('communityFeed.untitled')
                    }));
                    cleanupCamera();
                },
                (err) => {
                    console.error(err);
                    alert("Failed to upload recording");
                    setForm(f => ({ ...f, fileUploading: false }));
                }
            );
        } catch (err) {
            console.error(err);
            setForm(f => ({ ...f, fileUploading: false }));
        }
    };

    const handleSave = async () => {
        if (form.fileUploading) return;

        if (!form.title.trim()) {
            alert(t('addMedia.enterTitle'));
            return;
        }

        if (form.type === 'text') {
            if (!form.notes.trim()) {
                alert(t('addMedia.enterTextPost'));
                return;
            }
        } else if (isLinkType(form.type)) {
            const parsed = parseSocialVideo(form.url);
            if (!parsed) {
                alert('Please enter a valid YouTube, Facebook, Instagram, or TikTok URL');
                return;
            }
        } else if (!form.fileResult) {
            alert(t('addMedia.pleaseUploadMedia'));
            return;
        }

        const parsedLink = isLinkType(form.type) ? parseSocialVideo(form.url) : null;
        const resolvedType: SavedMediaData['type'] =
            isLinkType(form.type) && parsedLink ? parsedLink.type : (form.type as SavedMediaData['type']);

        const savedData: SavedMediaData = {
            type: resolvedType,
            title: form.title,
            url:
                isLinkType(form.type)
                    ? form.url
                    : form.type === 'text'
                        ? ''
                        : form.fileResult.url,
            notes: form.notes,
            fileName:
                !isLinkType(form.type) && form.type !== 'text'
                    ? form.fileResult.fileName
                    : undefined,
            fileSize:
                !isLinkType(form.type) && form.type !== 'text'
                    ? form.fileResult.fileSize
                    : undefined,
            youtubeId:
                resolvedType === 'youtube'
                    ? parsedLink?.id || undefined
                    : undefined,
            socialType: parsedLink?.type,
            socialId: parsedLink?.id,
            shareInCommunity: form.shareInCommunity,
            uploadType: (form.uploadType || 'Performance') as SavedMediaData['uploadType']
        };

        setForm(f => ({ ...f, fileUploading: true }));
        try {
            await onSave(savedData);
            onClose();
        } catch (err) {
            console.error(err);
            alert(t('addMedia.failedToSave'));
        } finally {
            setForm(f => ({ ...f, fileUploading: false }));
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div
            className="add-reference-overlay"
            role="dialog"
            aria-modal="true"
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="add-reference-modal" onMouseDown={(e) => e.stopPropagation()}>
                <header className="add-reference-header">
                    <span className="add-reference-header-icon"><FiPlus /></span>
                    <h2 className="add-reference-title">{title}</h2>
                </header>

                <div className="add-reference-body">
                    {!form.fileResult && !cameraActive && (
                        <div className="add-reference-field">
                            <label className="add-reference-label">{t('addMedia.mediaType')}</label>
                            <div className="add-reference-select-wrap">
                                <select
                                    className="add-reference-select"
                                    value={form.type}
                                    onChange={(e) => setForm(f => ({ ...f, type: e.target.value as FormMediaType, fileResult: null }))}
                                >
                                    <option value="text">{t('communityFeed.textBadge')}</option>
                                    <option value="link">Link (YouTube / Instagram / Facebook / TikTok)</option>
                                    <option value="video">{t('addMedia.typeVideo')}</option>
                                    <option value="audio">{t('addMedia.typeAudio')}</option>
                                    <option value="image">{t('addMedia.typeImage')}</option>
                                    <option value="pdf">{t('addMedia.typePdf')}</option>
                                </select>
                                <FiChevronDown className="add-reference-chevron" />
                            </div>
                        </div>
                    )}

                    <div className="add-reference-field">
                        <label className="add-reference-label">{t('addMedia.titleLabel')}</label>
                        <input
                            type="text"
                            className="add-reference-input"
                            placeholder={t('addMedia.enterTitle')}
                            value={form.title}
                            onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
                        />
                    </div>

                    <div className="add-reference-field">
                        <label className="add-reference-label">{t('addMedia.uploadType') || 'Upload Type'}</label>
                        <div className="add-reference-select-wrap">
                            <select
                                className="add-reference-select"
                                value={form.uploadType}
                                onChange={(e) => setForm(f => ({ ...f, uploadType: e.target.value as SavedMediaData['uploadType'] }))}
                            >
                                <option value="">{t('addMedia.selectUploadType')}</option>
                                {userRole === 'Instructor' && (
                                    <>
                                        <option value="Instruction">{t('categories.instruction') || 'Instruction'}</option>
                                        <option value="Performance">{t('categories.performance') || 'Performance'}</option>
                                        <option value="Feedback">{t('categories.feedback') || 'Feedback'}</option>
                                    </>
                                )}
                                {userRole === 'Student' && (
                                    <>
                                        <option value="Practice">{t('categories.practice') || 'Practice'}</option>
                                        <option value="Performance">{t('categories.performance') || 'Performance'}</option>
                                    </>
                                )}
                                {!userRole && (
                                    <>
                                        <option value="Instruction">{t('categories.instruction') || 'Instruction'}</option>
                                        <option value="Performance">{t('categories.performance') || 'Performance'}</option>
                                        <option value="Feedback">{t('categories.feedback') || 'Feedback'}</option>
                                        <option value="Practice">{t('categories.practice') || 'Practice'}</option>
                                    </>
                                )}
                            </select>
                            <FiChevronDown className="add-reference-chevron" />
                        </div>
                    </div>

                    {isLinkType(form.type) && (
                        <>
                            <div className="add-reference-field">
                                <label className="add-reference-label">Link URL</label>
                                <input
                                    type="text"
                                    className="add-reference-input"
                                    placeholder="Paste YouTube / Instagram / Facebook / TikTok URL"
                                    value={form.url}
                                    onChange={(e) => setForm(f => ({ ...f, url: e.target.value }))}
                                />
                            </div>
                            {(() => {
                                const parsed = parseSocialVideo(form.url);
                                if (form.url.trim() && !parsed) {
                                    return <div className="youtube-preview-error">Invalid social video URL</div>;
                                }
                                if (parsed) {
                                    return (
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
                                                        alt="Thumbnail"
                                                        className="youtube-preview-img"
                                                    />
                                                ) : (
                                                    <div className="youtube-preview-img" style={{ display: 'grid', placeItems: 'center', background: '#111827', color: '#fff' }}>
                                                        {getSocialTypeLabel(parsed.type)}
                                                    </div>
                                                )}
                                                <div className="youtube-play-icon"><FiPlay /></div>
                                            </div>
                                            <div className="youtube-preview-info">
                                                <span className="youtube-preview-valid">{`Valid ${getSocialTypeLabel(parsed.type)} link`}</span>
                                            </div>
                                        </div>
                                    );
                                }
                                return null;
                            })()}
                        </>
                    )}

                    {!isLinkType(form.type) && form.type !== 'text' && (
                        <>
                            {!form.fileResult ? (
                                <div className="add-reference-field">
                                    {/* Upload */}
                                    {!cameraActive && (
                                        <>
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept={form.type === 'video' ? 'video/*' : form.type === 'audio' ? 'audio/*' : form.type === 'image' ? 'image/*' : 'application/pdf'}
                                                onChange={handleFileChange}
                                                className="add-reference-file-input"
                                            />
                                            <div className="add-reference-upload-zone" onClick={() => fileInputRef.current?.click()}>
                                                <MdCloudUpload className="add-reference-upload-icon" />
                                                <p><span className="add-reference-upload-link">{t('addMedia.upload')}</span> {t('addMedia.uploadYourType', { type: form.type === 'video' ? t('addMedia.typeVideo') : form.type === 'audio' ? t('addMedia.typeAudio') : form.type === 'image' ? t('addMedia.typeImage') : t('addMedia.typePdf') })}</p>
                                            </div>
                                        </>
                                    )}

                                    {/* Recording for Video/Audio */}
                                    {(form.type === 'video' || form.type === 'audio') && !form.fileUploading && (
                                        <div className="add-reference-recording-section" style={{ marginTop: '0px' }}>
                                            {!cameraActive ? (
                                                <>
                                                    <div className="add-reference-or"><span>{t('addMedia.or')}</span></div>
                                                    <div className="add-reference-record-zone" onClick={() => initiateRecording(form.type as 'video' | 'audio')}>
                                                        {form.type === 'video' ? <MdVideocam className="add-reference-record-icon" /> : <MdAudiotrack className="add-reference-record-icon" />}
                                                        <p><span className="add-reference-upload-link">{t('addMedia.initiateRecording', { type: form.type === 'video' ? t('addMedia.typeVideo') : t('addMedia.typeAudio') })}</span></p>
                                                    </div>
                                                </>
                                            ) : (
                                                <div className="add-reference-active-camera-container" style={{ width: '100%' }}>
                                                    {form.type === 'video' && (
                                                        <div className="add-reference-video-preview-container" style={{ marginBottom: '12px' }}>
                                                            <video ref={videoPreviewRef} autoPlay muted playsInline className="add-reference-video-preview" />
                                                            {isRecording && (
                                                                <div className="add-reference-recording-indicator">
                                                                    <div className="recording-dot-small" />
                                                                    <span>{t('addMedia.recording')}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                    {form.type === 'audio' && (
                                                        <div className="add-reference-audio-preview-container" style={{ marginBottom: '16px', textAlign: 'center', padding: '20px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                                            <div style={{ fontSize: '48px', color: isRecording ? '#dc2626' : '#64748b', marginBottom: '8px' }}>
                                                                {isRecording ? <div className="recording-pulse-circle"><MdAudiotrack /></div> : <MdAudiotrack />}
                                                            </div>
                                                            <p style={{ fontWeight: 500, color: '#334155' }}>
                                                                {isRecording ? t('addMedia.recording') : t('addMedia.audioSourceActive')}
                                                            </p>
                                                        </div>
                                                    )}
                                                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                                                        {!isRecording ? (
                                                            <button type="button" onClick={handleStartRecording} className="add-reference-btn-save" style={{ background: '#dc2626', border: 'none' }}>
                                                                <span style={{ marginRight: '8px', display: 'flex', alignItems: 'center' }}><MdFiberManualRecord /></span> {t('addMedia.startRecording')}
                                                            </button>
                                                        ) : (
                                                            <button type="button" onClick={handleStopRecording} className="add-reference-btn-save" style={{ background: '#000', border: 'none' }}>
                                                                <MdStop style={{ marginRight: '8px' }} /> {t('addMedia.stopRecording')}
                                                            </button>
                                                        )}
                                                        <button type="button" onClick={cleanupCamera} className="add-reference-btn-cancel">
                                                            {t('common.cancel')}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                /* Preview of Uploaded/Recorded Media */
                                <div className="add-reference-field">
                                    <label className="add-reference-label">{t('addMedia.preview')}</label>
                                    {form.type === 'video' ? (
                                        <VideoPlayer src={form.fileResult.url} controls className="add-reference-uploaded-media" />
                                    ) : form.type === 'audio' ? (
                                        <audio src={form.fileResult.url} controls style={{ width: '100%' }} />
                                    ) : form.type === 'image' ? (
                                        <img src={form.fileResult.url} alt="Uploaded" className="add-reference-uploaded-media" style={{ objectFit: 'contain' }} />
                                    ) : (
                                        <div className="youtube-preview-error" style={{ background: '#f0fdf4', borderColor: '#86efac', color: '#166534' }}>
                                            <FiFileText /> {t('addMedia.pdfReady', { fileName: form.fileResult.fileName })}
                                        </div>
                                    )}
                                    <button
                                        onClick={() => setForm(f => ({ ...f, fileResult: null }))}
                                        className="add-reference-btn-cancel"
                                        style={{ fontSize: '12px', marginTop: '4px', alignSelf: 'flex-end' }}
                                    >
                                        {t('addMedia.removeAndChange')}
                                    </button>
                                </div>
                            )}
                        </>
                    )}

                    {uploadProgress > 0 && uploadProgress < 100 && (
                        <div className="add-reference-field">
                            <div style={{ width: '100%', height: '8px', background: '#e5e7eb', borderRadius: '4px', overflow: 'hidden' }}>
                                <div style={{ width: `${uploadProgress}%`, height: '100%', background: '#0d0d0d', transition: 'width 0.3s' }} />
                            </div>
                            <span style={{ fontSize: '12px', color: '#666', textAlign: 'center' }}>{t('addMedia.uploading', { progress: uploadProgress })}</span>
                        </div>
                    )}

                    <div className="add-reference-field">
                        <label className="add-reference-label">{t('addMedia.notes')}</label>
                        <textarea
                            className="add-reference-input"
                            rows={3}
                            placeholder={t('addMedia.notesPlaceholder')}
                            value={form.notes}
                            onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
                            style={{ resize: 'vertical' }}
                        />
                    </div>

                    {allowCommunityShare && (form.type === 'video' || form.type === 'audio' || isLinkType(form.type)) && (
                        <div className="add-reference-field">
                            <label className={`add-reference-checkbox-container ${form.shareInCommunity ? 'checked' : ''}`}>
                                <input
                                    type="checkbox"
                                    checked={form.shareInCommunity}
                                    onChange={(e) => setForm(f => ({ ...f, shareInCommunity: e.target.checked }))}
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
                    <button className="add-reference-btn-cancel" onClick={onClose} disabled={form.fileUploading}>
                        {t('common.cancel')}
                    </button>
                    <button
                        type="button"
                        className="add-reference-btn-save"
                        onClick={handleSave}
                        disabled={form.fileUploading}
                        style={{ minWidth: '100px' }}
                    >
                        {form.fileUploading ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                                <span className="saving-spinner-small" />
                                {t('profile.saving')}
                            </div>
                        ) : t('common.save')}
                    </button>
                </footer>
            </div>
        </div>,
        document.body
    );
};

// Internal icon for recording
const MdFiberManualRecord = () => (
    <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2z"></path>
    </svg>
);

export default AddMediaModal;
