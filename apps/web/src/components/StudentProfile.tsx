import { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { GoChevronLeft } from 'react-icons/go';
import { MdAdd, MdContentCopy, MdDelete, MdPlayArrow, MdVideocam, MdAudiotrack, MdShare } from 'react-icons/md';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { useAuth } from '../contexts/AuthContext';
import { ROUTES } from '../utils/routes';
import { fetchUserData } from '../services/userService';
import { getInstructorStudents } from '../services/moduleService';
import type { StudentUser } from '../types/user';
import {
  getClassAssignmentsByStudent,
  duplicateClassAssignments,
  removeAssignmentFromClass,
  getSubmissionsByClassAssignment,
} from '../services/assignmentService';
import { shareRecordingToCommunity, getSharedSubmissionIds, unshareFromCommunity } from '../services/performanceService';
import type { ClassAssignment, AssignmentSubmission } from '../types/assignment';
import { classesData } from '../utils/classesData';
import AddAssignmentModal from './AddAssignmentModal';
import SkeletonLoader from './SkeletonLoader';
import './StudentProfile.css';
import './Students.css';

const StudentProfile = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { studentId } = useParams<{ studentId: string }>();
  const navigationConfig = useNavigationConfig();
  const { currentUser } = useAuth();
  
  const [student, setStudent] = useState<StudentUser & { firebaseUid: string } | null>(null);
  const [classAssignments, setClassAssignments] = useState<ClassAssignment[]>([]);
  const [selectedClassDate, setSelectedClassDate] = useState<string | null>(null);
  const [showAddAssignmentModal, setShowAddAssignmentModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<Record<string, AssignmentSubmission[]>>({});
  const [sharingSubmissionId, setSharingSubmissionId] = useState<string | null>(null);
  const [sharedSubmissionIds, setSharedSubmissionIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!currentUser || !studentId) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const userData = await fetchUserData(currentUser.uid);
        if (userData?.accountType !== 'Instructor' && userData?.accountType !== 'SuperAdmin') {
          navigate(ROUTES.STUDENTS);
          return;
        }

        const students = await getInstructorStudents(currentUser.uid);
        const foundStudent = students.find(s => s.firebaseUid === studentId);
        
        if (!foundStudent) {
          navigate(ROUTES.STUDENTS);
          return;
        }

        setStudent(foundStudent);
        
        const assignments = await getClassAssignmentsByStudent(studentId);
        setClassAssignments(assignments as any);

        const submissionsMap: Record<string, AssignmentSubmission[]> = {};
        for (const assignment of assignments) {
          const classSubmissions = await getSubmissionsByClassAssignment(assignment.id);
          submissionsMap[assignment.id] = classSubmissions as any;
        }
        setSubmissions(submissionsMap as any);

        if (studentId) {
          const sharedIds = await getSharedSubmissionIds(studentId);
          setSharedSubmissionIds(sharedIds);
        }
      } catch (error) {
        console.error('Error loading student profile:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentUser, studentId, navigate]);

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

  const handleDuplicateFromPrevious = async (targetClassDate: string) => {
    if (!currentUser || !studentId || classAssignments.length === 0) return;

    const sortedAssignments = [...classAssignments].sort((a, b) =>
      new Date(b.classDate).getTime() - new Date(a.classDate).getTime()
    );
    const previousAssignment = sortedAssignments.find(a =>
      new Date(a.classDate).getTime() < new Date(targetClassDate).getTime()
    );

    if (!previousAssignment) {
      alert('No previous class found to duplicate from');
      return;
    }

    try {
      const classItem = classesData.find(c => c.date === targetClassDate) || classesData[0];
      await duplicateClassAssignments(
        previousAssignment.id,
        studentId,
        currentUser.uid,
        classItem.id,
        targetClassDate,
        classItem.time
      );
      const assignments = await getClassAssignmentsByStudent(studentId);
      setClassAssignments(assignments as any);
      alert('Assignments duplicated successfully!');
    } catch (error) {
      console.error('Error duplicating assignments:', error);
      alert('Failed to duplicate assignments');
    }
  };

  const handleRemoveAssignment = async (classAssignmentId: string, assignmentId: string) => {
    if (!confirm('Are you sure you want to remove this assignment?')) return;

    try {
      await removeAssignmentFromClass(classAssignmentId, assignmentId);
      if (currentUser && studentId) {
        const assignments = await getClassAssignmentsByStudent(studentId);
        setClassAssignments(assignments as any);
      }
    } catch (error) {
      console.error('Error removing assignment:', error);
      alert('Failed to remove assignment');
    }
  };

  const handleUnshareRecording = async (submissionId: string) => {
    if (!confirm('Are you sure you want to remove this recording from the community section?')) return;

    try {
      setSharingSubmissionId(submissionId);
      await unshareFromCommunity(submissionId);

      setSharedSubmissionIds(prev => {
        const updated = new Set(prev);
        updated.delete(submissionId);
        return updated;
      });

      alert('Recording removed from Community successfully!');
    } catch (error) {
      console.error('Error unsharing recording:', error);
      alert('Failed to remove recording from Community. Please try again.');
    } finally {
      setSharingSubmissionId(null);
    }
  };

  const handleAssignmentAdded = async () => {
    if (currentUser && studentId) {
      const assignments = await getClassAssignmentsByStudent(studentId);
      setClassAssignments(assignments as any);
      const submissionsMap: Record<string, AssignmentSubmission[]> = {};
      for (const assignment of assignments) {
        const classSubmissions = await getSubmissionsByClassAssignment(assignment.id);
        submissionsMap[assignment.id] = classSubmissions as any;
      }
      setSubmissions(submissionsMap as any);
    }
  };

  const groupedAssignments = classAssignments.reduce((acc, assignment) => {
    const date = assignment.classDate;
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(assignment);
    return acc;
  }, {} as Record<string, ClassAssignment[]>);

  if (loading) {
    return <SkeletonLoader type="detail-page" />;
  }

  if (!student) {
    return (
      <div className="app-container">
        <div style={{ padding: '20px', textAlign: 'center' }}>Student not found</div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-content">
          <h2 className="sidebar-title">Music App</h2>
          <nav className="sidebar-nav">
            {navigationConfig.map((tab) => {
              const IconComponent = tab.icon;
              return (
                <button
                  key={tab.id}
                  className={`sidebar-tab ${location.pathname === tab.route ? 'active' : ''}`}
                  onClick={() => navigate(tab.route)}
                >
                  <IconComponent className="sidebar-icon" />
                  <span className="sidebar-label">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      <main className="main-content">
        <div className="student-profile-container">
          <div className="student-profile-header">
            <button
              className="back-button"
              onClick={() => navigate(ROUTES.STUDENTS)}
              aria-label="Back to students"
              title="Back to students"
            >
              <GoChevronLeft className="back-icon" />
            </button>
            <div className="student-info">
              <div className="student-avatar">
                {student.firstName.charAt(0)}
              </div>
              <div>
                <h1 className="student-name">{student.firstName} {student.lastName}</h1>
                <p className="student-email">{student.emailAddress}</p>
              </div>
            </div>
          </div>

          <div className="assignments-section">
            <h2 className="section-title">Class Assignments</h2>
            
            {Object.keys(groupedAssignments).length === 0 ? (
              <div className="empty-state">
                <p>No assignments yet. Create a class assignment to get started.</p>
              </div>
            ) : (
              Object.entries(groupedAssignments).map(([date, assignments]) => (
                <div key={date} className="date-section">
                  <div className="date-header">
                    <span className="calendar-icon">📅</span>
                    <h3 className="date-title">{formatDate(date)}</h3>
                    <div className="date-actions">
                      <button
                        className="action-btn duplicate-btn"
                        onClick={() => {
                          setSelectedClassDate(date);
                          handleDuplicateFromPrevious(date);
                        }}
                        title="Duplicate from previous class"
                      >
                        <MdContentCopy /> Duplicate from Previous
                      </button>
                      <button
                        className="action-btn add-btn"
                        onClick={() => {
                          setSelectedClassDate(date);
                          setShowAddAssignmentModal(true);
                        }}
                      >
                        <MdAdd /> Add Assignment
                      </button>
                    </div>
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
                            const assignmentSubmissions = submissions[classAssignment.id]?.filter(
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
                                  <button
                                    className="delete-assignment-btn"
                                    onClick={() => handleRemoveAssignment(classAssignment.id, assignment.id)}
                                    title="Remove assignment"
                                  >
                                    <MdDelete />
                                  </button>
                                </div>
                                
                                {assignment.description && (
                                  <p className="assignment-description">{assignment.description}</p>
                                )}

                                {assignmentSubmissions.length > 0 && (
                                  <div className="submissions-section">
                                    <h4 className="submissions-title">Student Recordings:</h4>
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
                                          {studentId && (
                                            <button
                                              className={`share-performance-btn ${sharedSubmissionIds.has(submission.id) ? 'shared' : ''}`}
                                              onClick={async () => {
                                                if (!studentId || !currentUser) return;

                                                if (sharedSubmissionIds.has(submission.id)) {
                                                  handleUnshareRecording(submission.id);
                                                  return;
                                                }

                                                setSharingSubmissionId(submission.id);
                                                try {
                                                 
                                                  const assignmentTitle = assignment.title || '';

                                                  await shareRecordingToCommunity(
                                                    submission.id,
                                                    studentId,
                                                    currentUser.uid,
                                                    submission.mediaUrl,
                                                    submission.mediaType,
                                                    submission.fileName,
                                                    submission.fileSize || 0,
                                                    assignmentTitle,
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
                                              disabled={sharingSubmissionId === submission.id}
                                            >
                                              <MdShare /> {
                                                sharedSubmissionIds.has(submission.id)
                                                  ? 'Unshare from Community'
                                                  : sharingSubmissionId === submission.id
                                                    ? 'Sharing...'
                                                    : 'Share to Community'
                                              }
                                            </button>
                                          )}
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
            )}

            <div className="add-class-section">
              <h3>Add New Class Assignment</h3>
              <div className="class-dates-grid">
                {classesData.map((classItem) => {
                  const hasAssignment = classAssignments.some(
                    a => a.classDate === classItem.date
                  );
                  return (
                    <button
                      key={classItem.id}
                      className={`class-date-btn ${hasAssignment ? 'has-assignment' : ''}`}
                      onClick={() => {
                        setSelectedClassDate(classItem.date);
                        setShowAddAssignmentModal(true);
                      }}
                    >
                      <span className="class-date-label">{formatDate(classItem.date)}</span>
                      <span className="class-time-label">{classItem.time}</span>
                      {hasAssignment && <span className="has-assignment-badge">Has assignments</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {showAddAssignmentModal && selectedClassDate && studentId && currentUser && (
        <AddAssignmentModal
          isOpen={showAddAssignmentModal}
          onClose={() => {
            setShowAddAssignmentModal(false);
            setSelectedClassDate(null);
          }}
          studentId={studentId}
          instructorId={currentUser.uid}
          classDate={selectedClassDate}
          onAssignmentAdded={handleAssignmentAdded}
        />
      )}

      <nav className="bottom-nav">
        {navigationConfig.map((tab) => {
          const IconComponent = tab.icon;
          return (
            <button
              key={tab.id}
              className={`bottom-nav-tab ${location.pathname === tab.route ? 'active' : ''}`}
              onClick={() => navigate(tab.route)}
            >
              <IconComponent className="bottom-nav-icon" />
              <span className="bottom-nav-label">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default StudentProfile;

