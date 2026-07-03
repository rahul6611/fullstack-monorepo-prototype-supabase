import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { MdVideocam, MdAudiotrack, MdPlayArrow, MdCloudUpload } from 'react-icons/md';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { useAuth } from '../contexts/AuthContext';
import {
  getClassAssignmentsByStudent,
  getSubmissionsByClassAssignment,
  createAssignmentSubmission,
} from '../services/assignmentService';
import type { AccompanimentType } from '../types/assignment';
import RecordingModal from './RecordingModal';
import type { AssignmentSubmission, ClassAssignment } from '../types/assignment';
import './StudentAssignments.css';
import './Students.css';

const StudentAssignments = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationConfig = useNavigationConfig();
  const { currentUser } = useAuth();
  
  const [classAssignments, setClassAssignments] = useState<ClassAssignment[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, AssignmentSubmission[]>>({});
  const [loading, setLoading] = useState(true);
  const [recordingAssignmentId, setRecordingAssignmentId] = useState<string | null>(null);
  const [recordingClassAssignmentId, setRecordingClassAssignmentId] = useState<string | null>(null);
  const [showVideoUpload, setShowVideoUpload] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const assignments = await getClassAssignmentsByStudent(currentUser.uid);
        setClassAssignments(assignments);

        const submissionsMap: Record<string, AssignmentSubmission[]> = {};
        for (const assignment of assignments) {
          const classSubmissions = await getSubmissionsByClassAssignment(assignment.id);
          submissionsMap[assignment.id] = classSubmissions;
        }
        setSubmissions(submissionsMap);
      } catch (error) {
        console.error('Error loading assignments:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentUser]);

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

  const handleRecordClick = (assignmentId: string, classAssignmentId: string) => {
    setRecordingAssignmentId(assignmentId);
    setRecordingClassAssignmentId(classAssignmentId);
    setShowVideoUpload(true);
  };

  const handleUploadComplete = async (url: string, type: string) => {
    if (!currentUser || !recordingAssignmentId || !recordingClassAssignmentId) return;

    try {
      const classAssignment = classAssignments.find(a => a.id === recordingClassAssignmentId);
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
      setSubmissions(prev => ({
        ...prev,
        [recordingClassAssignmentId]: classSubmissions,
      }));

      setShowVideoUpload(false);
      setRecordingAssignmentId(null);
      setRecordingClassAssignmentId(null);
    } catch (error) {
      console.error('Error saving submission:', error);
      alert('Failed to save recording. Please try again.');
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
    return (
      <div className="app-container">
        <div style={{ padding: '20px', textAlign: 'center' }}>Loading assignments...</div>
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
        <div className="student-assignments-container">
          <h1 className="page-title">My Assignments</h1>

          {Object.keys(groupedAssignments).length === 0 ? (
            <div className="empty-state">
              <p>No assignments yet. Your instructor will assign exercises and raags here.</p>
            </div>
          ) : (
            Object.entries(groupedAssignments).map(([date, assignments]) => (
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
                          const assignmentSubmissions = submissions[classAssignment.id]?.filter(
                            s => s.assignmentId === assignment.id
                          ) || [];
                          
                          const accompanimentLabel = (() => {
                            const acc = (assignment as any).accompanimentType as AccompanimentType | undefined;
                            if (acc === 'tabla') return 'Tabla';
                            if (acc === 'metronome') return 'Metronome';
                            if (acc === 'none') return 'None';
                            return undefined;
                          })();

                          return (
                            <div key={assignment.id} className="assignment-item">
                              <div className="assignment-item-header">
                                <div className="assignment-info">
                                  <span className="assignment-type-badge">
                                    {assignment.type === 'raag'
                                      ? 'Raag'
                                      : assignment.type === 'song'
                                      ? 'Song'
                                      : 'Exercise'}
                                  </span>
                                  <span className="assignment-title">{assignment.title}</span>
                                </div>
                              </div>
                              
                              {assignment.description && (
                                <p className="assignment-description">{assignment.description}</p>
                              )}

                              {(assignment as any).bpm || (assignment as any).repetitions || accompanimentLabel ? (
                                <div className="assignment-meta-row">
                                  {(assignment as any).bpm && (
                                    <span className="assignment-meta-chip">
                                      {Array.isArray((assignment as any).bpm)
                                        ? `BPM ${(assignment as any).bpm.join(', ')}`
                                        : `BPM ${(assignment as any).bpm}`}
                                    </span>
                                  )}
                                  {(assignment as any).repetitions && (
                                    <span className="assignment-meta-chip">
                                      {(assignment as any).repetitions} reps
                                    </span>
                                  )}
                                  {accompanimentLabel && (
                                    <span className="assignment-meta-chip">{accompanimentLabel}</span>
                                  )}
                                </div>
                              ) : null}

                              <div className="assignment-actions">
                                <button
                                  className="record-btn"
                                  onClick={() => handleRecordClick(assignment.id, classAssignment.id)}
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
        </div>
      </main>

      {showVideoUpload && recordingAssignmentId && recordingClassAssignmentId && (
        <RecordingModal
          isOpen={showVideoUpload}
          onComplete={(url, type) => handleUploadComplete(url, type)}
          onCancel={() => {
            setShowVideoUpload(false);
            setRecordingAssignmentId(null);
            setRecordingClassAssignmentId(null);
          }}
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

export default StudentAssignments;

