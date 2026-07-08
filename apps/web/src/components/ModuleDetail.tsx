import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../config/supabase';
import { MdArrowBack, MdDragIndicator, MdMusicNote, MdLibraryBooks, MdPlayArrow, MdArticle, MdGraphicEq, MdTimer, MdQueueMusic } from 'react-icons/md';
import { GoChevronLeft } from 'react-icons/go';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { ROUTES } from '../utils/routes';
import { getAllModules } from '../utils/modulesData';
import { libraryData, type ExerciseCollection, type IndividualExercise } from '../utils/libraryData';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData } from '../services/userService';
import type { User } from '../types/user';
import type { Module, ModuleContentItem, ModuleContentItemType } from '../types/module';
import SkeletonLoader from './SkeletonLoader';
import './ModuleDetail.css';
import './Library.css';

interface ContentItem {
  id: string;
  type: 'exercise' | 'raag' | 'song' | 'knowledge' | 'laya' | 'tihai' | 'taal';
  label: string;
  description?: string;
  collection?: ExerciseCollection;
  exercise?: IndividualExercise;
}

const ModuleDetail = () => {
  const navigate = useNavigate();
  const { moduleId } = useParams<{ moduleId: string }>();
  const { currentUser } = useAuth();
  const navigationConfig = useNavigationConfig();
  const [userData, setUserData] = useState<User | null>(null);
  const [module, setModule] = useState<Module | undefined>();
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [moduleContentItems, setModuleContentItems] = useState<ModuleContentItem[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());
  const [useNewFormat, setUseNewFormat] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      if (!currentUser) {
        setLoading(false);
        return;
      }

      try {
        const user = await fetchUserData(currentUser.uid);
        setUserData(user);
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentUser]);

  useEffect(() => {
    if (!moduleId) return;

    const loadModule = async () => {
      try {
        const { data, error } = await supabase.from('modules').select('*').eq('id', moduleId).single();
        if (error) throw error;
        if (data) {
          const fbModule: Module = {
            moduleId: data.id,
            moduleName: data.module_name,
            createdBy: data.created_by,
            moduleContentItems: data.module_content_items || [],
            moduleContent: data.module_content || [],
          } as any;
          setModule(fbModule);

          if (fbModule.moduleContentItems && fbModule.moduleContentItems.length > 0) {
            setUseNewFormat(true);
            setModuleContentItems(fbModule.moduleContentItems.sort((a, b) => a.order - b.order));
          }
          return;
        }
      } catch (error) {
        console.error('Error loading Firebase module:', error);
      }

      // Fallback to static data
      const foundModule = getAllModules().find(m => m.moduleId === moduleId);
      setModule(foundModule);

      if (foundModule) {
        const items: ContentItem[] = [];

        (foundModule.moduleContent.individualExerciseIds || []).forEach(id => {
          const collection = libraryData.exerciseCollections.find(c => c.exerciseCollectionId === id);
          if (collection) {
            if (collection.exerciseCollectionType === 'Article') {
              items.push({
                id,
                type: 'knowledge',
                label: collection.exerciseCollectionLabel,
                description: collection.exerciseCollectionDescription,
                collection
              });
            } else {
              items.push({
                id,
                type: 'exercise',
                label: collection.exerciseCollectionLabel,
                description: collection.exerciseCollectionDescription,
                collection
              });
            }
          }
        });

        (foundModule.moduleContent.raagIds || []).forEach(id => {
          const exercise = libraryData.individualExercises.find(e => e.individualExerciseId === id);
          if (exercise) {
            items.push({
              id,
              type: 'raag',
              label: exercise.individualExerciseLabel,
              exercise
            });
          }
        });

        (foundModule.moduleContent.songIds || []).forEach(id => {
          if (id.startsWith('coll_')) {
            const collection = libraryData.exerciseCollections.find(c => c.exerciseCollectionId === id);
            if (collection) {
              items.push({
                id,
                type: 'song',
                label: collection.exerciseCollectionLabel,
                description: collection.exerciseCollectionDescription,
                collection
              });
            }
          } else {
            const exercise = libraryData.individualExercises.find(e => e.individualExerciseId === id);
            if (exercise) {
              items.push({
                id,
                type: 'song',
                label: exercise.individualExerciseLabel,
                exercise
              });
            }
          }
        });

        (foundModule.moduleContent.knowledgeBaseIds || []).forEach(id => {
          const collection = libraryData.exerciseCollections.find(c => c.exerciseCollectionId === id);
          if (collection) {
            items.push({
              id,
              type: 'knowledge',
              label: collection.exerciseCollectionLabel,
              description: collection.exerciseCollectionDescription,
              collection
            });
          }
        });

        setContentItems(items);
      }
    };

    loadModule();
  }, [moduleId]);

  const isInstructor = userData?.accountType === 'Instructor';

  const handleDragStart = (index: number) => {
    if (!isInstructor) return;
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (!isInstructor || draggedIndex === null) return;
    e.preventDefault();

    if (draggedIndex !== index) {
      if (useNewFormat) {
        const newItems = [...moduleContentItems];
        const draggedItem = newItems[draggedIndex];
        newItems.splice(draggedIndex, 1);
        newItems.splice(index, 0, draggedItem);
        setModuleContentItems(newItems.map((item, i) => ({ ...item, order: i })));
      } else {
        const newItems = [...contentItems];
        const draggedItem = newItems[draggedIndex];
        newItems.splice(draggedIndex, 1);
        newItems.splice(index, 0, draggedItem);
        setContentItems(newItems);
      }
      setDraggedIndex(index);
    }
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'exercise':
      case 'exerciseCollection':
        return <MdMusicNote />;
      case 'raag':
        return <MdLibraryBooks />;
      case 'song':
        return <MdPlayArrow />;
      case 'knowledge':
        return <MdArticle />;
      case 'laya':
        return <MdGraphicEq />;
      case 'tihai':
        return <MdTimer />;
      case 'taal':
        return <MdQueueMusic />;
      default:
        return <MdMusicNote />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'exercise':
      case 'exerciseCollection':
        return 'Exercise';
      case 'raag':
        return 'Raag';
      case 'song':
        return 'Song';
      case 'knowledge':
        return 'Knowledge Base';
      case 'laya':
        return 'Laya';
      case 'tihai':
        return 'Tihai';
      case 'taal':
        return 'Taal';
      default:
        return 'Content';
    }
  };

  const getTypeBadgeClass = (type: string) => {
    switch (type) {
      case 'raag': return 'type-badge-raag';
      case 'song': return 'type-badge-song';
      case 'exercise':
      case 'exerciseCollection': return 'type-badge-exercise';
      case 'laya': return 'type-badge-laya';
      case 'tihai': return 'type-badge-tihai';
      case 'taal': return 'type-badge-taal';
      default: return '';
    }
  };

  if (loading) {
    return (
      <>
        <header className="library-header">
          <div className="header-left">
            <SkeletonLoader type="button" style={{ height: '36px', width: '100px' }} />
            <SkeletonLoader type="text" style={{ height: '32px', width: '300px', marginLeft: '16px' }} />
          </div>
        </header>
        <div className="module-description-section">
          <SkeletonLoader type="text" style={{ height: '16px', width: '100%', marginBottom: '8px' }} />
          <SkeletonLoader type="text" style={{ height: '16px', width: '90%' }} />
        </div>
        <div className="module-content-list">
          <SkeletonLoader count={5} type="card" style={{ height: '80px', marginBottom: '12px' }} />
        </div>
      </>
    );
  }

  if (!module) {
    return (
      <>
        <header className="library-header">
          <div className="header-left">
            <button
              onClick={() => navigate(ROUTES.MODULES)}
              className="back-button"
              type="button"
              aria-label="Go back to modules"
            >
              <MdArrowBack />
            </button>
            <h1 className="library-title">Module Not Found</h1>
          </div>
        </header>
        <div className="page-container">
          <p>The requested module could not be found.</p>
        </div>
      </>
    );
  }

  const renderItems = useNewFormat ? moduleContentItems : contentItems;

  return (
    <>
      <header className="library-header">
        <div className="header-left">
          <button
            onClick={() => navigate(ROUTES.MODULES)}
            className="back-button"
            type="button"
            aria-label="Go back to modules"
          >
            <GoChevronLeft />
          </button>
          <h1 className="library-title">{module.moduleLabel}</h1>
        </div>
      </header>

      {module.moduleDescription && (
        <div className="module-description-section">
          <p>{module.moduleDescription}</p>
        </div>
      )}

      <div className="module-content-list">
        {renderItems.length === 0 ? (
          <div className="no-content">
            <p>No content available in this module.</p>
          </div>
        ) : useNewFormat ? (
          moduleContentItems.map((item, index) => (
            <div
              key={item.id}
              className={`module-content-item ${isInstructor ? 'draggable' : ''} ${draggedIndex === index ? 'dragging' : ''}`}
              draggable={isInstructor}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              onClick={() => {
                const targetId = item.parentContentId || item.contentId;
                const compositionId = item.parentContentId ? item.contentId : undefined;

                if (item.type === 'exerciseCollection') {
                  navigate(ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', item.contentId));
                } else if (item.type === 'raag') {
                  navigate(ROUTES.RAAG_DETAIL_NOTATION.replace(':id', targetId), { state: { compositionId } });
                } else if (item.type === 'song') {
                  navigate(ROUTES.SONG_DETAIL_NOTATION.replace(':id', targetId), { state: { compositionId } });
                } else if (item.type === 'taal') {
                  navigate(ROUTES.TAAL_DETAIL_NOTATION.replace(':id', targetId), { state: { compositionId } });
                } else if (item.type === 'laya') {
                  navigate(ROUTES.LAYA_DETAIL_NOTATION.replace(':id', targetId), { state: { compositionId } });
                } else if (item.type === 'tihai') {
                  navigate(ROUTES.TIHAI_DETAIL_NOTATION.replace(':id', targetId), { state: { compositionId } });
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              {isInstructor && (
                <div className="drag-handle">
                  <MdDragIndicator />
                </div>
              )}
              <div className="content-item-icon">
                {getTypeIcon(item.type)}
              </div>
              <div className="content-item-info">
                <h3 className="content-item-title">{item.contentName}</h3>
                {item.description && (
                  <p className="content-item-description">{item.description}</p>
                )}
                <span className={`content-item-type ${getTypeBadgeClass(item.type)}`}>
                  {getTypeLabel(item.type)}
                </span>
              </div>
            </div>
          ))
        ) : (
          contentItems.map((item, index) => (
            <div
              key={item.id}
              className={`module-content-item ${isInstructor ? 'draggable' : ''} ${draggedIndex === index ? 'dragging' : ''}`}
              draggable={isInstructor}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              onClick={() => {
                if (item.collection) {
                  navigate(`/exercise-collection/${item.collection.exerciseCollectionId}`);
                } else if (item.exercise) {
                  navigate(`/exercise/${item.exercise.individualExerciseId}`);
                }
              }}
              style={{ cursor: item.collection || item.exercise ? 'pointer' : 'default' }}
            >
              {isInstructor && (
                <div className="drag-handle">
                  <MdDragIndicator />
                </div>
              )}
              {item.collection?.exerciseCollectionImage && !imageErrors.has(item.id) ? (
                <div className="content-item-image">
                  <img
                    src={item.collection.exerciseCollectionImage}
                    alt={item.label}
                    style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '8px' }}
                    onError={() => {
                      setImageErrors(prev => new Set(prev).add(item.id));
                    }}
                  />
                </div>
              ) : (
                <div className="content-item-icon">
                  {getTypeIcon(item.type)}
                </div>
              )}
              <div className="content-item-info">
                <h3 className="content-item-title">{item.label}</h3>
                {item.description && (
                  <p className="content-item-description">{item.description}</p>
                )}
                <span className="content-item-type">{getTypeLabel(item.type)}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
};

export default ModuleDetail;
