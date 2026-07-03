import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MdClose, MdAdd, MdDeleteOutline, MdArrowDropDown, MdEdit, MdMoreVert, MdFiberManualRecord, MdChevronRight } from 'react-icons/md';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import type { BolInstrument } from '../utils/bolVisibilityPrefs';
import { getBolVisibility, setBolVisibility } from '../utils/bolVisibilityPrefs';
import type { CustomBolButton, BolEntry } from '../services/bolCustomButtonsService';
import './BolManageModal.css';

const capitalizeFirstLetter = (s: string) => {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const renderBolText = (raw: string): React.ReactNode => {
  if (!raw) return raw;
  const text = capitalizeFirstLetter(raw);
  const dottedMap: { [key: string]: string } = {
    'ṭ': 't', 'Ṭ': 'T', 'ḍ': 'd', 'Ḍ': 'D', 'ṇ': 'n', 'Ṇ': 'N', 'ṣ': 's', 'Ṣ': 'S', 'ḷ': 'l', 'Ḷ': 'L', 'ṛ': 'r', 'Ṛ': 'R'
  };
  
  const hasDotted = Object.keys(dottedMap).some(d => text.includes(d));
  if (!hasDotted) return text;

  const result: React.ReactNode[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (dottedMap[char]) {
      result.push(
        <span key={i} className="phonetic-dot-char">{dottedMap[char]}</span>
      );
    } else {
      result.push(char);
    }
  }
  return result;
};



export interface BolGroupForManage {
  id: string;
  section: 'left' | 'right' | 'both' | 'phrases';
  mainBol: BolEntry;
  additionalBols: BolEntry[];
  description: string;
  isDefaultHidden?: boolean;
}

export interface BolManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  instrument: BolInstrument;
  groups: BolGroupForManage[];
  customButtons?: CustomBolButton[];
  onSave?: (prefs: Record<string, boolean>) => void;
  onSaveCustom?: (custom: CustomBolButton[]) => void;
  language?: 'en' | 'hi';
}

const SECTION_OPTIONS: { value: 'left' | 'right' | 'both' | 'phrases'; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'both', label: 'Both' },
  { value: 'phrases', label: 'Phrases' },
];

