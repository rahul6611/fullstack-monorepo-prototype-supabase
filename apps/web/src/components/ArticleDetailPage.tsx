import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GoChevronLeft } from 'react-icons/go';
import { MdEdit, MdDelete, MdMoreVert } from 'react-icons/md';
import { ROUTES } from '../utils/routes';
import { getArticle, deleteArticle } from '../services/articleService';
import type { ArticleData } from '../types/article';
import ArticleDetail from './ArticleDetail';
import PdfViewer from './PdfViewer';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import SkeletonLoader from './SkeletonLoader';
import './ArticleDetail.css';
import './Library.css';

const ArticleDetailPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();
  const [article, setArticle] = useState<ArticleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const optionsRef = useRef<HTMLDivElement>(null);

  const returnPath = (location.state as { from?: string })?.from || `${ROUTES.LIBRARY}/articles`;
  const articleId = article?.id || id;

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      try {
        const data = await getArticle(id);
        if (!data) {
          setError(t('article.notFound'));
        } else {
          setArticle(data);
        }
      } catch {
        setError(t('article.failedToLoad'));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, t]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) {
        setShowOptionsMenu(false);
      }
    };
    if (showOptionsMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showOptionsMenu]);

  const handleEdit = () => {
    if (!articleId) return;
    setShowOptionsMenu(false);
    navigate(ROUTES.EDIT_ARTICLE.replace(':articleId', articleId), { state: { from: returnPath } });
  };

  const handleDelete = async () => {
    if (!articleId) return;
    await deleteArticle(articleId);
    navigate(returnPath);
  };

  const renderTopBar = () => (
    <div className="article-detail-top-bar">
      <button type="button" className="article-detail-back-btn" onClick={() => navigate(returnPath)}>
        <GoChevronLeft size={20} />
        {t('common.back')}
      </button>
      <div className="article-detail-options" ref={optionsRef}>
        <button
          type="button"
          className="article-detail-options-btn"
          onClick={() => setShowOptionsMenu((open) => !open)}
          aria-label={t('article.moreOptions')}
        >
          <MdMoreVert size={22} />
        </button>
        {showOptionsMenu && (
          <div className="article-detail-options-menu">
            <button type="button" className="article-detail-options-item" onClick={handleEdit}>
              <MdEdit size={18} />
              {t('common.edit')}
            </button>
            <button
              type="button"
              className="article-detail-options-item article-detail-options-item--danger"
              onClick={() => {
                setShowOptionsMenu(false);
                setShowDeleteModal(true);
              }}
            >
              <MdDelete size={18} />
              {t('common.delete')}
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (loading) {
    return <SkeletonLoader type="article-detail-page" />;
  }

  if (error || !article) {
    return (
      <div style={{ padding: 20 }}>
        <button type="button" className="add-article-back" onClick={() => navigate(returnPath)}>
          <GoChevronLeft size={20} />
          {t('common.back')}
        </button>
        <p>{error || t('article.notFound')}</p>
      </div>
    );
  }

  const isUploadMode = article.creationMode === 'pdf' && article.pdfUrl;
  const isImageUpload =
    isUploadMode &&
    (article.uploadFileType === 'image' ||
      (!article.uploadFileType &&
        (article.heroImage === article.pdfUrl ||
          /\.(jpe?g|png|gif|webp|bmp|svg)(\?|$)/i.test(article.pdfUrl || ''))));

  return (
    <div className="article-detail-page">
      {renderTopBar()}

      {isUploadMode ? (
        <div className="article-upload-view">
          {isImageUpload ? (
            <>
              <div className="article-body article-body--upload-header">
                <header className="article-header-meta">
                  <h1 className="article-title">{article.title}</h1>
                </header>
              </div>
              <div className="article-upload-image-view">
                <img src={article.pdfUrl} alt={article.title} />
              </div>
            </>
          ) : (
            <>
              <div className="article-body article-body--upload-pdf">
                <header className="article-header-meta article-header-meta--compact">
                  <h1 className="article-title">{article.title}</h1>
                </header>
              </div>
              <div className="article-upload-pdf-view">
                <PdfViewer url={article.pdfUrl!} />
              </div>
            </>
          )}
        </div>
      ) : (
        <ArticleDetail articleData={article} />
      )}

      <DeleteConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title={t('article.deleteTitle')}
        message={t('article.deleteMessage')}
        itemName={article.title}
      />
    </div>
  );
};

export default ArticleDetailPage;
