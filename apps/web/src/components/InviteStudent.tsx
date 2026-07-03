import { useState } from 'react';
import { createStudentInvitation } from '../services/invitationService';
import './InviteStudent.css';

interface InviteStudentProps {
  instructorId: string;
  instructorEmail: string;
  instructorName: string;
  onInviteSent?: () => void;
}

const InviteStudent = ({ instructorId, instructorEmail, instructorName, onInviteSent }: InviteStudentProps) => {
  const [studentEmail, setStudentEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [sentToEmail, setSentToEmail] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!studentEmail || !studentEmail.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);

    try {
      await createStudentInvitation(
        instructorId,
        instructorEmail,
        instructorName,
        studentEmail
      );

  
      setSuccess(true);
      setEmailSent(true);
      setSentToEmail(studentEmail);

      setStudentEmail('');

      if (onInviteSent) {
        onInviteSent();
      }
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message || 'Failed to create invitation');
      } else {
        setError('Failed to create invitation');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="invite-student-container">
      <div className="invite-student-card">
        <h3 style={{ marginBottom: '16px', fontSize: '18px', fontWeight: 600 }}>
          Invite Student by Email
        </h3>

        {error && (
          <div className="error-message" style={{
            marginBottom: '12px',
            padding: '8px 12px',
            background: '#fee',
            color: '#c33',
            borderRadius: '4px',
            fontSize: '14px'
          }}>
            {error}
          </div>
        )}

        {success && (
          <div className="success-message">
            <p style={{ margin: '0 0 8px 0', fontWeight: 500 }}>
              {emailSent
                ? '✓ Invitation email sent successfully!'
                : 'Invitation created successfully!'}
            </p>
            {emailSent && (
              <p style={{ margin: '8px 0 0 0', fontSize: '12px' }}>
                ✓ Invitation email has been sent to <strong>{sentToEmail}</strong> via Firebase Auth.
                The student should receive it shortly (check spam folder if not in inbox).
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="studentEmail" style={{
              display: 'block',
              marginBottom: '6px',
              fontSize: '14px',
              fontWeight: 500
            }}>
              Student Email Address
            </label>
            <input
              id="studentEmail"
              type="email"
              value={studentEmail}
              onChange={(e) => setStudentEmail(e.target.value)}
              placeholder="student@example.com"
              required
              disabled={loading}
              style={{
                width: '100%',
                padding: '10px 12px',
                border: '1px solid #ddd',
                borderRadius: '6px',
                fontSize: '14px',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '10px',
              marginTop: '12px',
              border: 'none',
              borderRadius: '6px',
              background: loading ? '#ccc' : '#646cff',
              color: 'white',
              fontSize: '14px',
              fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Sending Invitation...' : 'Send Invitation'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default InviteStudent;