const BolManageModal: React.FC<BolManageModalProps> = ({
  isOpen,
  onClose,
  instrument,
  groups,
  customButtons = [],
  onSave,
  onSaveCustom,
  language = 'en',
}) => {
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [localCustom, setLocalCustom] = useState<CustomBolButton[]>([]);
  
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [addMode, setAddMode] = useState<'none' | 'new' | 'additional' | 'phrase' | 'edit'>('none');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [additionalBolToDeleteIdx, setAdditionalBolToDeleteIdx] = useState<number | null>(null);
  const [itemToEditId, setItemToEditId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<{ id: string; x: number; y: number } | null>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const itemMenuRef = useRef<HTMLDivElement>(null);

  const [formSection, setFormSection] = useState<'left' | 'right' | 'both' | 'phrases'>('right');
  const [formEnName, setFormEnName] = useState('');
  const [formHiName, setFormHiName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [selectedParentId, setSelectedParentId] = useState('');
  const [formMainVisible, setFormMainVisible] = useState(true);
  const [formAddVisibilities, setFormAddVisibilities] = useState<boolean[]>([]);
  const [formAdditionalBols, setFormAdditionalBols] = useState<BolEntry[]>([]);

  const allItems = useMemo(() => {
    const combined = [...groups];
    localCustom.forEach(c => {
      const existing = combined.find(g => g.id === c.id);
      if (existing) {
        Object.assign(existing, c);
      } else {
        combined.push(c as BolGroupForManage);
      }
    });
    return combined;
  }, [groups, localCustom]);


  const [activeTab, setActiveTab] = useState<'left' | 'right' | 'both' | 'phrases'>('left');
  const [showRightArrow, setShowRightArrow] = useState(false);
  const tabsNavRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      if (tabsNavRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = tabsNavRef.current;
        setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 5);
      }
    };

    const currentNav = tabsNavRef.current;
    if (currentNav) {
      currentNav.addEventListener('scroll', handleScroll);
      setTimeout(handleScroll, 100); 
      window.addEventListener('resize', handleScroll);
    }

    return () => {
      if (currentNav) {
        currentNav.removeEventListener('scroll', handleScroll);
      }
      window.removeEventListener('resize', handleScroll);
    };
  }, [isOpen, allItems, activeTab]);

  useEffect(() => {
    if (isOpen) {
      setPrefs(getBolVisibility(instrument));
      setLocalCustom(customButtons);
      setAddMode('none');
      setShowAddMenu(false);
      resetForm();
      
      const combined = [...groups, ...customButtons];
      const sections: ('left' | 'right' | 'both' | 'phrases')[] = ['left', 'right', 'both', 'phrases'];
      const firstNonEmpty = sections.find(s => combined.some(i => i.section === s)) || 'left';
      setActiveTab(firstNonEmpty);

      document.body.style.overflow = 'hidden';
      document.body.style.height = '100vh';
    } else {
      document.body.style.overflow = '';
      document.body.style.height = '';
    }

    return () => {
      document.body.style.overflow = '';
      document.body.style.height = '';
    };
  }, [isOpen, instrument, customButtons]);

  const resetForm = () => {
    setFormEnName('');
    setFormHiName('');
    setFormDescription('');
    setSelectedParentId('');
    setFormMainVisible(true);
    setFormAddVisibilities([]);
    setFormAdditionalBols([]);
  };

  const toggle = (id: string) => {
    setPrefs((prev) => ({ ...prev, [id]: prev[id] === false ? true : false }));
  };

  const handleOpenMenu = (e: React.MouseEvent, itemId: string) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setOpenMenuId({ 
      id: itemId, 
      x: rect.right, 
      y: rect.bottom 
    });
  };


  const saveBol = () => {
    if (!formEnName.trim()) return;

    if (addMode === 'new' || addMode === 'phrase') {
      const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const newBol: CustomBolButton = {
        id,
        section: addMode === 'phrase' ? 'phrases' : formSection,
        mainBol: { en: formEnName.trim(), hi: formHiName.trim() },
        additionalBols: [],
        description: formDescription.trim(),
        label: formEnName.trim(), 
        hand: addMode === 'phrase' ? 'phrases' : formSection, 
        options: [formEnName.trim()] 
      };
      setLocalCustom(prev => [...prev, newBol]);
    } else if (addMode === 'additional' && selectedParentId) {
      const isParentCustom = localCustom.some(c => c.id === selectedParentId);
      
      if (isParentCustom) {
        setLocalCustom(prev => prev.map(c => {
          if (c.id === selectedParentId) {
            return {
              ...c,
              additionalBols: [...(c.additionalBols || []), { en: formEnName.trim(), hi: formHiName.trim() }]
            };
          }
          return c;
        }));
      } else {
        const parent = groups.find(g => g.id === selectedParentId);
        if (parent) {
          const override: CustomBolButton = {
            ...parent,
            additionalBols: [...(parent.additionalBols || []), { en: formEnName.trim(), hi: formHiName.trim() }]
          } as CustomBolButton;
          setLocalCustom(prev => [...prev.filter(c => c.id !== selectedParentId), override]);
        }
      }
    } else if (addMode === 'edit' && itemToEditId) {
      const isItemCustom = localCustom.some(c => c.id === itemToEditId);
      
      if (isItemCustom) {
        setLocalCustom(prev => prev.map(c => {
          if (c.id === itemToEditId) {
            return {
              ...c,
              mainBol: { en: formEnName.trim(), hi: formHiName.trim() },
              description: formDescription.trim(),
              label: formEnName.trim(),
              additionalBols: formAdditionalBols
            };
          }
          return c;
        }));
      } else {
        const original = groups.find(g => g.id === itemToEditId);
        if (original) {
          const override: CustomBolButton = {
            ...original,
            mainBol: { en: formEnName.trim(), hi: formHiName.trim() },
            description: formDescription.trim(),
            label: formEnName.trim(),
            additionalBols: formAdditionalBols
          } as CustomBolButton;
          setLocalCustom(prev => [...prev.filter(c => c.id !== itemToEditId), override]);
        }
      }

      setPrefs(prev => {
        const next = { ...prev };
        next[itemToEditId] = formMainVisible;
        formAddVisibilities.forEach((vis, idx) => {
          next[`${itemToEditId}_add_${idx}`] = vis;
        });
        return next;
      });
    }

    setAddMode('none');
    setItemToEditId(null);
    resetForm();
  };

  const removeCustom = (id: string) => {
    setItemToDelete(id);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    if (additionalBolToDeleteIdx !== null) {
      const nextBols = [...formAdditionalBols];
      const nextVis = [...formAddVisibilities];
      nextBols.splice(additionalBolToDeleteIdx, 1);
      nextVis.splice(additionalBolToDeleteIdx, 1);
      setFormAdditionalBols(nextBols);
      setFormAddVisibilities(nextVis);
      setAdditionalBolToDeleteIdx(null);
    } else if (itemToDelete) {
      setLocalCustom((prev) => prev.filter((b) => b.id !== itemToDelete));
      setItemToDelete(null);
    }
    setShowDeleteConfirm(false);
  };

  const handleEdit = (item: BolGroupForManage) => {
    setItemToEditId(item.id);
    setFormSection(item.section);
    setFormEnName(item.mainBol.en);
    setFormHiName(item.mainBol.hi || '');
    setFormDescription(item.description);
    setFormMainVisible(prefs[item.id] !== false);
    const bols = item.additionalBols || [];
    setFormAdditionalBols(bols);
    setFormAddVisibilities(bols.map((_, idx) => prefs[`${item.id}_add_${idx}`] !== false));
    setAddMode('edit');
  };

  const handleSave = () => {
    setBolVisibility(instrument, prefs);
    onSave?.(prefs);
    onSaveCustom?.(localCustom);
    onClose();
  };

  const sections: ('left' | 'right' | 'both' | 'phrases')[] = ['left', 'right', 'both', 'phrases'];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setShowAddMenu(false);
      }
      if (openMenuId && itemMenuRef.current && !itemMenuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    if (showAddMenu || openMenuId) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', () => setOpenMenuId(null), true);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', () => setOpenMenuId(null), true);
    };
  }, [showAddMenu, openMenuId]);

  if (!isOpen) return null;

  return (
    <div className="bol-manage-modal-overlay" onClick={onClose}>
      <div className="bol-manage-modal-content bol-manage-modal-content--expanded" onClick={(e) => e.stopPropagation()}>
        <div className="bol-manage-modal-header">
          <h2 className="bol-manage-modal-title">Manage {instrument.charAt(0).toUpperCase() + instrument.slice(1)} bols</h2>
          <button type="button" className="bol-manage-modal-close" onClick={onClose} aria-label="Close">
            <MdClose />
          </button>
        </div>

        <div className="bol-manage-actions">
          <div className="bol-manage-tabs-row">
            <div className="nav-container-relative">
              <div className="pill-tabs-nav" ref={tabsNavRef}>
                {SECTION_OPTIONS.map((option) => {
                  const hasItems = allItems.some(i => i.section === option.value);
                  if (!hasItems && option.value === 'phrases') return null;
                  
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className={`category-tab ${activeTab === option.value ? 'active' : ''}`}
                      onClick={() => setActiveTab(option.value)}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {showRightArrow && (
                <button
                  type="button"
                  className="tab-scroll-arrow-right"
                  onClick={() => tabsNavRef.current?.scrollBy({ left: 100, behavior: 'smooth' })}
                  aria-label="Scroll tabs right"
                >
                  <MdChevronRight />
                </button>
              )}
            </div>
          </div>
          <div className="add-button-container" ref={addMenuRef}>
            <button 
              type="button" 
              className="bol-manage-btn-main-add"
              onClick={() => setShowAddMenu(!showAddMenu)}
            >
              <MdAdd /> Add Bol <MdArrowDropDown />
            </button>
            {showAddMenu && (
              <div className="add-options-menu">
                <button type="button" onClick={() => { setAddMode('new'); setShowAddMenu(false); setFormSection(activeTab); }}>New Bol</button>
                <button type="button" onClick={() => { setAddMode('additional'); setShowAddMenu(false); setSelectedParentId(''); }}>Additional Bol</button>
                <button type="button" onClick={() => { setAddMode('phrase'); setShowAddMenu(false); setFormSection('phrases'); }}>Phrase</button>
              </div>
            )}
          </div>
        </div>

        {addMode !== 'none' && (
          <div className="bol-add-form-overlay">
            <div className="bol-add-form">
              <h3>
                {addMode === 'new' ? 'Add New Bol' : 
                 addMode === 'additional' ? 'Add Additional Bol' : 
                 addMode === 'phrase' ? 'Add Phrase' : 'Edit Bol'}
              </h3>
              
              <div className="form-fields">
                {(addMode === 'new' || addMode === 'additional') && (
                  <div className="form-row">
                    <label>Section</label>
                    <select value={formSection} onChange={(e) => setFormSection(e.target.value as any)}>
                      {SECTION_OPTIONS.filter(o => o.value !== 'phrases').map(o => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {addMode === 'additional' && (
                  <div className="form-row">
                    <label>Existing Bol</label>
                    <select value={selectedParentId} onChange={(e) => setSelectedParentId(e.target.value)}>
                      <option value="">Select a bol...</option>
                      {allItems.filter(g => g.section === formSection).map(g => (
                        <option key={g.id} value={g.id}>{g.mainBol.en} ({g.mainBol.hi})</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-row">
                  <label>Name (English)</label>
                  <input type="text" value={formEnName} onChange={(e) => setFormEnName(e.target.value)} placeholder="e.g. Dha" />
                </div>
                <div className="form-row">
                  <label>Name (Hindi)</label>
                  <input type="text" value={formHiName} onChange={(e) => setFormHiName(e.target.value)} placeholder="e.g. धा" />
                </div>

                {(addMode === 'new' || addMode === 'edit' || addMode === 'phrase') && (
                  <div className="form-row">
                    <label>Description</label>
                    <input type="text" value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="e.g. Open sound" />
                  </div>
                )}

                {addMode === 'edit' && itemToEditId && (
                  <div className="form-row visibility-settings">
                    <label style={{ marginBottom: '8px' }}>Visibility Settings</label>
                    <div className="visibility-option main-toggle">
                      <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: '8px' }}>
                        <input 
                          type="checkbox" 
                          checked={formMainVisible} 
                          onChange={(e) => setFormMainVisible(e.target.checked)} 
                        />
                        <span>Show Primary Bol ({formEnName})</span>
                      </label>
                    </div>
                    
                    {formAddVisibilities.length > 0 && (
                      <div className="additional-vis-list" style={{ marginTop: '12px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#6b7280', display: 'block', marginBottom: '6px' }}>Additional Bols Visibility:</label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '8px' }}>
                          {formAdditionalBols.map((addBol, idx) => {
                            const vis = formAddVisibilities[idx] !== false;
                            return (
                              <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: '8px', fontSize: '13px', flex: 1, minWidth: 0 }}>
                                  <input 
                                    type="checkbox" 
                                    checked={vis} 
                                    onChange={(e) => {
                                      const next = [...formAddVisibilities];
                                      next[idx] = e.target.checked;
                                      setFormAddVisibilities(next);
                                    }} 
                                  />
                                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    Show {addBol.en} ({addBol.hi})
                                  </span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdditionalBolToDeleteIdx(idx);
                                    setShowDeleteConfirm(true);
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    padding: '4px',
                                    color: '#ef4444',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    borderRadius: '4px',
                                    transition: 'background 0.2s'
                                  }}
                                  className="btn-delete-mini"
                                >
                                  <MdDeleteOutline size={18} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="form-actions">
                <button type="button" className="btn-cancel" onClick={() => { setAddMode('none'); setItemToEditId(null); }}>Cancel</button>
                <button type="button" className="btn-save" onClick={saveBol} disabled={!formEnName}>
                  {addMode === 'edit' ? 'Update' : 'Add'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bol-sections-list">
          {(() => {
            const section = activeTab;
            const sectionItems = allItems.filter(i => i.section === section);
            
            return (
              <div key={section} className="bol-manage-section">
                <div className="table-responsive">
                  <table className="bol-manage-table">
                    <thead>
                      <tr>
                        <th>Word/Bol</th>
                        <th>Additional Words/Bols</th>
                        <th>Description</th>
                        <th style={{ width: '40px' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sectionItems.length > 0 ? (
                        sectionItems.map(item => {
                          const isVisible = prefs[item.id] !== false;
                          const isCustom = item.id.startsWith('custom_');
                          
                          return (
                            <tr key={item.id} className={!isVisible ? 'row-hidden' : ''}>
                              <td>
                                <div className="bilingual-bol">
                                  {language === 'en' ? (
                                    <>
                                      <span className="en">{renderBolText(item.mainBol.en)}</span>
                                      {item.mainBol.hi && <span className="hi-small hi-visible">{renderBolText(item.mainBol.hi)}</span>}
                                    </>
                                  ) : (
                                    <>
                                      <span className="hi">{renderBolText(item.mainBol.hi || item.mainBol.en)}</span>
                                      {item.mainBol.hi && <span className="en-small">{renderBolText(item.mainBol.en)}</span>}
                                    </>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div className="additional-bols-list">
                                  {item.additionalBols.map((add, idx) => {
                                    const addIsVisible = prefs[`${item.id}_add_${idx}`] !== false;
                                    return (
                                      <div key={idx} className={`bilingual-bol mini ${!addIsVisible ? 'bol-mini-hidden' : ''}`}>
                                        <span className="en">{renderBolText(add.en)}</span>
                                        {add.hi && <span className="hi-small hi-visible">{renderBolText(add.hi)}</span>}
                                      </div>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="col-desc">{item.description}</td>
                              <td className="col-actions">
                                <div className="item-actions">
                                  <div className="item-menu-container">
                                    <button
                                      className="btn-more"
                                      onClick={(e) => handleOpenMenu(e, item.id)}
                                      title="Actions"
                                    >
                                      <MdMoreVert />
                                    </button>
                                    {openMenuId?.id === item.id && createPortal(
                                      <div 
                                        className="item-menu" 
                                        ref={itemMenuRef}
                                        style={{
                                          position: 'fixed',
                                          top: openMenuId.y + 4,
                                          left: openMenuId.x - 130,
                                          zIndex: 2147483647
                                        }}
                                      >
                                        <button
                                          onClick={() => {
                                            handleEdit(item);
                                            setOpenMenuId(null);
                                          }}
                                        >
                                          <MdEdit size={16} /> Edit
                                        </button>
                                        {isCustom && (
                                          <button
                                            className="delete"
                                            onClick={() => {
                                              removeCustom(item.id);
                                              setOpenMenuId(null);
                                            }}
                                          >
                                            <MdDeleteOutline size={16} /> Delete
                                          </button>
                                        )}
                                      </div>,
                                      document.body
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>
                            No bols in this section yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </div>

        <div className="bol-manage-modal-footer">
          <button type="button" className="bol-manage-modal-btn-cancel" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="bol-manage-modal-btn-save" onClick={handleSave}>
            Save
          </button>
        </div>

        <DeleteConfirmationModal 
          isOpen={showDeleteConfirm}
          onClose={() => {
            setShowDeleteConfirm(false);
            setAdditionalBolToDeleteIdx(null);
          }}
          onConfirm={handleConfirmDelete}
          itemName={
            additionalBolToDeleteIdx !== null 
              ? formAdditionalBols[additionalBolToDeleteIdx]?.en 
              : allItems.find(i => i.id === itemToDelete)?.mainBol.en
          }
          title={additionalBolToDeleteIdx !== null ? "Remove Additional Bol" : "Delete Bol"}
          message={
            additionalBolToDeleteIdx !== null 
              ? "Are you sure you want to remove this bol from the group?" 
              : "Are you sure you want to delete this custom bol? This action cannot be undone."
          }
        />
      </div>
    </div>
  );
};

export default BolManageModal;
