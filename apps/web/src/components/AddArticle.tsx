import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GoChevronLeft } from 'react-icons/go';
import {
  MdAdd,
  MdClose,
  MdCloudUpload,
  MdDragIndicator,
  MdImage,
  MdVideocam,
  MdTitle,
  MdTextFields,
  MdPictureAsPdf,
  MdDelete,
} from 'react-icons/md';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from '../contexts/AuthContext';
import { ROUTES } from '../utils/routes';
import { uploadToCloudinary } from '../services/mediaUploadService';
import { createArticle, getArticle, updateArticle } from '../services/articleService';
import type { ArticleHeaderBlock, ArticleSection } from '../types/article';
import SimpleRichTextEditor from './SimpleRichTextEditor';
import SkeletonLoader from './SkeletonLoader';
import SocialVideoLinkPreview from './SocialVideoLinkPreview';
import { getArticleHeroImage } from '../utils/articleMedia';
import { parseSocialVideo, type SocialVideoType } from '../utils/socialEmbed';
import './AddArticle.css';
import './Library.css';

type CreationMode = 'content' | 'pdf';

type AddMenuOption = 'header' | 'subtitle' | 'paragraph' | 'content-media';

type UploadContext =
  | { target: 'header' }
  | { target: 'content-media'; sectionId: string }
  | { target: 'pdf' }
  | null;

