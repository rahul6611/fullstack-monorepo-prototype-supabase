import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GoChevronLeft } from 'react-icons/go';
import { useAuth } from '../contexts/AuthContext';
import i18n, { supportedLanguages, setStoredLanguage, type SupportedLanguageCode } from '../i18n';
import type { User, StudentUser, UserPreferences } from '../types/user';
import { ROUTES } from '../utils/routes';
import { fetchUserData, updateUserPreferences } from '../services/userService';
import { getInstructorInvitations, type StudentInvitation } from '../services/invitationService';
import { getInstructorStudents, unlinkStudentFromInstructor } from '../services/moduleService';
import StudentLinkManager from './StudentLinkManager';
import InviteStudent from './InviteStudent';
import SkeletonLoader from './SkeletonLoader';
import type { InstructorUser } from '../types/user';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import {
  type NotationSystem,
  DEFAULT_NOTATION_SYSTEM,
  getNotationSystemOptions
} from '../utils/notationSystemConfig';
import './Profile.css';
import './Library.css';

const ENABLE_STUDENT_LINKER = false;
const Profile = () => {
  const { t } = useTranslation();
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [showStudentLinker, setShowStudentLinker] = useState(false);
  const [showInviteStudent, setShowInviteStudent] = useState(false);
  const [instructors, setInstructors] = useState<Array<InstructorUser & { firebaseUid: string }>>([]);
  const [loadingInstructors, setLoadingInstructors] = useState(false);
  const [selectedNotationSystem, setSelectedNotationSystem] = useState<NotationSystem>(DEFAULT_NOTATION_SYSTEM);
  const [savingPreference, setSavingPreference] = useState(false);
  const [loadingInvitations, setLoadingInvitations] = useState(false);
  const [invitations, setInvitations] = useState<StudentInvitation[]>([]);
  const [linkedStudents, setLinkedStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [removingStudent, setRemovingStudent] = useState<{ id: string; email: string } | null>(null);
  const [isRemovingStudent, setIsRemovingStudent] = useState(false);

  const notationSystemOptions = getNotationSystemOptions();
  const isValidLang = (lang: string): lang is SupportedLanguageCode =>
    supportedLanguages.some(l => l.code === lang);
  const currentLanguage = (isValidLang(i18n.language) ? i18n.language : 'en') as SupportedLanguageCode;

  const handleLanguageChange = (code: SupportedLanguageCode) => {
    void i18n.changeLanguage(code);
    setStoredLanguage(code);
  };

  const handleNotationSystemChange = async (system: NotationSystem) => {
    if (!currentUser) return;
    
    setSelectedNotationSystem(system);
    setSavingPreference(true);
    
    try {
      await updateUserPreferences(currentUser.uid, { notationSystem: system });
      if (userData) {
        setUserData({
          ...userData,
          preferences: {
            ...userData.preferences,
            notationSystem: system,
          },
        });
      }
    } catch (error) {
      console.error('Error saving notation system preference:', error);
      setSelectedNotationSystem(userData?.preferences?.notationSystem || DEFAULT_NOTATION_SYSTEM);
    } finally {
      setSavingPreference(false);
    }
  };

  const handlePercussionTabVisibilityChange = async (instrument: 'Tabla' | 'Pakhawaj' | 'Mridangam', checked: boolean) => {
    if (!currentUser) return;
    
    setSavingPreference(true);
    const prefKey = `show${instrument}Tab` as keyof UserPreferences;
    
    try {
      await updateUserPreferences(currentUser.uid, { [prefKey]: checked });
      if (userData) {
        setUserData({
          ...userData,
          preferences: {
            ...userData.preferences,
            [prefKey]: checked,
          },
        });
      }
    } catch (error) {
      console.error(`Error saving ${instrument} tab visibility preference:`, error);
    } finally {
      setSavingPreference(false);
    }
  };

  useEffect(() => {
    const loadUserData = async () => {
      if (!currentUser) return;

      try {
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);
        
        if (data?.preferences?.notationSystem) {
          setSelectedNotationSystem(data.preferences.notationSystem);
        }

        if (data && data.accountType === 'Student' && data.instructorIds && data.instructorIds.length > 0) {
          setLoadingInstructors(true);
          try {
            const instructorPromises = data.instructorIds.map(async (instructorId) => {
              try {
                const instructorData = await fetchUserData(instructorId);
                if (instructorData && instructorData.accountType === 'Instructor') {
                  return {
                    ...instructorData as InstructorUser,
                    firebaseUid: instructorId
                  };
                }
                return null;
              } catch (err) {
                console.error(`Error fetching instructor ${instructorId}:`, err);
                return null;
              }
            });

            const instructorResults = await Promise.all(instructorPromises);
            setInstructors(instructorResults.filter((inst): inst is InstructorUser & { firebaseUid: string } => inst !== null));
          } catch (error) {
            console.error('Error loading instructors:', error);
          } finally {
            setLoadingInstructors(false);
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

  useEffect(() => {
    if (!currentUser || !userData || userData.accountType !== 'Instructor') return;

    const loadInstructorRelations = async () => {
      setLoadingInvitations(true);
      try {
        const [invitationData, studentData] = await Promise.all([
          getInstructorInvitations(currentUser.uid),
          getInstructorStudents(currentUser.uid),
        ]);
        setInvitations(invitationData);
        setLinkedStudents(studentData);
      } catch (error) {
        console.error('Error loading invited students:', error);
      } finally {
        setLoadingInvitations(false);
      }
    };

    void loadInstructorRelations();
  }, [currentUser, userData]);

  if (loading) {
    return (
      <>
        <header className="library-header">
          <div className="header-left">
            <button
              className="back-to-library-button"
              onClick={() => navigate(ROUTES.LIBRARY)}
              title={t('profile.backToLibrary')}
            >
              <GoChevronLeft className="back-icon" />
              <span>{t('profile.backToLibrary')}</span>
            </button>
          </div>
        </header>
        <div className="profile-container">
          <h1 className="profile-title">{t('profile.title')}</h1>
          <div className="profile-card">
            <div className="profile-header">
              <div className="profile-avatar skeleton-loader" style={{ borderRadius: '50%', width: '64px', height: '64px' }} />
              <div className="profile-name" style={{ flex: 1 }}>
                <SkeletonLoader count={1} type="text" className="short" style={{ height: '24px', marginBottom: '8px' }} />
                <SkeletonLoader count={1} type="text" className="medium" style={{ height: '16px' }} />
              </div>
            </div>
            <div className="profile-details">
              <SkeletonLoader count={5} type="text" style={{ height: '20px', marginBottom: '12px' }} />
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Header */}
      <header className="library-header">
        <div className="header-left">
          <button
            className="back-to-library-button"
            onClick={() => navigate(ROUTES.LIBRARY)}
            title={t('profile.backToLibrary')}
          >
            <GoChevronLeft className="back-icon" />
            <span>{t('profile.backToLibrary')}</span>
          </button>
        </div>
      </header>

      <div className="profile-container">
        <h1 className="profile-title">{t('profile.title')}</h1>

        {userData ? (
          <div className="profile-card">
            <div className="profile-header">
              <div className="profile-header-main">
                <div className="profile-avatar">
                  {userData.firstName[0]}{userData.lastName[0]}
                </div>
                <div className="profile-name">
                  <h2>{userData.firstName} {userData.lastName}</h2>
                  <p className="profile-email">{userData.emailAddress}</p>
                </div>
              </div>
              <div className="profile-header-actions">
                <div className="profile-language-switcher">
                  <label htmlFor="profile-language-select" className="profile-language-label">
                    {t('profile.language')}
                  </label>
                  <select
                    id="profile-language-select"
                    value={currentLanguage}
                    onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguageCode)}
                    className="language-select language-select-header"
                    aria-label={t('profile.language')}
                  >
                    {supportedLanguages.map((lang) => (
                      <option key={lang.code} value={lang.code}>{lang.label}</option>
                    ))}
                  </select>
                </div>
                {userData.accountType === 'Instructor' && (
                  <button
                    onClick={() => {
                      setShowInviteStudent(!showInviteStudent);
                      if (ENABLE_STUDENT_LINKER) setShowStudentLinker(false);
                    }}
                    className="action-button secondary"
                  >
                    {showInviteStudent ? t('profile.hideInviteStudent') : t('profile.inviteStudent')}
                  </button>
                )}
              </div>
            </div>

            <div className="profile-details">
              {/* <div className="detail-row">
                <span className="detail-label">User ID:</span>
                <span className="detail-value">{userData.userId}</span>
              </div> */}
              <div className="detail-row">
                <span className="detail-label">{t('profile.accountType')}:</span>
                <div>
                  <span className={`account-badge account-${userData.accountType.toLowerCase()}`}>
                    {userData.accountType === 'SuperAdmin' ? t('auth.superAdmin') : t(`auth.${userData.accountType.toLowerCase()}`)}
                  </span>
                </div>
              </div>

              {userData.musicSubStyleTypes.length > 0 && (
                <div className="detail-row">
                  <span className="detail-label">{t('profile.musicStyles')}:</span>
                  <div className="music-styles-list">
                    {userData.musicSubStyleTypes.map((style, index) => (
                      <span key={index} className="music-style-badge">{style}</span>
                    ))}
                  </div>
                </div>
              )}

              {userData.accountType === 'Student' && (
                <>
                  {userData.instructorIds && userData.instructorIds.length > 0 && (
                    <div className="detail-row">
                      <span className="detail-label">{t('profile.instructors')}:</span>
                      {loadingInstructors ? (
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <SkeletonLoader count={userData.instructorIds.length} type="text" style={{ height: '28px', width: '120px' }} />
                        </div>
                      ) : instructors.length > 0 ? (
                        <div className="instructor-ids-list">
                          {instructors.map((instructor) => (
                            <span key={instructor.firebaseUid} className="instructor-id-badge" title={`${instructor.firstName} ${instructor.lastName} (${instructor.firebaseUid})`}>
                              {instructor.firstName} {instructor.lastName}
                            </span>
                          ))}
                          {userData.instructorIds.filter(id => !instructors.some(inst => inst.firebaseUid === id)).map((id, index) => (
                            <span key={`missing-${index}`} className="instructor-id-badge" style={{ opacity: 0.6 }} title={`Instructor ID: ${id}`}>
                              {id.substring(0, 8)}...
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="instructor-ids-list">
                          {userData.instructorIds.map((id, index) => (
                            <span key={index} className="instructor-id-badge" title={`Instructor ID: ${id}`}>
                              {id.substring(0, 12)}...
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="detail-row">
                    <span className="detail-label">{t('profile.joiningDate')}:</span>
                    <span className="detail-value">{userData.joiningDate}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">{t('profile.activeStatus')}:</span>
                    <span className="detail-value">{userData.activeStatus ? t('profile.active') : t('profile.inactive')}</span>
                  </div>
                </>
              )}

              {userData.accountType === 'Instructor' && (
                <>
                  {showInviteStudent && currentUser && userData && (
                    <div style={{ marginTop: '16px' }}>
                      <InviteStudent
                        instructorId={currentUser.uid}
                        instructorEmail={userData.emailAddress}
                        instructorName={`${userData.firstName} ${userData.lastName}`}
                        onInviteSent={async () => {
                          const updatedData = await fetchUserData(currentUser.uid);
                          setUserData(updatedData);
                        }}
                      />
                    </div>
                  )}
                  {ENABLE_STUDENT_LINKER && showStudentLinker && currentUser && (
                    <div style={{ marginTop: '16px' }}>
                      <StudentLinkManager
                        instructorId={currentUser.uid}
                        onLinkSuccess={async () => {
                          const updatedData = await fetchUserData(currentUser.uid);
                          setUserData(updatedData);
                        }}
                      />
                    </div>
                  )}
                  <div style={{ marginTop: '16px', gridColumn: '1 / -1' }}>
                    <h3 style={{ marginBottom: '8px', fontSize: '16px' }}>{t('profile.invitedStudents')}</h3>
                    {loadingInvitations ? (
                      <SkeletonLoader count={2} type="text" style={{ height: '20px', marginBottom: '8px' }} />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {(() => {
                          const rows: Array<{
                            key: string;
                            email: string;
                            createdAt?: Date;
                            status: 'pending' | 'accepted' | 'expired';
                          }> = [];

                          invitations.forEach((invitation) => {
                            rows.push({
                              key: invitation.id || invitation.token,
                              email: invitation.studentEmail,
                              createdAt: invitation.createdAt,
                              status: invitation.status,
                            });
                          });

                          linkedStudents.forEach((student) => {
                            const hasInvitation = rows.some(
                              (row) => row.email.toLowerCase() === student.emailAddress.toLowerCase(),
                            );
                            if (!hasInvitation) {
                              rows.push({
                                key: student.firebaseUid,
                                email: student.emailAddress,
                                createdAt: undefined,
                                status: 'accepted',
                              });
                            }
                          });

                          if (rows.length === 0) {
                            return (
                              <p style={{ fontSize: '14px', color: '#666' }}>{t('profile.noInvitationsYet')}</p>
                            );
                          }

                          return rows.map((row) => {
                            const linkedStudent = linkedStudents.find(
                              (s) => s.emailAddress.toLowerCase() === row.email.toLowerCase(),
                            );
                        
                            const effectiveStatus: 'pending' | 'accepted' | 'expired' =
                              linkedStudent ? 'accepted' : row.status;

                            const statusLabel =
                              effectiveStatus === 'pending'
                                ? t('profile.invited')
                                : effectiveStatus === 'accepted'
                                  ? t('profile.accountCreated')
                                  : t('profile.expired');

                            return (
                              <div
                                key={row.key}
                                className="invited-students-item"
                              >
                                <div className="invited-students-main">
                                  <div className="invited-students-toprow">
                                    <div>
                                      {linkedStudent && (linkedStudent.firstName || linkedStudent.lastName) && (
                                        <div className="invited-students-name" style={{ fontWeight: 600, fontSize: '14px', color: '#111', marginBottom: '2px' }}>
                                          {linkedStudent.firstName} {linkedStudent.lastName}
                                        </div>
                                      )}
                                      <div className="invited-students-email" style={{ color: linkedStudent && (linkedStudent.firstName || linkedStudent.lastName) ? '#6b7280' : undefined, fontSize: linkedStudent && (linkedStudent.firstName || linkedStudent.lastName) ? '13px' : undefined }}>{row.email}</div>
                                    </div>
                                    <span
                                      className="invited-students-status"
                                      style={{
                                        backgroundColor:
                                          effectiveStatus === 'accepted'
                                            ? '#e6ffed'
                                            : effectiveStatus === 'pending'
                                              ? '#fff7e6'
                                              : '#ffe6e6',
                                        color:
                                          effectiveStatus === 'accepted'
                                            ? '#137333'
                                            : effectiveStatus === 'pending'
                                              ? '#8a6d1a'
                                              : '#b3261e',
                                      }}
                                    >
                                      {statusLabel}
                                    </span>
                                  </div>
                                  {row.createdAt && (
                                    <div className="invited-students-meta">
                                      {t('profile.invitedOn')} {row.createdAt.toLocaleDateString()}
                                    </div>
                                  )}
                                </div>
                                <div className="invited-students-actions">
                                  {effectiveStatus === 'accepted' && linkedStudent && (
                                    <button
                                      type="button"
                                      onClick={() => setRemovingStudent({ id: linkedStudent.firebaseUid, email: linkedStudent.emailAddress })}
                                      className="invited-students-remove-btn"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}
                  </div>
                </>
              )}

              {removingStudent && (
                <DeleteConfirmationModal
                  isOpen={true}
                  onClose={() => setRemovingStudent(null)}
                  title="Remove student?"
                  message={`This will remove ${removingStudent.email} from your students list. They will lose access to any instructor-owned content.`}
                  onConfirm={async () => {
                    if (!currentUser) return;
                    if (isRemovingStudent) return;
                    setIsRemovingStudent(true);
                    try {
                      await unlinkStudentFromInstructor(removingStudent.id, currentUser.uid);
                      const updatedStudents = await getInstructorStudents(currentUser.uid);
                      setLinkedStudents(updatedStudents);
                      setRemovingStudent(null);
                    } catch (e) {
                      console.error(e);
                      alert('Failed to remove student');
                    } finally {
                      setIsRemovingStudent(false);
                    }
                  }}
                />
              )}

              {userData.accountType === 'SuperAdmin' && userData.permissions && (
                <div className="detail-row">
                  <span className="detail-label">{t('profile.permissions')}:</span>
                  <div className="permissions-list">
                    {userData.permissions.map((perm, index) => (
                      <span key={index} className="permission-badge">{perm}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {(userData.accountType === 'SuperAdmin' || userData.accountType === 'Instructor' || userData.accountType === 'Student') && <div className="preferences-section">
              <h3 className="preferences-title">{t('profile.preferences')}</h3>
              
              <div className="preference-item">
                <span className="preference-label">{t('profile.notationSystem')}</span>
                <div className="notation-system-options category-radio-group">
                  {notationSystemOptions.map((option) => (
                    <label
                      key={option.value}
                      className={`category-radio-option ${selectedNotationSystem === option.value ? 'active' : ''}`}
                    >
                      <input
                        type="radio"
                        name="notationSystem"
                        value={option.value}
                        checked={selectedNotationSystem === option.value}
                        onChange={() => handleNotationSystemChange(option.value)}
                        disabled={savingPreference}
                      />
                      <span className="radio-custom"></span>
                      <span className="radio-label">
                        {t(
                          `notation.${
                            option.value === 'hindustani_bhatkhande'
                              ? 'hindustaniBhatkhande'
                              : option.value
                          }`
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="preference-item" style={{ borderTop: '1px solid #eee', paddingTop: '16px', marginTop: '16px' }}>
                <span className="preference-label" style={{ fontWeight: 600 }}>{t('profile.percussionTabVisibility')}</span>
                <div className="percussion-visibility-options">
                  {['Tabla', 'Pakhawaj', 'Mridangam'].map((instrument) => {
                    const prefKey = `show${instrument}Tab` as keyof UserPreferences;
                    const styles = userData.musicSubStyleTypes?.map(s => s.toLowerCase()) || [];
                    const isCarnatic = styles.some(s => s.includes('carnatic') || ['mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil', 'sarasvati veena', 'saraswati veena'].includes(s));
                    const isHindustani = !isCarnatic;
                    const isPercussion = styles.some(s => ['tabla', 'pakhawaj', 'pakhavaj', 'mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil'].includes(s));
                    const isDhrupad = styles.includes('dhrupad');
                    const isRudraVeena = styles.includes('rudra veena');

                    let defaultChecked = false;
                    if (instrument === 'Tabla') {
                      defaultChecked = styles.includes('tabla') || (isHindustani && !isPercussion && !isDhrupad && !isRudraVeena);
                    } else if (instrument === 'Pakhawaj') {
                      defaultChecked = styles.includes('pakhawaj') || styles.includes('pakhavaj') || (isHindustani && !isPercussion && (isDhrupad || isRudraVeena));
                    } else if (instrument === 'Mridangam') {
                      defaultChecked = styles.some(s => ['mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil'].includes(s)) || (isCarnatic && !isPercussion);
                    }

                    const isChecked = userData.preferences?.[prefKey] !== undefined ? !!userData.preferences[prefKey] : defaultChecked;

                    return (
                      <label key={instrument} className="checkbox-label">
                        <input
                          type="checkbox"
                          className="preference-checkbox"
                          checked={isChecked}
                          onChange={(e) => handlePercussionTabVisibilityChange(instrument as any, e.target.checked)}
                          disabled={savingPreference}
                        />
                        <span className="checkbox-text">{t(`profile.show${instrument}`)}</span>
                      </label>
                    );
                  })}
                </div>
                {savingPreference && (
                  <span className="saving-indicator" style={{ display: 'block', marginTop: '8px' }}>{t('profile.saving')}</span>
                )}
              </div>
            </div>}

            <div className="profile-actions">
              {/* <button 
                  className="action-button"
                  onClick={() => navigate(ROUTES.USERS)}
                >
                  View All Users
                </button> */}
              <button
                className="action-button danger"
                onClick={async () => {
                  await logout();
                  navigate(ROUTES.SIGNIN);
                }}
              >
                {t('profile.logout')}
              </button>
            </div>
          </div>
        ) : (
          <div className="profile-card">
            <p>{t('profile.noUserData')}</p>
          </div>
        )}
      </div>
    </>
  );
};

export default Profile;

