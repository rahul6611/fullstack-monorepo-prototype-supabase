import { useState, useEffect, useCallback } from 'react';
import {
  MdClose,
  MdAdd,
  MdDragIndicator,
  MdDelete,
  MdChevronLeft,
  MdMusicNote,
  MdPlayArrow,
  MdLibraryBooks,
  MdGraphicEq,
  MdTimer,
  MdQueueMusic,
} from 'react-icons/md';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData } from '../services/userService';
import { getAllRaags, getGatBandishEntries, type RaagData, type GatBandishEntry } from '../services/raagService';
import { getAllExerciseCollections, type ExerciseCollectionData } from '../services/exerciseCollectionService';
import { getSharedItemIdsForStudent, getSharedItemIdsForInstructor } from '../services/shareService';
import type { ModuleContentItem, ModuleContentItemType, Module, ModuleDifficultyLevel } from '../types/module';
import './AddModuleModal.css';

interface AddModuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, description: string, items: ModuleContentItem[], difficulty: ModuleDifficultyLevel) => void | Promise<void>;
  editModule?: Module | null;
  isSaving?: boolean;
  hasLayaTihai?: boolean;
  hasTaal?: boolean;
}

interface LibraryItem {
  id: string;
  name: string;
  description?: string;
}

const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const AddModuleModal: React.FC<AddModuleModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editModule,
  isSaving = false,
  hasLayaTihai = false,
  hasTaal = false,
}) => {
  const { currentUser } = useAuth();

  const [moduleName, setModuleName] = useState('');
  const [moduleDescription, setModuleDescription] = useState('');
  const [contentItems, setContentItems] = useState<ModuleContentItem[]>([]);
  const [moduleDifficultyLevel, setModuleDifficultyLevel] = useState<ModuleDifficultyLevel>('basic');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const [showPicker, setShowPicker] = useState(false);
  const [pickerStep, setPickerStep] = useState<'type' | 'list'>('type');
  const [pickerType, setPickerType] = useState<ModuleContentItemType | null>(null);
  const [pickerItems, setPickerItems] = useState<LibraryItem[]>([]);
  const [selectedPickerIds, setSelectedPickerIds] = useState<string[]>([]);
  const [selectedPickerNames, setSelectedPickerNames] = useState<Record<string, string>>({});
  const [loadingPicker, setLoadingPicker] = useState(false);

  const [isSelectingComposition, setIsSelectingComposition] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const [selectedParentName, setSelectedParentName] = useState('');
  const [compositionItems, setCompositionItems] = useState<LibraryItem[]>([]);

  const [raagItems, setRaagItems] = useState<RaagData[]>([]);
  const [songItems, setSongItems] = useState<RaagData[]>([]);
  const [layaItems, setLayaItems] = useState<RaagData[]>([]);
  const [tihaiItems, setTihaiItems] = useState<RaagData[]>([]);
  const [taalItems, setTaalItems] = useState<RaagData[]>([]);
  const [exerciseCollections, setExerciseCollections] = useState<ExerciseCollectionData[]>([]);
  const [libraryLoaded, setLibraryLoaded] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      if (editModule) {
        setModuleName(editModule.moduleLabel);
        setModuleDescription(editModule.moduleDescription || '');
        setContentItems(editModule.moduleContentItems || []);
        setModuleDifficultyLevel(editModule.moduleDifficultyLevel || 'basic');
      } else {
        setModuleName('');
        setModuleDescription('');
        setContentItems([]);
        setModuleDifficultyLevel('basic');
      }
    }
  }, [isOpen, editModule]);

  useEffect(() => {
    if (!isOpen || libraryLoaded) return;

    const loadLibrary = async () => {
      try {
        const ownerId = currentUser?.uid;
        const userData = ownerId ? await fetchUserData(ownerId) : null;

        const [raags, songs, collections, layas, tihais, taals] = await Promise.all([
          getAllRaags('raags'),
          getAllRaags('songs'),
          getAllExerciseCollections(),
          hasLayaTihai ? getAllRaags('laya') : Promise.resolve([]),
          hasLayaTihai ? getAllRaags('tihai') : Promise.resolve([]),
          hasTaal ? getAllRaags('taals') : Promise.resolve([]),
        ]);

        let sharedRaagIds: string[] = [];
        let sharedSongIds: string[] = [];
        let sharedCollectionIds: string[] = [];

        if (ownerId && userData) {
          if (userData.accountType === 'Instructor') {
            [sharedRaagIds, sharedSongIds, sharedCollectionIds] = await Promise.all([
              getSharedItemIdsForInstructor(ownerId, 'raag'),
              getSharedItemIdsForInstructor(ownerId, 'song'),
              getSharedItemIdsForInstructor(ownerId, 'exerciseCollection'),
            ]);
          }
        }

        const filterItems = <T extends { id: string; createdBy?: string; isSystemDefault?: boolean; musicSubStyleTypes?: string[] }>(
          items: T[],
          sharedIds: string[] = [],
          itemType: 'raag' | 'song' | 'taal' | 'exerciseCollection' = 'raag'
        ): T[] => {
          if (!ownerId) return items;
          const isInstructor = userData?.accountType === 'Instructor';
          const isStudent = userData?.accountType === 'Student';
          const isSuperAdmin = userData?.accountType === 'SuperAdmin';
          const hiddenIds = new Set(userData?.hiddenSystemDefaults?.[itemType] || []);
          const instructorStyles = isInstructor && userData?.musicSubStyleTypes?.length
            ? new Set(userData.musicSubStyleTypes.map(s => s.toLowerCase()))
            : null;

          return items.filter((item) => {
            const isOwn = item.createdBy === ownerId;
            const isShared = sharedIds.includes(item.id);
            const isSystem = item.isSystemDefault === true || !item.createdBy;

            if (isStudent) {
              return isShared || isOwn;
            }

            if (isSuperAdmin) {
              return isSystem;
            }

            if (isInstructor) {
              if (isOwn || isShared) return true;
              if (isSystem) {
                if (hiddenIds.has(item.id)) return false;
                if (instructorStyles) {
                  const tags = (item.musicSubStyleTypes || []).map(s => s.toLowerCase());
                  if (!tags.length) return false;
                  return tags.some(t => instructorStyles.has(t));
                }
                return true;
              }
              return false;
            }

            return isOwn || isShared || isSystem;
          });
        };

        const allFetched = [...raags, ...songs];
        const itemsMap = new Map<string, RaagData>();
        allFetched.forEach((item) => {
          if (!itemsMap.has(item.id)) itemsMap.set(item.id, item);
        });

        const combinedRaags = Array.from(itemsMap.values())
          .filter((r) => !r.musicSubStyleTypes?.some((t) => t.toLowerCase() === 'songs'));
        const combinedSongs = Array.from(itemsMap.values())
          .filter((r) => r.musicSubStyleTypes?.some((t) => t.toLowerCase() === 'songs'));

        setRaagItems(filterItems(combinedRaags, sharedRaagIds, 'raag'));
        setSongItems(filterItems(combinedSongs, sharedSongIds, 'song'));
        setExerciseCollections(filterItems(collections, sharedCollectionIds, 'exerciseCollection'));
        setLayaItems(filterItems(layas, [], 'exerciseCollection'));
        setTihaiItems(filterItems(tihais, [], 'exerciseCollection'));
        setTaalItems(filterItems(taals, [], 'taal'));
        setLibraryLoaded(true);
      } catch (e) {
        console.error('Error loading library for module modal:', e);
      }
    };

    void loadLibrary();
  }, [isOpen, libraryLoaded, currentUser, hasLayaTihai, hasTaal]);

  const resetPicker = () => {
    setShowPicker(false);
    setPickerStep('type');
    setPickerType(null);
    setPickerItems([]);
    setSelectedPickerIds([]);
    setSelectedPickerNames({});
    setIsSelectingComposition(false);
    setSelectedParentId(null);
    setSelectedParentName('');
    setCompositionItems([]);
    setLoadingPicker(false);
  };

  const openPicker = () => {
    setShowPicker(true);
    setPickerStep('type');
  };

  const handleTypeSelect = (type: ModuleContentItemType) => {
    setPickerType(type);
    setPickerStep('list');

    let items: LibraryItem[] = [];
    switch (type) {
      case 'raag':
        items = raagItems.map((r) => ({ id: r.id, name: r.name, description: r.description }));
        break;
      case 'song':
        items = songItems.map((s) => ({ id: s.id, name: s.name, description: s.description }));
        break;
      case 'exerciseCollection':
        items = exerciseCollections.map((c) => ({ id: c.id, name: c.title, description: c.description }));
        break;
      case 'laya':
        items = layaItems.map((l) => ({ id: l.id, name: l.name, description: l.description }));
        break;
      case 'tihai':
        items = tihaiItems.map((t) => ({ id: t.id, name: t.name, description: t.description }));
        break;
      case 'taal':
        items = taalItems.map((t) => ({ id: t.id, name: t.name, description: t.description }));
        break;
    }
    setPickerItems(items);
    setSelectedPickerIds([]);
    setSelectedPickerNames({});
  };

  const handlePickerItemClick = async (item: LibraryItem) => {
    if ((pickerType === 'raag' || pickerType === 'song') && !isSelectingComposition) {
      setSelectedParentId(item.id);
      setSelectedParentName(item.name);
      setLoadingPicker(true);
      try {
        const collName = pickerType === 'song' ? 'songs' : 'raags';
        const entries: GatBandishEntry[] = await getGatBandishEntries(item.id, collName);
        const comps = entries
          .map((e) => ({
            id: e.id || '',
            name: e.name || 'Composition',
            description: [e.type, e.taal, e.laya].filter(Boolean).join(' • ') || undefined,
          }))
          .filter((c) => c.id);

        if (comps.length === 0) {
          addItemsToModule([
            {
              id: uid(),
              type: pickerType!,
              contentId: item.id,
              contentName: item.name,
              description: item.description,
              order: contentItems.length,
            },
          ]);
          resetPicker();
          return;
        }
        setCompositionItems(comps);
        setIsSelectingComposition(true);
      } catch (e) {
        console.error('Error loading compositions:', e);
        setCompositionItems([]);
        setIsSelectingComposition(true);
      } finally {
        setLoadingPicker(false);
      }
      return;
    }

    if (isSelectingComposition) {
      setSelectedPickerIds((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id],
      );
      setSelectedPickerNames((prev) => ({ ...prev, [item.id]: item.name }));
    } else {
      setSelectedPickerIds((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id],
      );
      setSelectedPickerNames((prev) => ({ ...prev, [item.id]: item.name }));
    }
  };

  const addItemsToModule = (items: ModuleContentItem[]) => {
    setContentItems((prev) => {
      const next = [...prev];
      items.forEach((item) => {
        if (!next.some((n) => n.contentId === item.contentId && n.type === item.type)) {
          next.push({ ...item, order: next.length });
        }
      });
      return next;
    });
  };

  const handleConfirmPicker = () => {
    if (selectedPickerIds.length === 0) return;

    if (isSelectingComposition && selectedParentId && pickerType) {
      const items: ModuleContentItem[] = selectedPickerIds.map((compId, idx) => {
        const compName =
          selectedPickerNames[compId] || compositionItems.find((c) => c.id === compId)?.name || 'Composition';
        return {
          id: uid(),
          type: pickerType,
          contentId: compId,
          parentContentId: selectedParentId,
          contentName: selectedParentName ? `${selectedParentName} — ${compName}` : compName,
          order: contentItems.length + idx,
        };
      });
      addItemsToModule(items);
    } else if (pickerType) {
      const items: ModuleContentItem[] = selectedPickerIds.map((id, idx) => ({
        id: uid(),
        type: pickerType,
        contentId: id,
        contentName: selectedPickerNames[id] || pickerItems.find((p) => p.id === id)?.name || 'Item',
        description: pickerItems.find((p) => p.id === id)?.description,
        order: contentItems.length + idx,
      }));
      addItemsToModule(items);
    }

    resetPicker();
  };

  const removeContentItem = (idx: number) => {
    setContentItems((prev) => prev.filter((_, i) => i !== idx).map((item, i) => ({ ...item, order: i })));
  };

  const handleDragStart = (index: number) => setDraggedIndex(index);

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    const next = [...contentItems];
    const dragged = next[draggedIndex];
    next.splice(draggedIndex, 1);
    next.splice(index, 0, dragged);
    setContentItems(next.map((item, i) => ({ ...item, order: i })));
    setDraggedIndex(index);
  };

  const handleDragEnd = () => setDraggedIndex(null);

  const handleSave = () => {
    if (!moduleName.trim()) return;
    onSave(moduleName.trim(), moduleDescription.trim(), contentItems, moduleDifficultyLevel);
  };

  const getTypeIcon = (type: ModuleContentItemType) => {
    switch (type) {
      case 'raag': return <MdLibraryBooks />;
      case 'song': return <MdPlayArrow />;
      case 'exerciseCollection': return <MdMusicNote />;
      case 'laya': return <MdGraphicEq />;
      case 'tihai': return <MdTimer />;
      case 'taal': return <MdQueueMusic />;
      default: return <MdMusicNote />;
    }
  };

  const getTypeLabel = (type: ModuleContentItemType) => {
    switch (type) {
      case 'raag': return 'Raag';
      case 'song': return 'Song';
      case 'exerciseCollection': return 'Exercises';
      case 'laya': return 'Laya';
      case 'tihai': return 'Tihai';
      case 'taal': return 'Taal';
      default: return 'Content';
    }
  };

  if (!isOpen) return null;

  const displayItems = isSelectingComposition ? compositionItems : pickerItems;

  const typeOptions: { type: ModuleContentItemType; label: string }[] = [
    { type: 'raag', label: 'Raag' },
    { type: 'song', label: 'Song' },
    { type: 'exerciseCollection', label: 'Exercise Collection' },
    ...(hasLayaTihai ? [
      { type: 'laya' as ModuleContentItemType, label: 'Laya' },
      { type: 'tihai' as ModuleContentItemType, label: 'Tihai' },
    ] : []),
    ...(hasTaal ? [
      { type: 'taal' as ModuleContentItemType, label: 'Taal' },
    ] : []),
  ];

  return (
    <>
      <div className="amm-overlay" onClick={onClose}>
        <div className="amm-modal" onClick={(e) => e.stopPropagation()}>
          <div className="amm-header">
            <h2>{editModule ? 'Edit Module' : 'Create Module'}</h2>
            <button className="amm-close-btn" onClick={onClose} aria-label="Close">
              <MdClose />
            </button>
          </div>

          <div className="amm-body">
            <div className="amm-name-section">
              <label htmlFor="module-name">Module Name</label>
              <input
                id="module-name"
                className="amm-name-input"
                type="text"
                placeholder="e.g. Raag Yaman Fundamentals"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
              />
            </div>

            <div className="amm-name-section">
              <label htmlFor="module-description">Description (optional)</label>
              <input
                id="module-description"
                className="amm-name-input"
                type="text"
                placeholder="Brief description of this module..."
                value={moduleDescription}
                onChange={(e) => setModuleDescription(e.target.value)}
              />
            </div>

            <div className="amm-name-section" style={{ marginBottom: '24px' }}>
              <label htmlFor="module-difficulty">Difficulty Level</label>
              <select
                id="module-difficulty"
                className="amm-name-input"
                value={moduleDifficultyLevel}
                onChange={(e) => setModuleDifficultyLevel(e.target.value as ModuleDifficultyLevel)}
                style={{ backgroundColor: '#fff', cursor: 'pointer' }}
              >
                <option value="basic">Basic</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div className="amm-content-section">
              <div className="amm-content-label">
                <span>Content Items</span>
                <span className="amm-content-count">{contentItems.length} items</span>
              </div>

              {contentItems.length > 0 && (
                <div className="amm-items-list">
                  {contentItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className={`amm-item-row ${draggedIndex === idx ? 'amm-dragging' : ''}`}
                      draggable
                      onDragStart={() => handleDragStart(idx)}
                      onDragOver={(e) => handleDragOver(e, idx)}
                      onDragEnd={handleDragEnd}
                    >
                      <span className="amm-drag-handle">
                        <MdDragIndicator />
                      </span>
                      <span className={`amm-item-type-badge ${item.type}`}>
                        {getTypeLabel(item.type)}
                      </span>
                      <span className="amm-item-name">{item.contentName}</span>
                      <button
                        className="amm-item-remove"
                        onClick={() => removeContentItem(idx)}
                        aria-label="Remove item"
                      >
                        <MdDelete />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button className="amm-add-content-btn" onClick={openPicker} type="button">
                <MdAdd /> Add Content
              </button>
            </div>
          </div>

          <div className="amm-footer">
            <button className="amm-cancel-btn" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
            <button
              className="amm-save-btn"
              onClick={handleSave}
              disabled={!moduleName.trim() || isSaving}
            >
              {isSaving ? 'Saving...' : editModule ? 'Update Module' : 'Create Module'}
            </button>
          </div>
        </div>
      </div>

      {showPicker && (
        <div className="amm-picker-overlay" onClick={resetPicker}>
          <div className="amm-picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="amm-picker-header">
              <div className="amm-picker-header-left">
                {pickerStep !== 'type' && (
                  <button
                    className="amm-picker-back-btn"
                    onClick={() => {
                      if (isSelectingComposition) {
                        setIsSelectingComposition(false);
                        setSelectedPickerIds([]);
                        setSelectedPickerNames({});
                        setCompositionItems([]);
                      } else {
                        setPickerStep('type');
                        setPickerType(null);
                      }
                    }}
                  >
                    <MdChevronLeft />
                  </button>
                )}
                <h3 className="amm-picker-title">
                  {pickerStep === 'type'
                    ? 'Choose content type'
                    : isSelectingComposition
                    ? 'Select Composition'
                    : pickerType === 'raag'
                    ? 'Select Raag'
                    : pickerType === 'song'
                    ? 'Select Song'
                    : pickerType === 'exerciseCollection'
                    ? 'Select Exercise Collection'
                    : pickerType === 'laya'
                    ? 'Select Laya'
                    : pickerType === 'tihai'
                    ? 'Select Tihai'
                    : pickerType === 'taal'
                    ? 'Select Taal'
                    : 'Select'}
                </h3>
              </div>
            </div>

            <div className="amm-picker-body">
              {pickerStep === 'type' && (
                <div className="amm-type-options">
                  {typeOptions.map((opt) => (
                    <button
                      key={opt.type}
                      className="amm-type-option"
                      onClick={() => handleTypeSelect(opt.type)}
                    >
                      <span className={`amm-type-option-icon ${opt.type}`}>
                        {getTypeIcon(opt.type)}
                      </span>
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {pickerStep === 'list' && (
                <div className="amm-picker-list">
                  {loadingPicker ? (
                    <div className="amm-picker-loading">Loading…</div>
                  ) : displayItems.length === 0 ? (
                    <div className="amm-picker-empty">No items available</div>
                  ) : (
                    displayItems.map((item) => {
                      const isSelected = selectedPickerIds.includes(item.id);
                      const showCheckbox =
                        isSelectingComposition || pickerType === 'exerciseCollection' || pickerType === 'laya' || pickerType === 'tihai' || pickerType === 'taal';
                      return (
                        <button
                          key={item.id}
                          className={`amm-picker-list-item ${isSelected ? 'selected' : ''}`}
                          onClick={() => handlePickerItemClick(item)}
                        >
                          {showCheckbox && (
                            <span className={`amm-picker-checkbox ${isSelected ? 'checked' : ''}`}>
                              {isSelected ? '✓' : ''}
                            </span>
                          )}
                          <div className="amm-picker-item-info">
                            <span className="amm-picker-item-name">{item.name}</span>
                            {item.description && (
                              <span className="amm-picker-item-desc">{item.description}</span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {pickerStep === 'list' && (isSelectingComposition || pickerType === 'exerciseCollection' || pickerType === 'laya' || pickerType === 'tihai' || pickerType === 'taal') && (
              <div className="amm-picker-footer">
                <button className="amm-picker-cancel-btn" onClick={resetPicker}>
                  Cancel
                </button>
                <button
                  className="amm-picker-confirm-btn"
                  disabled={selectedPickerIds.length === 0}
                  onClick={handleConfirmPicker}
                >
                  Add ({selectedPickerIds.length})
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default AddModuleModal;
