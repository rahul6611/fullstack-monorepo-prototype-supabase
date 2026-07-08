import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { useAuth } from '../contexts/AuthContext';
import { classesData, type ClassCard } from '../utils/classesData';
import { reviewData } from '../utils/reviewData';
import { ROUTES } from '../utils/routes';

import { fetchUserData, fetchAllInstructors } from '../services/userService';
import { getCustomTokenForUser, getUserPassword } from '../services/accountSwitchService';
import { getInstructorStudents } from '../services/moduleService';
import type { StudentUser, InstructorUser } from '../types/user';
import {
  getClassAssignmentsByStudent,
  getSubmissionsByClassAssignment,
} from '../services/assignmentService';
import type { ClassAssignment, AssignmentSubmission } from '../types/assignment';
import { MdVideocam, MdAudiotrack, MdPlayArrow, MdCloudUpload, MdShare, MdVisibility, MdVisibilityOff } from 'react-icons/md';
import RecordingModal from './RecordingModal';
import SkeletonLoader from './SkeletonLoader';
import { createAssignmentSubmission } from '../services/assignmentService';
import { shareRecordingToCommunity, getSharedSubmissionIds } from '../services/performanceService';
import { supabase } from '../config/supabase';
import { createClient } from '@supabase/supabase-js';
import MusicStylesSelector, { type MusicStylesSelection } from './MusicStylesSelector';
import { contentManagementConfig } from '../utils/contentManagementConfig';
import './Learning.css';
import './Students.css';
import './Library.css';
import './StudentAssignments.css';

type StudentsTab = 'Students' | 'Classes' | 'Review' | 'Schedule';

const getTabFromPath = (pathname: string): StudentsTab => {
  if (pathname.startsWith(ROUTES.STUDENTS_CLASSES)) return 'Classes';
  if (pathname.startsWith(ROUTES.STUDENTS_REVIEW)) return 'Review';
  if (pathname.startsWith(ROUTES.STUDENTS_SCHEDULE)) return 'Schedule';
  return 'Students';
};

const getPathForTab = (tab: StudentsTab): string => {
  switch (tab) {
    case 'Students':
      return ROUTES.STUDENTS;
    case 'Classes':
      return ROUTES.STUDENTS_CLASSES;
    case 'Review':
      return ROUTES.STUDENTS_REVIEW;
    case 'Schedule':
      return ROUTES.STUDENTS_SCHEDULE;
    default:
      return ROUTES.STUDENTS;
  }
};

