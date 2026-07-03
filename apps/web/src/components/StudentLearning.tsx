import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { MdKeyboardArrowDown } from 'react-icons/md';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserData } from '../services/userService';
import { getStudentAssignedModules } from '../services/moduleService';
import { getAllModules, modulesData } from '../utils/modulesData';
import type { User, StudentUser, InstructorUser } from '../types/user';
import type { Module, ModuleDifficultyLevel } from '../types/module';
import { ROUTES } from '../utils/routes';
import { Sidebar, BottomNav } from './Navigation';
import SkeletonLoader from './SkeletonLoader';

interface InstructorInfo {
  firebaseUid: string;
  firstName: string;
  lastName: string;
  emailAddress: string;
}

const StudentLearning = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationConfig = useNavigationConfig();
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'Classes' | 'Progress'>('Progress');
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [assignedModules, setAssignedModules] = useState<Module[]>([]);
  const [instructors, setInstructors] = useState<InstructorInfo[]>([]);
  const [selectedInstructorId, setSelectedInstructorId] = useState<string | 'all'>('all');
  const [showInstructorDropdown, setShowInstructorDropdown] = useState(false);
  const [filteredModules, setFilteredModules] = useState<Module[]>([]);

  useEffect(() => {
    const loadUserData = async () => {
      if (!currentUser) {
        setLoading(false);
        return;
      }

      try {
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);

        if (data && data.accountType === 'Student') {
          const studentData = data as StudentUser;
          const instructorIds = studentData.instructorIds || [];

          if (instructorIds.length > 0) {
            const instructorPromises = instructorIds.map(async (instructorId) => {
              try {
                const instructorData = await fetchUserData(instructorId);
                if (instructorData && instructorData.accountType === 'Instructor') {
                  return {
                    firebaseUid: instructorId,
                    firstName: instructorData.firstName,
                    lastName: instructorData.lastName,
                    emailAddress: instructorData.emailAddress,
                  };
                }
                return null;
              } catch (error) {
                console.error(`Error fetching instructor ${instructorId}:`, error);
                return null;
              }
            });

            const instructorResults = await Promise.all(instructorPromises);
            const validInstructors = instructorResults.filter((inst): inst is InstructorInfo => inst !== null);
            setInstructors(validInstructors);

            if (validInstructors.length === 1) {
              setSelectedInstructorId(validInstructors[0].firebaseUid);
            }
          }
          const assignedModuleIds = await getStudentAssignedModules(currentUser.uid);

          const allModules = getAllModules();
          const filtered = allModules.filter(module =>
            assignedModuleIds.includes(module.moduleId)
          );
          setAssignedModules(filtered);
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadUserData();
  }, [currentUser]);


  useEffect(() => {
    if (selectedInstructorId === 'all') {
      setFilteredModules(assignedModules);
    } else {
      const instructorModules = modulesData[selectedInstructorId] || [];
      const filtered = assignedModules.filter(module =>
        instructorModules.some(instModule => instModule.moduleId === module.moduleId)
      );
      setFilteredModules(filtered);
    }
  }, [selectedInstructorId, assignedModules]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showInstructorDropdown && !target.closest('[data-instructor-selector]')) {
        setShowInstructorDropdown(false);
      }
    };

    if (showInstructorDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showInstructorDropdown]);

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

  const getModuleCounts = (module: Module) => {
    const exercisesCount = (module.moduleContent.individualExerciseIds || []).length;
    const raagsCount = (module.moduleContent.raagIds || []).length;
    const songsCount = (module.moduleContent.songIds || []).length;
    const taalsCount = (module.moduleContent.taalIds || []).length;
    const knowledgeBaseCount = (module.moduleContent.knowledgeBaseIds || []).length;

    return { exercisesCount, raagsCount, songsCount, taalsCount, knowledgeBaseCount };
  };

  if (loading) {
    return (
      <div className="app-container">
        <Sidebar />
        <main className="main-content">
          <div className="page-container">
            <SkeletonLoader count={3} type="module-card" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app-container">
      <Sidebar />

      <main className="main-content">
        <div className="page-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h1 className="page-title" style={{ marginBottom: 0 }}>Learning</h1>
            {instructors.length > 1 && (
              <div style={{ position: 'relative' }} data-instructor-selector>
                <button
                  onClick={() => setShowInstructorDropdown(!showInstructorDropdown)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 20px',
                    backgroundColor: '#fff',
                    border: '1px solid #e0e0e0',
                    borderRadius: '24px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: 500,
                    color: '#333',
                    minWidth: '200px',
                    justifyContent: 'space-between',
                    boxShadow: showInstructorDropdown ? '0 2px 8px rgba(0,0,0,0.1)' : '0 1px 3px rgba(0,0,0,0.05)',
                    transition: 'all 0.2s',
                  }}
                >
                  <span>
                    {selectedInstructorId === 'all'
                      ? 'All Instructors'
                      : (() => {
                        const selected = instructors.find(i => i.firebaseUid === selectedInstructorId);
                        return selected ? `${selected.firstName} ${selected.lastName}` : 'All Instructors';
                      })()}
                  </span>
                  <MdKeyboardArrowDown
                    style={{
                      transform: showInstructorDropdown ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s'
                    }}
                  />
                </button>

                {showInstructorDropdown && (
                  <div
                    data-instructor-selector
                    style={{
                      position: 'absolute',
                      top: '100%',
                      right: 0,
                      marginTop: '8px',
                      backgroundColor: '#fff',
                      border: '1px solid #e0e0e0',
                      borderRadius: '12px',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      zIndex: 1000,
                      minWidth: '200px',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      onClick={() => {
                        setSelectedInstructorId('all');
                        setShowInstructorDropdown(false);
                      }}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        textAlign: 'left',
                        backgroundColor: selectedInstructorId === 'all' ? '#f5f5f5' : '#fff',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '14px',
                        color: '#333',
                        transition: 'background-color 0.2s',
                      }}
                      onMouseEnter={(e) => {
                        if (selectedInstructorId !== 'all') {
                          e.currentTarget.style.backgroundColor = '#f9f9f9';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (selectedInstructorId !== 'all') {
                          e.currentTarget.style.backgroundColor = '#fff';
                        }
                      }}
                    >
                      All Instructors
                    </button>
                    {instructors.map((instructor) => (
                      <button
                        key={instructor.firebaseUid}
                        onClick={() => {
                          setSelectedInstructorId(instructor.firebaseUid);
                          setShowInstructorDropdown(false);
                        }}
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          textAlign: 'left',
                          backgroundColor: selectedInstructorId === instructor.firebaseUid ? '#f5f5f5' : '#fff',
                          border: 'none',
                          borderTop: '1px solid #f0f0f0',
                          cursor: 'pointer',
                          fontSize: '14px',
                          color: '#333',
                          transition: 'background-color 0.2s',
                        }}
                        onMouseEnter={(e) => {
                          if (selectedInstructorId !== instructor.firebaseUid) {
                            e.currentTarget.style.backgroundColor = '#f9f9f9';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (selectedInstructorId !== instructor.firebaseUid) {
                            e.currentTarget.style.backgroundColor = '#fff';
                          }
                        }}
                      >
                        {instructor.firstName} {instructor.lastName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Tab Navigation */}
          <nav className="category-nav pill-tabs-nav" style={{ marginBottom: '24px' }}>
            <button
              className={`category-tab ${activeTab === 'Classes' ? 'active' : ''}`}
              onClick={() => setActiveTab('Classes')}
            >
              Classes
            </button>
            <button
              className={`category-tab ${activeTab === 'Progress' ? 'active' : ''}`}
              onClick={() => setActiveTab('Progress')}
            >
              Progress
            </button>
          </nav>

          {activeTab === 'Classes' && (
            <div className="tab-content-placeholder">
              <p style={{ fontSize: '16px', color: '#666', textAlign: 'center', padding: '40px' }}>
                Classes content coming soon
              </p>
            </div>
          )}

          {activeTab === 'Progress' && (
            <div>
              {filteredModules.length === 0 ? (
                <div className="no-modules" style={{ textAlign: 'center', padding: '40px' }}>
                  <p style={{ fontSize: '16px', color: '#666' }}>
                    {assignedModules.length === 0
                      ? 'No modules assigned yet. Your instructor will assign modules for you to work on.'
                      : selectedInstructorId === 'all'
                        ? 'No modules found.'
                        : 'No modules assigned by this instructor yet.'}
                  </p>
                </div>
              ) : (
                <div className="modules-grid">
                  {filteredModules.map((module) => (
                    <div
                      key={module.moduleId}
                      className="module-card"
                      onClick={() => navigate(ROUTES.MODULE_DETAIL.replace(':moduleId', module.moduleId))}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="module-image-container">
                        <img
                          src={module.moduleImage}
                          alt={module.moduleLabel}
                          className="module-image"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                        <div
                          className="module-difficulty-badge"
                          style={{ backgroundColor: getDifficultyColor(module.moduleDifficultyLevel) }}
                        >
                          {module.moduleDifficultyLevel.toUpperCase()}
                        </div>
                      </div>
                      <div className="module-content">
                        <h3 className="module-title">{module.moduleLabel}</h3>
                        <p className="module-description">{module.moduleDescription}</p>
                        <div className="module-stats">
                          {(() => {
                            const counts = getModuleCounts(module);
                            return (
                              <>
                                {counts.exercisesCount > 0 && (
                                  <span className="module-stat">
                                    {counts.exercisesCount} Exercises
                                  </span>
                                )}
                                {counts.raagsCount > 0 && (
                                  <span className="module-stat">
                                    {counts.raagsCount} Raag
                                  </span>
                                )}
                                {counts.songsCount > 0 && (
                                  <span className="module-stat">
                                    {counts.songsCount} Songs
                                  </span>
                                )}
                                {counts.taalsCount > 0 && (
                                  <span className="module-stat">
                                    {counts.taalsCount} Taal
                                  </span>
                                )}
                                {counts.knowledgeBaseCount > 0 && (
                                  <span className="module-stat">
                                    {counts.knowledgeBaseCount} Knowledge Base
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <BottomNav />
    </div>
  );
};

export default StudentLearning;

