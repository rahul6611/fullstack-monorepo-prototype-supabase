import { useState, useEffect, useRef, useMemo } from 'react';
import { MdChevronRight, MdChevronLeft, MdAdd, MdDragIndicator, MdEdit, MdDelete, MdMoreVert } from 'react-icons/md';
import { useNavigate, useLocation } from 'react-router-dom';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData } from '../services/userService';
import { getAllModules, getModulesForUser } from '../utils/modulesData';
import {
  assignModuleToStudent,
  getInstructorStudents,
  createModule,
  updateModule,
  deleteModule,
  getModulesForInstructor,
  reorderModules,
  getStudentAssignedModules,
  getModulesByIds,
} from '../services/moduleService';
import type { User, StudentUser } from '../types/user';
import type { Module, ModuleDifficultyLevel, ModuleContentItem } from '../types/module';
import SkeletonLoader from './SkeletonLoader';
import AddModuleModal from './AddModuleModal';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import AssignModuleModal from './AssignModuleModal';
import './Learning.css';
import './Library.css';

const Learning = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const navigationConfig = useNavigationConfig();
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('learning');
  const [selectedDifficulty, setSelectedDifficulty] = useState<ModuleDifficultyLevel | 'all'>('all');
  const [students, setStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [assigningModule, setAssigningModule] = useState<string | null>(null);
  const [selectedModuleForAssign, setSelectedModuleForAssign] = useState<Module | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const [showRightArrow, setShowRightArrow] = useState(false);
  const [showLeftArrow, setShowLeftArrow] = useState(false);

  /* ── Firebase modules ── */
  const [firebaseModules, setFirebaseModules] = useState<Module[]>([]);
  const [loadingFirebaseModules, setLoadingFirebaseModules] = useState(false);

  /* ── Add/Edit Module Modal ── */
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [savingModule, setSavingModule] = useState(false);

  /* ── Delete confirmation ── */
  const [deleteModuleTarget, setDeleteModuleTarget] = useState<{ id: string; name: string } | null>(null);

  /* ── Drag-and-drop ── */
  const [draggedModuleIndex, setDraggedModuleIndex] = useState<number | null>(null);

  /* ── Options menu ── */
  const [openMenuModuleId, setOpenMenuModuleId] = useState<string | null>(null);

  /* ── Laya/Tihai/Taal access ── */
  const isAuthorizedForLayaTihai = useMemo(() => {
    const allowedEmailsString = import.meta.env.VITE_LAYA_TIHAI_INSTRUCTOR_EMAILS || '';
    const allowedEmails = allowedEmailsString.split(',').map((e: string) => e.trim().toLowerCase()).filter((e: string) => e !== '');
    const allowedUIDsString = import.meta.env.VITE_LAYA_TIHAI_INSTRUCTOR_UIDS || '';
    const allowedUIDs = allowedUIDsString.split(',').map((id: string) => id.trim()).filter((id: string) => id !== '');
    if (!userData) return false;
    const currentUserEmail = userData.emailAddress?.toLowerCase();
    return (currentUserEmail && allowedEmails.includes(currentUserEmail)) ||
      (currentUser?.uid && allowedUIDs.includes(currentUser.uid)) ||
      userData.accountType === 'SuperAdmin';
  }, [userData, currentUser?.uid]);

  const hasTaalAccess = useMemo(() => {
    if (!userData) return false;
    if (userData.accountType === 'SuperAdmin') return true;
    if (userData.accountType === 'Instructor') {
      const styles = (userData?.musicSubStyleTypes || []).map((s: string) => s.toLowerCase());
      return styles.some((s: string) => ['tabla', 'pakhavaj', 'pakhawaj', 'mridangam'].includes(s));
    }
    return false;
  }, [userData]);

  useEffect(() => {
    const handleScroll = () => {
      if (navRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = navRef.current;
        const isScrollable = scrollWidth > clientWidth + 1;
        setShowRightArrow(isScrollable && scrollLeft + clientWidth < scrollWidth - 5);
        setShowLeftArrow(isScrollable && scrollLeft > 5);
      }
    };

    const currentNav = navRef.current;
    if (currentNav) {
      currentNav.addEventListener('scroll', handleScroll);
      const resizeObserver = new ResizeObserver(() => {
        handleScroll();
      });
      resizeObserver.observe(currentNav);
      handleScroll();
      const interval = setInterval(handleScroll, 500);
      const timeout = setTimeout(() => clearInterval(interval), 3000);

      window.addEventListener('resize', handleScroll);

      return () => {
        currentNav.removeEventListener('scroll', handleScroll);
        resizeObserver.disconnect();
        window.removeEventListener('resize', handleScroll);
        clearInterval(interval);
        clearTimeout(timeout);
      };
    }
  }, []);

  useEffect(() => {
    const currentTab = navigationConfig.find(tab => tab.route === location.pathname);
    if (currentTab) {
      setActiveTab(currentTab.id);
    }
  }, [location.pathname, navigationConfig]);

  useEffect(() => {
    const loadUserData = async () => {
      if (!currentUser) {
        setLoading(false);
        return;
      }

      try {
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);

        if (data && data.accountType === 'Instructor') {
          setLoadingStudents(true);
          try {
            const instructorStudents = await getInstructorStudents(currentUser.uid);
            setStudents(instructorStudents);
            if (instructorStudents.length > 0) {
              setSelectedStudentId(instructorStudents[0].firebaseUid);
            }
          } catch (error) {
            console.error('Error loading students:', error);
          } finally {
            setLoadingStudents(false);
          }
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadUserData();
  }, [currentUser]);

  /* ── Load Firebase modules ── */
  useEffect(() => {
    if (!currentUser || !userData) return;

    const loadFirebaseModules = async () => {
      setLoadingFirebaseModules(true);
      try {
        let modules: Module[] = [];
        if (userData.accountType === 'Instructor' || userData.accountType === 'SuperAdmin') {
          modules = await getModulesForInstructor(currentUser.uid);
        } else if (userData.accountType === 'Student') {
          const assignedIds = await getStudentAssignedModules(currentUser.uid);
          modules = await getModulesByIds(assignedIds);
        }
        setFirebaseModules(modules.sort((a, b) => (a.order ?? 999) - (b.order ?? 999)));
      } catch (error) {
        console.error('Error loading Firebase modules:', error);
      } finally {
        setLoadingFirebaseModules(false);
      }
    };

    loadFirebaseModules();
  }, [currentUser, userData]);

  /* ── Close menu on outside click ── */
  useEffect(() => {
    if (!openMenuModuleId) return;
    const handler = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.module-options-container')) {
        setOpenMenuModuleId(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [openMenuModuleId]);

  const handleAssignModule = (module: Module) => {
    setSelectedModuleForAssign(module);
    setShowAssignModal(true);
  };

  /* ── Module CRUD ── */
  const handleSaveModule = async (name: string, description: string, items: ModuleContentItem[], difficulty: ModuleDifficultyLevel) => {
    if (!currentUser) return;
    setSavingModule(true);
    try {
      if (editingModule) {
        await updateModule(editingModule.moduleId, {
          moduleLabel: name,
          moduleDescription: description,
          moduleContentItems: items,
          moduleDifficultyLevel: difficulty,
        });
      } else {
        await createModule(name, description, items, currentUser.uid, difficulty);
      }
      // Reload modules
      const modules = await getModulesForInstructor(currentUser.uid);
      setFirebaseModules(modules.sort((a, b) => (a.order ?? 999) - (b.order ?? 999)));
      setShowModuleModal(false);
      setEditingModule(null);
    } catch (error) {
      console.error('Error saving module:', error);
      alert('Failed to save module. Please try again.');
    } finally {
      setSavingModule(false);
    }
  };

  const handleDeleteModule = async () => {
    if (!deleteModuleTarget || !currentUser) return;
    try {
      await deleteModule(deleteModuleTarget.id);
      const modules = await getModulesForInstructor(currentUser.uid);
      setFirebaseModules(modules.sort((a, b) => (a.order ?? 999) - (b.order ?? 999)));
      setDeleteModuleTarget(null);
    } catch (error) {
      console.error('Error deleting module:', error);
      alert('Failed to delete module.');
    }
  };

  /* ── Drag & drop for modules ── */
  const handleModuleDragStart = (index: number) => setDraggedModuleIndex(index);

  const handleModuleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedModuleIndex === null || draggedModuleIndex === index) return;
    const next = [...firebaseModules];
    const dragged = next[draggedModuleIndex];
    next.splice(draggedModuleIndex, 1);
    next.splice(index, 0, dragged);
    setFirebaseModules(next);
    setDraggedModuleIndex(index);
  };

  const handleModuleDragEnd = async () => {
    setDraggedModuleIndex(null);
    // Persist new order
    try {
      await reorderModules(firebaseModules.map((m) => m.moduleId));
    } catch (error) {
      console.error('Error reordering modules:', error);
    }
  };

  /* ── Display ── */
  const getDisplayModules = (): Module[] => {
    return firebaseModules;
  };

  const filteredModules = getDisplayModules().filter(module => {
    if (selectedDifficulty === 'all') return true;
    return module.moduleDifficultyLevel === selectedDifficulty;
  });

  const getModuleCounts = (module: Module) => {
    if (module.moduleContentItems && module.moduleContentItems.length > 0) {
      const items = module.moduleContentItems;
      return {
        exercisesCount: items.filter(i => i.type === 'exerciseCollection').length,
        raagsCount: items.filter(i => i.type === 'raag').length,
        songsCount: items.filter(i => i.type === 'song').length,
        taalsCount: items.filter(i => i.type === 'taal').length,
        layaCount: items.filter(i => i.type === 'laya').length,
        tihaiCount: items.filter(i => i.type === 'tihai').length,
        totalCount: items.length,
      };
    }
    const exercisesCount = (module.moduleContent.individualExerciseIds || []).length;
    const raagsCount = (module.moduleContent.raagIds || []).length;
    const songsCount = (module.moduleContent.songIds || []).length;
    const taalsCount = (module.moduleContent.taalIds || []).length;
    const knowledgeBaseCount = (module.moduleContent.knowledgeBaseIds || []).length;

    return { exercisesCount, raagsCount, songsCount, taalsCount, knowledgeBaseCount, totalCount: 0, layaCount: 0, tihaiCount: 0 };
  };

  const getDifficultyColor = (level: ModuleDifficultyLevel): string => {
    switch (level) {
      case 'basic':
        return '#4caf50';
      case 'intermediate':
        return '#ff9800';
      case 'advanced':
        return '#f44336';
      default:
        return '#666';
    }
  };

  const isInstructor = userData?.accountType === 'Instructor' || userData?.accountType === 'SuperAdmin';

  if (loading) {
    return (
      <>
        <div className="category-nav">
          <SkeletonLoader count={4} type="button" style={{ height: '36px', width: '100px' }} />
        </div>
        <div className="modules-grid">
          <SkeletonLoader count={6} type="module-card" />
        </div>
      </>
    );
  }

  return (
    <>
      {/* Difficulty Filter */}
      <div className="category-nav-wrapper">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: 1, minWidth: 0 }}>
          {showLeftArrow && (
            <button
              className="nav-scroll-arrow-left"
              onClick={() => navRef.current?.scrollBy({ left: -150, behavior: 'smooth' })}
              aria-label="Scroll left"
            >
              <MdChevronLeft />
            </button>
          )}
          <div className="category-nav pill-tabs-nav" ref={navRef}>
            <button
              className={`category-tab ${selectedDifficulty === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedDifficulty('all')}
            >
              All
            </button>
            <button
              className={`category-tab ${selectedDifficulty === 'basic' ? 'active' : ''}`}
              onClick={() => setSelectedDifficulty('basic')}
            >
              Basic
            </button>
            <button
              className={`category-tab ${selectedDifficulty === 'intermediate' ? 'active' : ''}`}
              onClick={() => setSelectedDifficulty('intermediate')}
            >
              Intermediate
            </button>
            <button
              className={`category-tab ${selectedDifficulty === 'advanced' ? 'active' : ''}`}
              onClick={() => setSelectedDifficulty('advanced')}
            >
              Advanced
            </button>
          </div>
          {showRightArrow && (
            <button
              className="nav-scroll-arrow"
              onClick={() => navRef.current?.scrollBy({ left: 150, behavior: 'smooth' })}
              aria-label="Scroll right"
            >
              <MdChevronRight />
            </button>
          )}
        </div>

        {/* Add Module Button */}
        {isInstructor && (
          <button
            className="add-button"
            onClick={() => {
              setEditingModule(null);
              setShowModuleModal(true);
            }}
            title="Create new module"
          >
            <MdAdd className="add-icon" />
          </button>
        )}
      </div>

      <div className="modules-grid">
        {loadingFirebaseModules ? (
          <SkeletonLoader count={4} type="module-card" />
        ) : filteredModules.length === 0 ? (
          <div className="no-modules">
            <p>
              {isInstructor
                ? 'No modules yet. Click the + button to create your first module.'
                : 'No modules available.'}
            </p>
          </div>
        ) : (
          filteredModules.map((module, idx) => (
            <div
              key={module.moduleId}
              className={`module-card ${isInstructor ? 'module-card-draggable' : ''} ${draggedModuleIndex === idx ? 'module-card-dragging' : ''}`}
              draggable={isInstructor}
              onDragStart={() => handleModuleDragStart(idx)}
              onDragOver={(e) => handleModuleDragOver(e, idx)}
              onDragEnd={handleModuleDragEnd}
              onClick={() => navigate(`/module/${module.moduleId}`)}
              style={{ cursor: 'pointer', position: 'relative' }}
            >
              {/* Drag handle for instructor */}
              {isInstructor && (
                <div
                  className="module-drag-handle"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MdDragIndicator />
                </div>
              )}

              {/* Options menu for instructor */}
              {isInstructor && (
                <div className="module-options-container" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="module-options-button"
                    onClick={() => setOpenMenuModuleId(openMenuModuleId === module.moduleId ? null : module.moduleId)}
                  >
                    <MdMoreVert />
                  </button>
                  {openMenuModuleId === module.moduleId && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        right: 0,
                        background: '#fff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        minWidth: '140px',
                        overflow: 'hidden',
                        zIndex: 10,
                      }}
                    >
                      <button
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '10px 14px',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '13px',
                          color: '#334155',
                          textAlign: 'left',
                        }}
                        onClick={() => {
                          setEditingModule(module);
                          setShowModuleModal(true);
                          setOpenMenuModuleId(null);
                        }}
                      >
                        <MdEdit /> Edit
                      </button>
                      <button
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          width: '100%',
                          padding: '10px 14px',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '13px',
                          color: '#e11d48',
                          textAlign: 'left',
                        }}
                        onClick={() => {
                          setDeleteModuleTarget({ id: module.moduleId, name: module.moduleLabel });
                          setOpenMenuModuleId(null);
                        }}
                      >
                        <MdDelete /> Delete
                      </button>
                    </div>
                  )}
                </div>
              )}

              {module.moduleImage ? (
                <div className="module-image-container">
                  <img
                    src={module.moduleImage}
                    alt={module.moduleLabel}
                    className="module-image"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  {module.moduleDifficultyLevel && (
                    <div
                      className="module-difficulty-badge"
                      style={{ backgroundColor: getDifficultyColor(module.moduleDifficultyLevel) }}
                    >
                      {module.moduleDifficultyLevel.toUpperCase()}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="module-image-container"
                  style={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: '32px',
                    fontWeight: 700,
                  }}
                >
                  {module.moduleLabel?.charAt(0)?.toUpperCase() || 'M'}
                  {module.moduleDifficultyLevel && (
                    <div
                      className="module-difficulty-badge"
                      style={{ backgroundColor: getDifficultyColor(module.moduleDifficultyLevel) }}
                    >
                      {module.moduleDifficultyLevel.toUpperCase()}
                    </div>
                  )}
                </div>
              )}
              <div className="module-content">
                <h3 className="module-title">{module.moduleLabel}</h3>
                <p className="module-description">{module.moduleDescription}</p>
                <div className="module-stats">
                  {(() => {
                    const counts = getModuleCounts(module);
                    if (counts.totalCount > 0) {
                      return <span className="module-stat">{counts.totalCount} items</span>;
                    }
                    return (
                      <>
                        {counts.exercisesCount > 0 && <span className="module-stat">{counts.exercisesCount} Exercises</span>}
                        {counts.raagsCount > 0 && <span className="module-stat">{counts.raagsCount} Raag</span>}
                        {counts.songsCount > 0 && <span className="module-stat">{counts.songsCount} Songs</span>}
                        {counts.taalsCount > 0 && <span className="module-stat">{counts.taalsCount} Taal</span>}
                      </>
                    );
                  })()}
                </div>
                {/* Assign to Student button */}
                {userData?.accountType === 'Instructor' && (
                  <button
                    className="assign-module-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAssignModule(module);
                    }}
                    disabled={assigningModule === module.moduleId}
                  >
                    {assigningModule === module.moduleId
                      ? 'Assigning...'
                      : 'Assign to Student'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
      {/* Module Modal */}
      <AddModuleModal
        isOpen={showModuleModal}
        onClose={() => {
          setShowModuleModal(false);
          setEditingModule(null);
        }}
        onSave={handleSaveModule}
        editModule={editingModule}
        isSaving={savingModule}
        hasLayaTihai={isAuthorizedForLayaTihai}
        hasTaal={hasTaalAccess}
      />

      {/* Delete Confirmation */}
      <DeleteConfirmationModal
        isOpen={!!deleteModuleTarget}
        onClose={() => setDeleteModuleTarget(null)}
        onConfirm={handleDeleteModule}
        title="Delete Module"
        message="Are you sure you want to delete this module? This action cannot be undone."
        itemName={deleteModuleTarget?.name}
      />

      {/* Assign Module Modal */}
      {selectedModuleForAssign && currentUser && (
        <AssignModuleModal
          isOpen={showAssignModal}
          onClose={() => {
            setShowAssignModal(false);
            setSelectedModuleForAssign(null);
            // Refresh students to reflect assignment changes if needed
            if (currentUser) {
              getInstructorStudents(currentUser.uid).then(setStudents);
            }
          }}
          instructorId={currentUser.uid}
          moduleId={selectedModuleForAssign.moduleId}
          moduleTitle={selectedModuleForAssign.moduleLabel}
        />
      )}
    </>
  );
};

export default Learning;