const AddArticle = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { articleId } = useParams<{ articleId?: string }>();
  const { currentUser } = useAuth();
  const isEditMode = !!articleId;

  const [title, setTitle] = useState('');
  const [creationMode, setCreationMode] = useState<CreationMode>('content');
  const [bannerImage, setBannerImage] = useState('');
  const [bannerVideo, setBannerVideo] = useState<string | null>(null);
  const [bannerEmbedUrl, setBannerEmbedUrl] = useState('');
  const [bannerSocialType, setBannerSocialType] = useState<SocialVideoType | null>(null);
  const [headerEmbedDraft, setHeaderEmbedDraft] = useState('');
  const [sectionEmbedDrafts, setSectionEmbedDrafts] = useState<Record<string, string>>({});
  const [sections, setSections] = useState<ArticleSection[]>([]);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [uploadFileType, setUploadFileType] = useState<'image' | 'pdf' | null>(null);

  const [showAddMenu, setShowAddMenu] = useState(false);
  const [uploadContext, setUploadContext] = useState<UploadContext>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const uploading = uploadContext !== null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(isEditMode);
  const [draggedSectionIndex, setDraggedSectionIndex] = useState<number | null>(null);

  const headerFileRef = useRef<HTMLInputElement>(null);
  const contentMediaRef = useRef<HTMLInputElement>(null);
  const pdfFileRef = useRef<HTMLInputElement>(null);
  const pendingContentMediaId = useRef<string | null>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);

  const returnPath = (location.state as { from?: string })?.from || `${ROUTES.LIBRARY}/articles`;

  useEffect(() => {
    if (!isEditMode || !articleId) return;
    const load = async () => {
      try {
        const data = await getArticle(articleId);
        if (!data) {
          setError(t('article.notFound'));
          return;
        }
        setTitle(data.title);
        setCreationMode(data.creationMode);
        setBannerImage(data.bannerImage || '');
        setBannerVideo(data.bannerVideo ?? null);
        setBannerEmbedUrl(data.bannerEmbedUrl || '');
        setBannerSocialType(data.bannerSocialType ?? null);
        setHeaderEmbedDraft(data.bannerEmbedUrl || '');
        setSections(
          [...(data.sections ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
        );
        setPdfUrl(data.pdfUrl || '');
        setUploadFileType(
          data.uploadFileType ??
            (data.pdfUrl && (data.heroImage === data.pdfUrl || /\.(jpe?g|png|gif|webp|bmp|svg)(\?|$)/i.test(data.pdfUrl))
              ? 'image'
              : data.pdfUrl
                ? 'pdf'
                : null),
        );
        setPdfFileName(data.pdfUrl ? (data.uploadFileType === 'image' ? 'Image' : 'PDF') : '');
      } catch {
        setError(t('article.failedToLoad'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [articleId, isEditMode, t]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setShowAddMenu(false);
      }
    };
    if (showAddMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showAddMenu]);

  const handleHeaderMediaUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setError(t('article.headerMediaOnly'));
      return;
    }

    setUploadContext({ target: 'header' });
    setUploadProgress(0);
    setError('');
    try {
      const result = await uploadToCloudinary(file, (p) => setUploadProgress(p));
      setBannerEmbedUrl('');
      setBannerSocialType(null);
      setHeaderEmbedDraft('');
      if (isVideo) {
        setBannerVideo(result.secure_url);
        setBannerImage('');
      } else {
        setBannerImage(result.secure_url);
        setBannerVideo(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('article.uploadFailed'));
    } finally {
      setUploadContext(null);
      setUploadProgress(0);
      if (headerFileRef.current) headerFileRef.current.value = '';
    }
  }, [t]);

  const handleContentMediaUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const sectionId = pendingContentMediaId.current;
    if (!file || !sectionId) return;

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setError(t('article.contentMediaOnly'));
      return;
    }

    setUploadContext({ target: 'content-media', sectionId });
    setUploadProgress(0);
    setError('');
    try {
      const result = await uploadToCloudinary(file, (p) => setUploadProgress(p));
      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId
            ? { ...s, src: result.secure_url, mediaType: isVideo ? 'video' : 'image' }
            : s,
        ),
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('article.uploadFailed'));
    } finally {
      setUploadContext(null);
      setUploadProgress(0);
      pendingContentMediaId.current = null;
      if (contentMediaRef.current) contentMediaRef.current.value = '';
    }
  }, [t]);

  const handlePdfUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    if (!isImage && !isPdf) {
      setError(t('article.pdfOnly'));
      return;
    }

    setUploadContext({ target: 'pdf' });
    setUploadProgress(0);
    setError('');
    try {
      const result = await uploadToCloudinary(file, (p) => setUploadProgress(p));
      setPdfUrl(result.secure_url);
      setUploadFileType(isImage ? 'image' : 'pdf');
      setPdfFileName(file.name);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('article.uploadFailed'));
    } finally {
      setUploadContext(null);
      setUploadProgress(0);
      if (pdfFileRef.current) pdfFileRef.current.value = '';
    }
  }, [t]);

  const addSection = (type: AddMenuOption) => {
    setShowAddMenu(false);
    if (type === 'header') {
      headerFileRef.current?.click();
      return;
    }

    const newSection: ArticleSection = {
      id: uuidv4(),
      type: type === 'content-media' ? 'content-media' : type,
      text: type === 'subtitle' ? '' : type === 'paragraph' ? '' : undefined,
      order: sections.length,
    };
    setSections((prev) => [...prev, newSection]);
  };

  const updateSection = (id: string | undefined, updates: Partial<ArticleSection>) => {
    if (!id) return;
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const merged = { ...s, ...updates };
        // Firestore cannot store undefined — drop cleared optional fields
        if (updates.mediaType === undefined) delete merged.mediaType;
        if (updates.socialType === undefined) delete merged.socialType;
        if (updates.src === '') {
          delete merged.src;
          delete merged.socialType;
        }
        return merged;
      }),
    );
  };

  const removeSection = (id: string | undefined) => {
    if (!id) return;
    setSections((prev) => prev.filter((s) => s.id !== id).map((s, i) => ({ ...s, order: i })));
  };

  const handleSectionDragOver = (index: number) => (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedSectionIndex === null || draggedSectionIndex === index) return;
    setSections((prev) => {
      const list = [...prev];
      const [dragged] = list.splice(draggedSectionIndex, 1);
      list.splice(index, 0, dragged);
      return list.map((s, i) => ({ ...s, order: i }));
    });
    setDraggedSectionIndex(index);
  };

  const removeHeaderMedia = () => {
    setBannerImage('');
    setBannerVideo(null);
    setBannerEmbedUrl('');
    setBannerSocialType(null);
    setHeaderEmbedDraft('');
  };

  const handleHeaderEmbedDraftChange = (value: string) => {
    setHeaderEmbedDraft(value);
    const trimmed = value.trim();
    if (!trimmed) return;

    const parsed = parseSocialVideo(trimmed);
    if (!parsed) return;

    setError('');
    setBannerImage('');
    setBannerVideo(null);
    setBannerEmbedUrl(parsed.url);
    setBannerSocialType(parsed.type);
    setHeaderEmbedDraft(parsed.url);
  };

  const handleSectionEmbedDraftChange = (sectionId: string | undefined, value: string) => {
    if (!sectionId) return;
    setSectionEmbedDrafts((prev) => ({ ...prev, [sectionId]: value }));

    const trimmed = value.trim();
    if (!trimmed) return;

    const parsed = parseSocialVideo(trimmed);
    if (!parsed) return;

    setError('');
    updateSection(sectionId, {
      src: parsed.url,
      mediaType: 'embed',
      socialType: parsed.type,
    });
    setSectionEmbedDrafts((prev) => {
      const next = { ...prev };
      delete next[sectionId];
      return next;
    });
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setError(t('article.titleRequired'));
      return;
    }

    if (creationMode === 'pdf' && !pdfUrl) {
      setError(t('article.pdfRequired'));
      return;
    }

    if (!currentUser?.uid) {
      setError(t('article.signInRequired'));
      return;
    }

    setSaving(true);
    setError('');

    const heroImage =
      creationMode === 'pdf'
        ? (uploadFileType === 'image' ? pdfUrl : '')
        : getArticleHeroImage({
            heroImage: '',
            bannerImage,
            bannerEmbedUrl,
            bannerSocialType: bannerSocialType ?? undefined,
            sections,
          });

    const payload = {
      title: title.trim(),
      headerOrder: ['title', 'header'] as ArticleHeaderBlock[],
      bannerImage: creationMode === 'content' ? bannerImage : '',
      bannerVideo: creationMode === 'content' ? bannerVideo : null,
      bannerEmbedUrl: creationMode === 'content' ? bannerEmbedUrl || null : null,
      bannerSocialType: creationMode === 'content' ? bannerSocialType : null,
      sections: creationMode === 'content' ? sections : [],
      creationMode,
      pdfUrl: creationMode === 'pdf' ? pdfUrl : '',
      uploadFileType: creationMode === 'pdf' ? (uploadFileType ?? 'pdf') : undefined,
      heroImage,
      createdBy: currentUser.uid,
    };

    try {
      if (isEditMode && articleId) {
        const { createdBy: _omit, ...updatePayload } = payload;
        await updateArticle(articleId, updatePayload);
        navigate(ROUTES.ARTICLE_DETAIL.replace(':id', articleId), {
          state: { from: returnPath },
        });
      } else {
        const newId = await createArticle(payload);
        navigate(ROUTES.ARTICLE_DETAIL.replace(':id', newId), {
          state: { from: returnPath },
        });
      }
    } catch (err: unknown) {
      console.error('Failed to save article:', err);
      const code = (err as { code?: string })?.code;
      const message = err instanceof Error ? err.message : '';
      if (code === 'permission-denied' || message === 'AUTH_REQUIRED') {
        setError(t('article.permissionDenied'));
      } else {
        setError(t('article.saveFailed'));
      }
    } finally {
      setSaving(false);
    }
  };

  const renderEmbedLinkInput = (draft: string, onDraftChange: (value: string) => void) => {
    const parsed = draft.trim() ? parseSocialVideo(draft) : null;
    return (
      <div className="add-article-embed-field">
        <p className="add-article-embed-or">{t('article.orEmbedLink')}</p>
        <input
          type="url"
          className="add-article-embed-input"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder={t('article.embedUrlPlaceholder')}
        />
        {parsed && <SocialVideoLinkPreview url={draft} />}
        {draft.trim() && !parsed && (
          <p className="add-article-embed-error">{t('article.invalidEmbedUrl')}</p>
        )}
      </div>
    );
  };

  const renderUploadProgress = () => (
    <div className="add-article-media-upload add-article-media-uploading">
      <MdCloudUpload size={32} color="#4a90e2" />
      <div className="add-article-upload-progress-bar">
        <div className="add-article-upload-progress-fill" style={{ width: `${uploadProgress}%` }} />
      </div>
      <p className="add-article-upload-progress-text">{t('article.uploading', { progress: uploadProgress })}</p>
    </div>
  );

  const renderSection = (section: ArticleSection, index: number) => {
    return (
      <div
        key={section.id}
        className={`add-article-section-block ${draggedSectionIndex === index ? 'add-article-section-block-dragging' : ''}`}
        onDragOver={handleSectionDragOver(index)}
        onDragEnd={() => setDraggedSectionIndex(null)}
      >
        <div
          className="add-article-section-actions"
          draggable
          onDragStart={() => setDraggedSectionIndex(index)}
        >
          <div className="add-article-section-actions-left">
            <span className="add-article-drag-btn" title={t('article.reorder')}>
              <MdDragIndicator size={20} />
            </span>
            <span className="add-article-block-label">
              {section.type === 'subtitle' && t('article.subtitle')}
              {section.type === 'paragraph' && t('article.paragraph')}
              {section.type === 'content-media' && t('article.contentMedia')}
            </span>
          </div>
          <button type="button" onClick={() => removeSection(section.id)} className="add-article-section-delete">
            <MdDelete size={20} />
          </button>
        </div>

        {section.type === 'subtitle' && (
          <input
            className="add-article-subtitle-input"
            value={section.text || ''}
            onChange={(e) => updateSection(section.id, { text: e.target.value })}
            placeholder={t('article.subtitlePlaceholder')}
          />
        )}

        {section.type === 'paragraph' && (
          <SimpleRichTextEditor
            value={section.text || ''}
            onChange={(html) => updateSection(section.id, { text: html })}
            placeholder={t('article.paragraphPlaceholder')}
          />
        )}

        {section.type === 'content-media' && (
          uploadContext?.target === 'content-media' && uploadContext.sectionId === section.id ? (
            renderUploadProgress()
          ) : section.src ? (
            <div className="add-article-media-preview">
              {section.mediaType === 'embed' && section.socialType ? (
                <SocialVideoLinkPreview url={section.src} socialType={section.socialType} showValidLabel={false} />
              ) : section.mediaType === 'video' ? (
                <video src={section.src} controls />
              ) : (
                <img src={section.src} alt="" />
              )}
              <button
                type="button"
                className="add-article-media-remove"
                onClick={() => updateSection(section.id, { src: '', mediaType: undefined, socialType: undefined })}
              >
                <MdClose size={18} />
              </button>
            </div>
          ) : (
            <div className="add-article-media-options">
              <div
                className="add-article-media-upload"
                onClick={() => {
                  pendingContentMediaId.current = section.id;
                  contentMediaRef.current?.click();
                }}
                role="button"
                tabIndex={0}
              >
                <MdCloudUpload size={28} color="#9ca3af" />
                <p style={{ margin: '8px 0 0', color: '#6b7280', fontSize: 14 }}>{t('article.contentMediaHint')}</p>
              </div>
              {renderEmbedLinkInput(
                (section.id && sectionEmbedDrafts[section.id]) || '',
                (value) => handleSectionEmbedDraftChange(section.id, value),
              )}
            </div>
          )
        )}
      </div>
    );
  };

  if (loading) {
    return <SkeletonLoader type="article-editor-page" />;
  }

  return (
    <div className="add-article-page">
      <div className="add-article-header">
        <button type="button" className="add-article-back" onClick={() => navigate(returnPath)}>
          <GoChevronLeft size={20} />
          {t('common.back')}
        </button>
        <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>
          {isEditMode ? t('article.editArticle') : t('article.addArticle')}
        </h1>
      </div>

      <div className="add-article-mode-tabs">
        <button
          type="button"
          className={`add-article-mode-tab ${creationMode === 'content' ? 'active' : ''}`}
          onClick={() => setCreationMode('content')}
        >
          {t('article.addContent')}
        </button>
        <button
          type="button"
          className={`add-article-mode-tab ${creationMode === 'pdf' ? 'active' : ''}`}
          onClick={() => setCreationMode('pdf')}
        >
          {t('article.uploadPdf')}
        </button>
      </div>

      {creationMode === 'content' ? (
        <>
          <div className="add-article-header-blocks">
            <div className="add-article-block">
              <div className="add-article-block-header">
                <span className="add-article-block-label">{t('article.titleLabel')}</span>
              </div>
              <textarea
                className="add-article-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('article.titlePlaceholder')}
                rows={3}
                maxLength={200}
              />
              <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>{t('article.titleMaxLines')}</div>
            </div>

            <div className="add-article-block">
              <div className="add-article-block-header">
                <span className="add-article-block-label">{t('article.headerMedia')}</span>
              </div>
              {uploadContext?.target === 'header' ? (
                renderUploadProgress()
              ) : bannerEmbedUrl && bannerSocialType ? (
                <div className="add-article-media-preview">
                  <SocialVideoLinkPreview
                    url={bannerEmbedUrl}
                    socialType={bannerSocialType}
                    showValidLabel={false}
                  />
                  <button type="button" className="add-article-media-remove" onClick={removeHeaderMedia}>
                    <MdClose size={18} />
                  </button>
                </div>
              ) : bannerImage || bannerVideo ? (
                <div className="add-article-media-preview">
                  {bannerVideo ? (
                    <video src={bannerVideo} controls />
                  ) : (
                    <img src={bannerImage} alt="Header" />
                  )}
                  <button type="button" className="add-article-media-remove" onClick={removeHeaderMedia}>
                    <MdClose size={18} />
                  </button>
                </div>
              ) : (
                <div className="add-article-media-options">
                  <div
                    className="add-article-media-upload"
                    onClick={() => headerFileRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && headerFileRef.current?.click()}
                  >
                    <MdCloudUpload size={32} color="#9ca3af" />
                    <p style={{ margin: '8px 0 0', color: '#6b7280', fontSize: 14 }}>{t('article.headerMediaHint')}</p>
                  </div>
                  {renderEmbedLinkInput(headerEmbedDraft, handleHeaderEmbedDraftChange)}
                </div>
              )}
            </div>
          </div>

          <hr className="add-article-divider" />

          <div className="add-article-sections">
            {sections.map((section, index) => renderSection(section, index))}
          </div>

          <div className="add-article-add-wrapper" ref={addMenuRef}>
            <button
              type="button"
              className="add-article-add-btn"
              onClick={() => setShowAddMenu(!showAddMenu)}
              title={t('article.addBlock')}
            >
              <MdAdd size={24} />
            </button>
            {showAddMenu && (
              <div className="add-article-add-menu">
                <button type="button" onClick={() => addSection('header')}>
                  <MdImage size={20} /> {t('article.headerMedia')}
                </button>
                <button type="button" onClick={() => addSection('subtitle')}>
                  <MdTitle size={20} /> {t('article.subtitle')}
                </button>
                <button type="button" onClick={() => addSection('paragraph')}>
                  <MdTextFields size={20} /> {t('article.paragraph')}
                </button>
                <button type="button" onClick={() => addSection('content-media')}>
                  <MdVideocam size={20} /> {t('article.contentMedia')}
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="add-article-block" style={{ marginBottom: 16 }}>
            <span className="add-article-block-label">{t('article.titleLabel')}</span>
            <textarea
              className="add-article-title-input"
              style={{ marginTop: 8 }}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('article.titlePlaceholder')}
              rows={3}
              maxLength={200}
            />
          </div>

          {uploadContext?.target === 'pdf' ? (
            <div className="add-article-pdf-zone add-article-media-uploading">
              {renderUploadProgress()}
            </div>
          ) : pdfUrl ? (
            uploadFileType === 'image' ? (
              <div className="add-article-media-preview">
                <img src={pdfUrl} alt={pdfFileName || 'Upload'} />
                <button
                  type="button"
                  className="add-article-media-remove"
                  onClick={() => { setPdfUrl(''); setPdfFileName(''); setUploadFileType(null); }}
                >
                  <MdClose size={18} />
                </button>
              </div>
            ) : (
              <div className="add-article-pdf-preview">
                <MdPictureAsPdf size={32} color="#dc2626" />
                <span style={{ flex: 1, fontSize: 14 }}>{pdfFileName || t('article.pdfUploaded')}</span>
                <button
                  type="button"
                  onClick={() => { setPdfUrl(''); setPdfFileName(''); setUploadFileType(null); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  <MdDelete size={20} color="#9ca3af" />
                </button>
              </div>
            )
          ) : (
            <div
              className="add-article-pdf-zone"
              onClick={() => pdfFileRef.current?.click()}
              role="button"
              tabIndex={0}
            >
              <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginBottom: 8 }}>
                <MdPictureAsPdf size={36} color="#9ca3af" />
                <MdImage size={36} color="#9ca3af" />
              </div>
              <p style={{ margin: '12px 0 0', color: '#6b7280' }}>{t('article.pdfUploadHint')}</p>
            </div>
          )}
        </>
      )}

      {error && <p className="add-article-error">{error}</p>}

      <div className="add-article-footer">
        <button type="button" className="add-article-cancel-btn" onClick={() => navigate(returnPath)}>
          {t('common.cancel')}
        </button>
        <button type="button" className="add-article-save-btn" onClick={handleSave} disabled={saving || uploading}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>

      <input ref={headerFileRef} type="file" accept="image/*,video/*" hidden onChange={handleHeaderMediaUpload} />
      <input ref={contentMediaRef} type="file" accept="image/*,video/*" hidden onChange={handleContentMediaUpload} />
      <input ref={pdfFileRef} type="file" accept="image/*,application/pdf" hidden onChange={handlePdfUpload} />
    </div>
  );
};

export default AddArticle;
