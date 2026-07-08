import { useState, useEffect } from 'react';
import { fetchAllStudents } from '../services/userService';
import { linkStudentToInstructor } from '../services/moduleService';
import type { StudentUser } from '../types/user';
import './StudentLinkManager.css';
import './Library.css';

interface StudentLinkManagerProps {
  instructorId: string;
  onLinkSuccess?: () => void;
}

const StudentLinkManager = ({ instructorId, onLinkSuccess }: StudentLinkManagerProps) => {
  const [students, setStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [linkingStudentId, setLinkingStudentId] = useState<string | null>(null);

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const allStudents = await fetchAllStudents();
        setStudents(allStudents as any);
      } catch (err) {
        console.error('Error loading students:', err);
      } finally {
        setLoading(false);
      }
    };

    loadStudents();
  }, []);

  const handleLinkStudent = async (studentFirebaseUid: string) => {
    setLinkingStudentId(studentFirebaseUid);
    
    try {
      await linkStudentToInstructor(studentFirebaseUid, instructorId);
      alert('Student linked successfully!');
      if (onLinkSuccess) {
        onLinkSuccess();
      }
    } catch (err) {
      console.error('Error linking student:', err);
      alert('Failed to link student. Please try again.');
    } finally {
      setLinkingStudentId(null);
    }
  };

  if (loading) {
    return (
      <div className="student-link-manager">
        <div className="loading-message">Loading students...</div>
      </div>
    );
  }

  return (
    <div className="student-link-manager">
      <h3 style={{ marginTop: '16px', marginBottom: '12px', fontSize: '18px', fontWeight: 600 }}>
        Link Students to Your Account
      </h3>
      {/* <p style={{ fontSize: '14px', color: '#666', marginBottom: '16px' }}>
        Search and link existing student accounts to your instructor profile.
      </p> */}

      {/* {error && (
        <div className="error-message" style={{ marginBottom: '12px', padding: '8px', background: '#fee', color: '#c33', borderRadius: '4px' }}>
          {error}
        </div>
      )} */}

      {/* <div className="search-container" style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="Search by name, email, or user ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 12px',
            border: '1px solid #ddd',
            borderRadius: '8px',
            fontSize: '14px'
          }}
        />
      </div> */}

      <div className="students-list" style={{ maxHeight: '300px', overflowY: 'auto' }}>
        {students.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#999', padding: '20px' }}>
            No students available.
          </p>
        ) : (
          students.map((student) => {
            const isAlreadyLinked = student.instructorIds?.includes(instructorId) || false;
            
            return (
              <div
                key={student.firebaseUid}
                className="student-item"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px',
                  border: '1px solid #e0e0e0',
                  borderRadius: '8px',
                  marginBottom: '8px',
                  background: isAlreadyLinked ? '#f0f8f0' : '#fff'
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, marginBottom: '4px' }}>
                    {student.firstName} {student.lastName}
                  </div>
                  <div style={{ fontSize: '12px', color: '#666' }}>
                    {student.emailAddress}
                  </div>
                  {/* <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                    Firebase UID: {student.firebaseUid}
                  </div> */}
                </div>
                <button
                  onClick={() => handleLinkStudent(student.firebaseUid)}
                  disabled={isAlreadyLinked || linkingStudentId === student.firebaseUid}
                  style={{
                    padding: '6px 12px',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: isAlreadyLinked || linkingStudentId === student.firebaseUid ? 'not-allowed' : 'pointer',
                    background: isAlreadyLinked ? '#4caf50' : linkingStudentId === student.firebaseUid ? '#ccc' : '#646cff',
                    color: 'white',
                    opacity: isAlreadyLinked || linkingStudentId === student.firebaseUid ? 0.6 : 1
                  }}
                >
                  {isAlreadyLinked
                    ? 'Linked'
                    : linkingStudentId === student.firebaseUid
                    ? 'Linking...'
                    : 'Link Student'}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default StudentLinkManager;