const Students = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationConfig = useNavigationConfig();
  const { currentUser, signIn, signInWithCustomToken } = useAuth();
  const activeTab: StudentsTab = getTabFromPath(location.pathname);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [students, setStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [instructors, setInstructors] = useState<Array<InstructorUser & { firebaseUid: string }>>([]);
  const [userData, setUserData] = useState<any>(null);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingInstructors, setLoadingInstructors] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState<string | null>(null);
  const [switchAccountErrors, setSwitchAccountErrors] = useState<Record<string, string>>({});
  const [studentAssignments, setStudentAssignments] = useState<ClassAssignment[]>([]);
  const [studentSubmissions, setStudentSubmissions] = useState<Record<string, AssignmentSubmission[]>>({});
  const [recordingAssignmentId, setRecordingAssignmentId] = useState<string | null>(null);
  const [recordingClassAssignmentId, setRecordingClassAssignmentId] = useState<string | null>(null);
  const [showRecordingModal, setShowRecordingModal] = useState(false);
  const [sharingSubmissionId, setSharingSubmissionId] = useState<string | null>(null);
  const [sharedSubmissionIds, setSharedSubmissionIds] = useState<Set<string>>(new Set());
  const [newInstructorFirstName, setNewInstructorFirstName] = useState('');
  const [newInstructorLastName, setNewInstructorLastName] = useState('');
  const [newInstructorEmail, setNewInstructorEmail] = useState('');
  const [newInstructorPassword, setNewInstructorPassword] = useState('');
  const [newInstructorMusicTypes, setNewInstructorMusicTypes] = useState<string[]>([]);
  const [creatingInstructor, setCreatingInstructor] = useState(false);
  const [createInstructorError, setCreateInstructorError] = useState('');
  const [showCreateInstructor, setShowCreateInstructor] = useState(false);
  const [showInstructorPassword, setShowInstructorPassword] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    const loadUserData = async () => {
      try {
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);

        const accountType = (data as any)?.accountType || (data as any)?.account_type;

        if (accountType === 'Instructor') {
          setLoadingStudents(true);
          const instructorStudents = await getInstructorStudents(currentUser.uid);
          setStudents(instructorStudents as any);
          setLoadingStudents(false);
        } else if (accountType === 'SuperAdmin') {
          setLoadingInstructors(true);
          const allInstructors = await fetchAllInstructors();
          allInstructors.sort((a: any, b: any) => 
            `${a.firstName || a.first_name} ${a.lastName || a.last_name}`.localeCompare(`${b.firstName || b.first_name} ${b.lastName || b.last_name}`)
          );
          setInstructors(allInstructors as any);
          setLoadingInstructors(false);
        } else if ((data as any)?.accountType === 'Student' || (data as any)?.account_type === 'Student') {
          setLoadingStudents(true);
          const assignments = await getClassAssignmentsByStudent(currentUser.uid);
          setStudentAssignments(assignments as any);

          const instructorIds = (data as any).instructorIds || (data as any).instructor_ids;
          if (instructorIds && instructorIds.length > 0) {
            try {
              let allStudents: Array<StudentUser & { firebaseUid: string }> = [];
              for (const instructorId of instructorIds) {
                const instructorStudentsList = await getInstructorStudents(instructorId);
                allStudents.push(...(instructorStudentsList as any));
              }
              const uniqueStudents = Array.from(
                new Map(allStudents.map((s) => [s.firebaseUid, s])).values()
              );
              const sorted = uniqueStudents.sort((a, b) =>
                `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
              );
              setStudents(sorted as any);
            } catch (err) {
              console.error('Error fetching classmates:', err);
            }
          }
          setLoadingStudents(false);

          const submissionsMap: Record<string, AssignmentSubmission[]> = {};
          for (const assignment of assignments) {
            const classSubmissions = await getSubmissionsByClassAssignment(assignment.id);
            submissionsMap[assignment.id] = classSubmissions as any;
          }
          setStudentSubmissions(submissionsMap);

          const sharedIds = await getSharedSubmissionIds(currentUser.uid);
          setSharedSubmissionIds(sharedIds);
        }
      } catch (error) {
        console.error('Error loading user data:', error);
        setLoadingStudents(false);
        setLoadingInstructors(false);
      }
    };

    loadUserData();
  }, [currentUser]);

  const groupedClasses = classesData.reduce((acc, classItem) => {
    const date = classItem.date;
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(classItem);
    return acc;
  }, {} as Record<string, ClassCard[]>);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const classDate = new Date(date);
    classDate.setHours(0, 0, 0, 0);

    if (classDate.getTime() === today.getTime()) {
      return 'Today';
    }

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}`;
  };

  const handleInstructorMusicSave = (selection: MusicStylesSelection) => {
    const labels: string[] = [];

    Object.entries(selection.categoryTypes).forEach(([key, subCategoryIds]) => {
      const [styleId, categoryTypeId] = key.split('-');
      const style = contentManagementConfig.musicStyles.find((s) => s.id === styleId);
      const categoryType = style?.categoryTypes?.find((c) => c.id === categoryTypeId);

      subCategoryIds.forEach((subId) => {
        const sub = categoryType?.subCategories.find((s) => s.id === subId);
        if (sub) {
          if (styleId === 'western') {
            if (!labels.includes(sub.id)) {
              labels.push(sub.id);
            }
          } else {
            if (!labels.includes(sub.label)) {
              labels.push(sub.label);
            }
          }
        }
      });
    });

    if (labels.length === 0 && selection.musicStyles.length > 0) {
      selection.musicStyles.forEach((styleId) => {
        const style = contentManagementConfig.musicStyles.find((s) => s.id === styleId);
        if (style && !labels.includes(style.label)) {
          labels.push(style.label);
        }
      });
    }

    setNewInstructorMusicTypes(labels);
  };

  const setSwitchAccountError = (uid: string, message: string) => {
    setSwitchAccountErrors((prev) => ({ ...prev, [uid]: message }));
  };

  const clearSwitchAccountError = (uid: string) => {
    setSwitchAccountErrors((prev) => {
      if (!prev[uid]) return prev;
      const next = { ...prev };
      delete next[uid];
      return next;
    });
  };

  const handleSetStoredInstructorPassword = async (
    instructor: InstructorUser & { firebaseUid: string },
  ) => {
    const password = window.prompt(
      `Enter the password for ${instructor.firstName} ${instructor.lastName} (${instructor.emailAddress}).\n\nThis will be stored in Firestore to enable the “Login” button.`,
    );
    if (!password) return;
    if (password.length < 6) {
      setSwitchAccountError(instructor.firebaseUid, 'Password must be at least 6 characters.');
      return;
    }

    try {
      await supabase.from('users').update({ password }).eq('id', instructor.firebaseUid);
      setInstructors((prev) =>
        prev.map((i) =>
          i.firebaseUid === instructor.firebaseUid ? ({ ...(i as any), password } as any) : i,
        ),
      );
      clearSwitchAccountError(instructor.firebaseUid);
    } catch (err: any) {
      console.error('Failed to store instructor password:', err);
      setSwitchAccountError(
        instructor.firebaseUid,
        `Failed to store password: ${err?.message || 'Unknown error'}`,
      );
    }
  };

  const handleCreateInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstructorFirstName || !newInstructorLastName || !newInstructorEmail || !newInstructorPassword) {
      setCreateInstructorError('All fields are required.');
      return;
    }

    if (newInstructorPassword.length < 6) {
      setCreateInstructorError('Password must be at least 6 characters.');
      return;
    }

    try {
      setCreatingInstructor(true);
      setCreateInstructorError('');

      const secondarySupabase = createClient(
        import.meta.env.VITE_SUPABASE_URL || 'https://nsciijgcvtcgpvhpowqi.supabase.co',
        import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_VuCSrMaEsiNpGkvMA6jWFA_entkwG4d',
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
          }
        }
      );

      const { data: signUpData, error: signUpError } = await secondarySupabase.auth.signUp({
        email: newInstructorEmail.trim(),
        password: newInstructorPassword,
        options: {
          data: {
            first_name: newInstructorFirstName.trim(),
            last_name: newInstructorLastName.trim(),
            account_type: 'Instructor',
          }
        }
      });
      if (signUpError) throw signUpError;

      const user = signUpData.user;
      if (!user) throw new Error('User signup failed');

      const firebaseUid = user.id;
      const userId = `user_instructor_${Date.now()}`;

      const userData = {
        id: firebaseUid,
        user_id: userId,
        first_name: newInstructorFirstName.trim(),
        last_name: newInstructorLastName.trim(),
        email_address: newInstructorEmail.trim(),
        account_type: 'Instructor',
        music_sub_style_types: newInstructorMusicTypes,
        password: newInstructorPassword,
      };

      const { error: dbError } = await supabase.from('users').insert(userData);
      if (dbError) throw dbError;

      try {
        const allInstructors = await fetchAllInstructors();
        setInstructors(allInstructors as any);
      } catch (refreshError) {
        console.error('Failed to refresh instructors after creating new one:', refreshError);
      }

      setNewInstructorFirstName('');
      setNewInstructorLastName('');
      setNewInstructorEmail('');
      setNewInstructorPassword('');
      setNewInstructorMusicTypes([]);
      setShowCreateInstructor(false);
    } catch (error: any) {
      console.error('Error creating instructor:', error);
      const message = error?.message || 'Failed to create instructor.';
      setCreateInstructorError(message);
    } finally {
      setCreatingInstructor(false);
    }
  };

  return (
    <>
      <div className="students-page-container">
        {userData && userData.accountType !== 'SuperAdmin' && (
          <nav className="category-nav pill-tabs-nav">
            {userData?.accountType === 'Instructor' && (
              <button
                className={`category-tab ${activeTab === 'Students' ? 'active' : ''}`}
                onClick={() => navigate(getPathForTab('Students'))}
              >
                Students
              </button>
            )}
            <button
              className={`category-tab ${activeTab === 'Classes' ? 'active' : ''}`}
              onClick={() => navigate(getPathForTab('Classes'))}
            >
              Classes
            </button>
            <button
              className={`category-tab ${activeTab === 'Review' ? 'active' : ''}`}
              onClick={() => navigate(getPathForTab('Review'))}
            >
              Review
            </button>
            <button
              className={`category-tab ${activeTab === 'Schedule' ? 'active' : ''}`}
              onClick={() => navigate(getPathForTab('Schedule'))}
            >
              Schedule
            </button>
          </nav>
        )}

        {activeTab === 'Students' && userData?.accountType === 'SuperAdmin' && (
          <div className="students-list-content">
            <div className="instructor-header">
              <h2 className="instructor-title">Instructors</h2>
              <button
                type="button"
                className="add-instructor-btn"
                onClick={() => setShowCreateInstructor(true)}
              >
                + Add Instructor
              </button>
            </div>

            {showCreateInstructor && (
              <div className="create-instructor-overlay">
                <div className="create-instructor-modal">
                  <div className="create-instructor-header">
                    <h2 className="create-instructor-title">Create Instructor</h2>
                    <button
                      type="button"
                      className="create-instructor-close"
                      onClick={() => setShowCreateInstructor(false)}
                    >
                      ✕
                    </button>
                  </div>
                  <div className="create-instructor-body">
                    {createInstructorError && (
                      <div className="error-message create-instructor-error">
                        {createInstructorError}
                      </div>
                    )}
                    <form onSubmit={handleCreateInstructor} className="create-instructor-form">
                      <div className="create-instructor-row">
                        <div className="create-instructor-field">
                          <label>
                            First Name
                            <input
                              type="text"
                              value={newInstructorFirstName}
                              onChange={(e) => setNewInstructorFirstName(e.target.value)}
                              required
                              placeholder="Enter first name"
                            />
                          </label>
                        </div>
                        <div className="create-instructor-field">
                          <label>
                            Last Name
                            <input
                              type="text"
                              value={newInstructorLastName}
                              onChange={(e) => setNewInstructorLastName(e.target.value)}
                              required
                              placeholder="Enter last name"
                            />
                          </label>
                        </div>
                      </div>
                      <div className="create-instructor-field">
                        <label>
                          Email
                          <input
                            type="email"
                            value={newInstructorEmail}
                            onChange={(e) => setNewInstructorEmail(e.target.value)}
                            required
                            placeholder="Enter email"
                          />
                        </label>
                      </div>
                      <div className="create-instructor-field">
                        <label>
                          Password
                          <div className="password-input-wrapper">
                            <input
                              type={showInstructorPassword ? 'text' : 'password'}
                              value={newInstructorPassword}
                              onChange={(e) => setNewInstructorPassword(e.target.value)}
                              required
                              minLength={6}
                              placeholder="Min 6 characters"
                            />
                            <button
                              type="button"
                              className="password-toggle-btn"
                              onClick={() => setShowInstructorPassword((prev) => !prev)}
                              aria-label={showInstructorPassword ? 'Hide password' : 'Show password'}
                            >
                              {showInstructorPassword ? (
                                <MdVisibilityOff size={18} />
                              ) : (
                                <MdVisibility size={18} />
                              )}
                            </button>
                          </div>
                        </label>
                      </div>
                      <div className="create-instructor-field">
                        <label className="create-instructor-label">
                          Music Sub-Style Types
                        </label>
                        <div className="create-instructor-music-wrapper">
                          <MusicStylesSelector
                            hideContentTypeSection
                            hideSaveButton
                            onChangeSelection={handleInstructorMusicSave}
                          />
                        </div>
                      </div>
                      <div className="create-instructor-actions">
                        <button
                          type="button"
                          className="create-instructor-cancel"
                          onClick={() => setShowCreateInstructor(false)}
                          disabled={creatingInstructor}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="create-instructor-submit"
                          disabled={creatingInstructor}
                        >
                          {creatingInstructor ? 'Creating...' : 'Create Instructor'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {loadingInstructors ? (
              <div className="instructors-grid">
                <SkeletonLoader
                  count={3}
                  type="card"
                  style={{ height: '72px', borderRadius: '12px' }}
                />
              </div>
            ) : instructors.length === 0 ? (
              <div className="empty-state">
                <p>No instructors found.</p>
              </div>
            ) : (
              <div className="instructors-grid">
                {instructors.map((instructor) => (
                  <div
                    key={instructor.firebaseUid}
                    className="instructor-card-v2"
                  >
                    <div className="instructor-card-avatar-v2">
                      {instructor.firstName.charAt(0)}
                    </div>
                    <div className="instructor-card-info-v2">
                      <h3 className="instructor-card-name-v2">
                        {instructor.firstName} {instructor.lastName}
                      </h3>
                      <p className="instructor-card-email-v2">{instructor.emailAddress}</p>
                      
                      <div className="instructor-card-stats-v2">
                        <p className="instructor-card-stat-v2">
                          Students: <span>{instructor.studentsArray?.length || 0}</span>
                        </p>
                        {instructor.musicSubStyleTypes && instructor.musicSubStyleTypes.length > 0 && (
                          <p className="instructor-card-stat-v2">
                            Styles: <span>{instructor.musicSubStyleTypes.join(', ')}</span>
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      className="instructor-login-btn-v2"
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (!currentUser) return;
                        clearSwitchAccountError(instructor.firebaseUid);
                        setSwitchingAccount(instructor.firebaseUid);
                        try {
                          try {
                            console.log('Attempting to get custom token from Cloud Function...');
                            const customToken = await getCustomTokenForUser(instructor.firebaseUid);
                            if (customToken) {
                              console.log('Custom token received! Signing in...');
                              await signInWithCustomToken(customToken);
                              console.log('Sign in with custom token successful!');
                              await new Promise(resolve => setTimeout(resolve, 300));
                              navigate(ROUTES.LIBRARY);
                              return;
                            } else {
                              console.log('Custom token not available, trying password method');
                            }
                          } catch (customTokenError: any) {
                            console.log('Custom token method failed:', customTokenError?.message || customTokenError);
                            console.log('This is normal if Cloud Functions are not deployed. Trying password method...');
                          }

                          console.log('Attempting to get password for instructor:', instructor.firebaseUid);
                          const password = await getUserPassword(instructor.firebaseUid);
                          console.log('Password retrieved:', password ? 'Password found' : 'Password not found');

                          if (password) {
                            try {
                              console.log('Attempting to sign in with password...');
                              await signIn(instructor.emailAddress, password);
                              console.log('Sign in successful! Waiting for auth state update...');

                              await new Promise(resolve => setTimeout(resolve, 500));
                              console.log('Navigating to library...');
                              navigate(ROUTES.LIBRARY);
                              return;
                            } catch (signInError: any) {
                              console.error('Error signing in with stored password:', signInError);
                              if (signInError.code === 'auth/wrong-password' || signInError.code === 'auth/invalid-credential') {
                                setSwitchAccountError(
                                  instructor.firebaseUid,
                                  'Password mismatch. The stored password may be incorrect. Please update it or sign in manually.',
                                );
                              } else {
                                setSwitchAccountError(
                                  instructor.firebaseUid,
                                  `Failed to sign in: ${signInError.message || 'Unknown error'}`,
                                );
                              }
                              return;
                            }
                          }

                          console.warn('Password not found in Firestore for instructor:', instructor.firebaseUid);
                          console.warn('For automatic login, passwords must be stored in Firestore. New signups will have passwords stored automatically.');
                          setSwitchAccountError(
                            instructor.firebaseUid,
                            'Password not found for this instructor. Click “Set password” below (if you know it) or sign in manually in another tab.',
                          );
                        } catch (error: any) {
                          console.error('Error switching account:', error);
                          setSwitchAccountError(
                            instructor.firebaseUid,
                            `Failed to switch account: ${error.message || 'Unknown error'}.`,
                          );
                        } finally {
                          setSwitchingAccount(null);
                        }
                      }}
                      disabled={switchingAccount === instructor.firebaseUid}
                    >
                      {switchingAccount === instructor.firebaseUid ? 'Switching...' : 'Login'}
                    </button>
                    {switchAccountErrors[instructor.firebaseUid] && (
                      <div className="switch-account-error">
                        <p className="switch-account-error-text">{switchAccountErrors[instructor.firebaseUid]}</p>
                        <div className="switch-account-error-actions">
                          <button
                            type="button"
                            className="switch-account-set-password-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleSetStoredInstructorPassword(instructor);
                            }}
                          >
                            Set password
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Students' && userData?.accountType === 'Instructor' && (
          <div className="students-list-content">
            {loadingStudents ? (
              <div className="students-grid">
                <SkeletonLoader
                  count={3}
                  type="card"
                  style={{ height: '72px', borderRadius: '12px' }}
                />
              </div>
            ) : students.length === 0 ? (
              <div className="empty-state">
                <p>No students found. Invite students to get started.</p>
              </div>
            ) : (
              <div className="students-grid">
                {students.map((student) => (
                  <div
                    key={student.firebaseUid}
                    className="student-card"
                    onClick={() => navigate(ROUTES.STUDENT_PROFILE.replace(':studentId', student.firebaseUid))}
                  >
                    <div className="student-card-avatar">
                      {student.firstName.charAt(0)}
                    </div>
                    <div className="student-card-info">
                      <h3 className="student-card-name">
                        {student.firstName} {student.lastName}
                      </h3>
                      <p className="student-card-email">{student.emailAddress}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Classes' && (
          <div className="classes-content">
            {userData?.accountType === 'Student' && (
              <div className="student-class-header" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '15px', padding: '12px 20px', backgroundColor: 'var(--card-bg, #f9f9f9)', borderRadius: '12px', border: '1px solid var(--border-color, #eee)', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                <span style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary, #333)' }}>Classmates:</span>
                <select 
                  className="student-dropdown"
                  style={{ 
                    padding: '8px 12px', 
                    borderRadius: '8px', 
                    border: '1px solid var(--border-color, #ddd)',
                    backgroundColor: 'white',
                    minWidth: '220px',
                    fontSize: '0.95rem',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'border-color 0.2s'
                  }}
                  onChange={(e) => {
                    const studentId = e.target.value;
                    if (studentId) {
                      navigate(ROUTES.STUDENT_PROFILE.replace(':studentId', studentId));
                    }
                  }}
                >
                  <option value="">Select a classmate...</option>
                  {students.map((student) => (
                    <option key={student.firebaseUid} value={student.firebaseUid}>
                      {student.firstName} {student.lastName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {userData?.accountType === 'Student' && studentAssignments.length > 0 ? (
              Object.entries(
                studentAssignments.reduce((acc, assignment) => {
                  const date = assignment.classDate;
                  if (!acc[date]) {
                    acc[date] = [];
                  }
                  acc[date].push(assignment);
                  return acc;
                }, {} as Record<string, ClassAssignment[]>)
              ).map(([date, assignments]) => (
                <div key={date} className="date-section">
                  <div className="date-header">
                    <span className="calendar-icon">📅</span>
                    <h3 className="date-title">{formatDate(date)}</h3>
                  </div>

                  {assignments.map((classAssignment) => (
                    <div key={classAssignment.id} className="class-assignment-card">
                      <div className="assignment-header">
                        <span className="class-time">{classAssignment.classTime || 'No time set'}</span>
                      </div>

                      {classAssignment.assignments.length === 0 ? (
                        <div className="empty-assignments">
                          <p>No assignments for this class yet.</p>
                        </div>
                      ) : (
                        <div className="assignments-list">
                          {classAssignment.assignments.map((assignment) => {
                            const assignmentSubmissions = studentSubmissions[classAssignment.id]?.filter(
                              s => s.assignmentId === assignment.id
                            ) || [];

                            return (
                              <div key={assignment.id} className="assignment-item">
                                <div className="assignment-item-header">
                                  <div className="assignment-info">
                                    <span className="assignment-type-badge">
                                      {assignment.type === 'raag' ? 'Raag' : 'Exercise'}
                                    </span>
                                    <span className="assignment-title">{assignment.title}</span>
                                  </div>
                                </div>

                                {assignment.description && (
                                  <p className="assignment-description">{assignment.description}</p>
                                )}

                                <div className="assignment-actions">
                                  <button
                                    className="record-btn"
                                    onClick={() => {
                                      setRecordingAssignmentId(assignment.id);
                                      setRecordingClassAssignmentId(classAssignment.id);
                                      setShowRecordingModal(true);
                                    }}
                                  >
                                    <MdCloudUpload /> Record/Upload
                                  </button>
                                </div>

                                {assignmentSubmissions.length > 0 && (
                                  <div className="submissions-section">
                                    <h4 className="submissions-title">My Recordings:</h4>
                                    <div className="submissions-list">
                                      {assignmentSubmissions.map((submission) => (
                                        <div key={submission.id} className="submission-item">
                                          <div className="submission-icon">
                                            {submission.mediaType === 'video' ? <MdVideocam /> : <MdAudiotrack />}
                                          </div>
                                          <div className="submission-info">
                                            <span className="submission-file">{submission.fileName}</span>
                                            <span className="submission-date">
                                              {submission.submittedAt?.toDate?.()?.toLocaleString() || 'Unknown date'}
                                            </span>
                                          </div>
                                          <button
                                            className="play-submission-btn"
                                            onClick={() => window.open(submission.mediaUrl, '_blank')}
                                          >
                                            <MdPlayArrow /> Play
                                          </button>
                                          <button
                                            className="share-submission-btn"
                                            onClick={async () => {
                                              if (!currentUser) return;
                                              setSharingSubmissionId(submission.id);
                                              try {
                                                await shareRecordingToCommunity(
                                                  submission.id,
                                                  currentUser.uid,
                                                  classAssignment.instructorId,
                                                  submission.mediaUrl,
                                                  submission.mediaType,
                                                  submission.fileName,
                                                  submission.fileSize || 0,
                                                  assignment.title,
                                                  assignment.id
                                                );


                                                setSharedSubmissionIds(prev => new Set(prev).add(submission.id));
                                                alert('Recording shared to Community successfully!');
                                              } catch (error) {
                                                console.error('Error sharing recording:', error);
                                                alert('Failed to share recording. Please try again.');
                                              } finally {
                                                setSharingSubmissionId(null);
                                              }
                                            }}
                                            disabled={sharingSubmissionId === submission.id || sharedSubmissionIds.has(submission.id)}
                                          >
                                            <MdShare /> {
                                              sharedSubmissionIds.has(submission.id)
                                                ? 'Already Shared'
                                                : sharingSubmissionId === submission.id
                                                  ? 'Sharing...'
                                                  : 'Share to Community'
                                            }
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))
            ) : userData?.accountType === 'Student' ? (
              <div className="empty-state">
                <p>No assignments yet. Your instructor will assign exercises and raags here.</p>
              </div>
            ) : (
              Object.entries(groupedClasses).map(([date, classes]) => (
                <div key={date} className="date-section">
                  <div className="date-header">
                    <span className="calendar-icon">📅</span>
                    <h3 className="date-title">{formatDate(date)}</h3>
                  </div>

                  <div className="classes-list">
                    {classes.map((classItem) => (
                      <div key={classItem.id} className="class-card">
                        <div className="class-card-header">
                          <div className="instructor-info">
                            <div className="instructor-avatar">
                              {classItem.instructorPhoto ? (
                                <img src={classItem.instructorPhoto} alt={classItem.instructorName} />
                              ) : (
                                <div className="avatar-placeholder">
                                  {classItem.instructorName.charAt(0)}
                                </div>
                              )}
                            </div>
                            <span className="instructor-name">{classItem.instructorName}</span>
                          </div>
                          <div className="class-time-actions">
                            <span className="class-time">{classItem.time}</span>
                            <button
                              className="video-icon-btn"
                              aria-label="Video"
                              onClick={() => navigate(ROUTES.CLASS_VIDEO.replace(':classId', classItem.id))}
                            >
                              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M23 7l-7 5 7 5V7z" />
                                <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                              </svg>
                            </button>
                            <button className="action-icon-btn" aria-label="More options">
                              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                <circle cx="12" cy="5" r="1.5" />
                                <circle cx="12" cy="12" r="1.5" />
                                <circle cx="12" cy="19" r="1.5" />
                              </svg>
                            </button>
                          </div>
                        </div>
                        <div className="card-divider"></div>
                        <div className="homework-section">
                          <span className="homework-label">Homework:</span>
                          <span className={`homework-status ${classItem.homeworkStatus === 'Review' ? 'review' : 'not-submitted'}`}>
                            {classItem.homeworkStatus}
                          </span>
                        </div>
                        <div className="card-divider"></div>
                        <div className="prior-practice-section">
                          <div className="prior-practice-label">Prior practice:</div>
                          <div className="prior-practice-list">
                            {classItem.priorPractice.map((practice, index) => (
                              <div key={index} className="practice-item">
                                <span className="practice-exercise-name">{practice.exerciseName}</span>
                                <div className="practice-progress">
                                  <div className="progress-bar">
                                    <div
                                      className="progress-fill"
                                      style={{ width: `${practice.percentage}%` }}
                                    />
                                  </div>
                                  <span className="progress-percentage">{practice.percentage}%</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {showRecordingModal && recordingAssignmentId && recordingClassAssignmentId && currentUser && (
          <RecordingModal
            isOpen={showRecordingModal}
            onComplete={async (url, type) => {
              try {
                const classAssignment = studentAssignments.find(a => a.id === recordingClassAssignmentId);
                if (!classAssignment) return;

                const mediaType = type === 'video' ? 'video' : 'audio';
                const fileName = `${mediaType}_${Date.now()}.webm`;

                await createAssignmentSubmission(
                  recordingAssignmentId,
                  recordingClassAssignmentId,
                  currentUser.uid,
                  classAssignment.instructorId,
                  url,
                  mediaType,
                  fileName,
                  0
                );

                const classSubmissions = await getSubmissionsByClassAssignment(recordingClassAssignmentId);
                setStudentSubmissions(prev => ({
                  ...prev,
                  [recordingClassAssignmentId]: classSubmissions as any,
                }));

                setShowRecordingModal(false);
                setRecordingAssignmentId(null);
                setRecordingClassAssignmentId(null);
              } catch (error) {
                console.error('Error saving submission:', error);
                alert('Failed to save recording. Please try again.');
              }
            }}
            onCancel={() => {
              setShowRecordingModal(false);
              setRecordingAssignmentId(null);
              setRecordingClassAssignmentId(null);
            }}
          />
        )}

        {activeTab === 'Review' && (
          <div className="review-content">
            <div className="review-section">
              <div className="review-section-header">
                <span className="section-icon">🔔</span>
                <h3 className="section-title">New</h3>
              </div>
              <div className="review-cards-list">
                {reviewData
                  .filter((item) => item.status === 'new')
                  .map((item) => (
                    <div
                      key={item.id}
                      className={`review-card ${draggedId === item.id ? 'dragging' : ''} ${dragOverId === item.id ? 'drag-over' : ''}`}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(item.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', item.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverId(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverId !== item.id) {
                          setDragOverId(item.id);
                        }
                      }}
                      onDragLeave={() => {
                        setDragOverId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.dataTransfer.getData('text/plain');
                        setDragOverId(null);
                        setDraggedId(null);
                      }}
                    >
                      <div className="review-card-content">
                        <div className="review-avatar-container">
                          <div className="review-avatar">
                            {item.studentPhoto ? (
                              <img src={item.studentPhoto} alt={item.studentName} />
                            ) : (
                              <div className="avatar-placeholder">
                                {item.studentName.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div className="bell-badge">🔔</div>
                        </div>
                        <div className="review-info">
                          <p className="review-text">
                            {item.studentName} submitted a {item.submissionType}
                          </p>
                          <p className="review-date">
                            {item.date} at {item.time}
                          </p>
                        </div>
                      </div>
                      <button className="review-button">Review</button>
                    </div>
                  ))}
              </div>
            </div>

            <div className="review-section">
              <div className="review-section-header">
                <div className="section-icon checkmark-icon">
                  <span className="checkmark-symbol">✓</span>
                </div>
                <h3 className="section-title">Checked</h3>
              </div>
              <div className="review-cards-list">
                {reviewData
                  .filter((item) => item.status === 'checked')
                  .map((item) => (
                    <div
                      key={item.id}
                      className={`review-card ${draggedId === item.id ? 'dragging' : ''} ${dragOverId === item.id ? 'drag-over' : ''}`}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(item.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', item.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverId(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverId !== item.id) {
                          setDragOverId(item.id);
                        }
                      }}
                      onDragLeave={() => {
                        setDragOverId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.dataTransfer.getData('text/plain');
                        setDragOverId(null);
                        setDraggedId(null);
                      }}
                    >
                      <div className="review-card-content">
                        <div className="review-avatar-container">
                          <div className="review-avatar">
                            {item.studentPhoto ? (
                              <img src={item.studentPhoto} alt={item.studentName} />
                            ) : (
                              <div className="avatar-placeholder">
                                {item.studentName.charAt(0)}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="review-info">
                          <p className="review-text">
                            {item.studentName} submitted a {item.submissionType}
                          </p>
                          <p className="review-date">
                            {item.date} at {item.time}
                          </p>
                        </div>
                      </div>
                      <button className="rating-button">
                        <span className="rating-number">{item.rating}</span>
                        <span className="star-icon">★</span>
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Schedule' && (
          <div className="tab-content-placeholder">
            <p>Schedule content coming soon</p>
          </div>
        )}
      </div>
      {switchingAccount && (
        <div className="switching-overlay">
          <div className="switching-spinner" />
          <p className="switching-text">Switching account...</p>
        </div>
      )}
    </>
  );
};

export default Students;
