import React, { useEffect, useState } from 'react';
import { MdShare, MdCheck } from 'react-icons/md';
import { fetchUserData } from '../services/userService';
import type { InstructorUser } from '../types/user';
import { syncItemShareWithInstructors, type ShareItemType } from '../services/shareService';
import SkeletonLoader from './SkeletonLoader';
import './ShareWithStudentsModal.css';

interface ShareWithInstructorModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  itemType: ShareItemType;
  itemId: string;
  itemTitle: string;
  instructorIds?: string[];
}

const ShareWithInstructorModal: React.FC<ShareWithInstructorModalProps> = ({
  isOpen,
  onClose,
  studentId,
  itemType,
  itemId,
  itemTitle,
  instructorIds = []
}) => {
  const [instructors, setInstructors] = useState<Array<InstructorUser & { firebaseUid: string }>>([]);
  const [sharedInstructorIds, setSharedInstructorIds] = useState<string[]>([]);
  const [selectedInstructorIds, setSelectedInstructorIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !studentId || !itemId || !instructorIds.length) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const instructorPromises = instructorIds.map(async (instructorId) => {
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
        const validInstructors = instructorResults.filter((inst): inst is InstructorUser & { firebaseUid: string } => inst !== null);
        setInstructors(validInstructors);

        const sharedIds = validInstructors
          .filter((instructor) => {
            const sharedItems: any[] = (instructor as any).sharedItemsFromStudents || [];
            return sharedItems.some(
              (item) =>
                item.itemType === itemType &&
                item.itemId === itemId &&
                item.studentId === studentId
            );
          })
          .map((instructor) => instructor.firebaseUid);

        setSharedInstructorIds(sharedIds);
        setSelectedInstructorIds(sharedIds);
      } catch (err) {
        console.error('Error loading share data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [isOpen, studentId, itemType, itemId, instructorIds]);

  const handleToggleInstructor = (instructorId: string) => {
    setSelectedInstructorIds((prev) =>
      prev.includes(instructorId) ? prev.filter((id) => id !== instructorId) : [...prev, instructorId]
    );
  };

  const handleSelectAll = () => {
    if (selectedInstructorIds.length === instructors.length) {
      setSelectedInstructorIds([]);
    } else {
      setSelectedInstructorIds(instructors.map(i => i.firebaseUid));
    }
  };

  const handleShare = async () => {
    setSaving(true);
    try {
      const allInstructorIds = instructors.map(i => i.firebaseUid);
      await syncItemShareWithInstructors(studentId, itemType, itemId, selectedInstructorIds, allInstructorIds);
      onClose();
    } catch (err) {
      console.error('Error sharing item:', err);
      alert('Failed to share. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="share-modal-backdrop" onClick={onClose}>
      <div className="share-modal-content" onClick={e => e.stopPropagation()}>
        <div className="share-modal-header">
          <div className="share-icon-wrapper">
            <MdShare className="fade-in-icon" />
          </div>
          <div className="share-header-text">
            <h2>Share with instructors</h2>
            <p>{itemTitle}</p>
          </div>
        </div>

        <div className="share-controls">
          <label className="share-control-item">
            <input
              type="checkbox"
              checked={instructors.length > 0 && selectedInstructorIds.length === instructors.length}
              onChange={handleSelectAll}
            />
            <span>Select all</span>
          </label>
        </div>

        <div className="share-student-list">
          {loading ? (
            <SkeletonLoader count={4} type="text" style={{ height: '70px', borderRadius: '16px', marginBottom: '12px' }} />
          ) : instructors.length === 0 ? (
            <div style={{ padding: '20px 0', textAlign: 'center', fontSize: '14px', color: '#777' }}>
              No linked instructors found.
            </div>
          ) : (
            instructors.map((instructor) => {
              const isSelected = selectedInstructorIds.includes(instructor.firebaseUid);

              return (
                <div
                  key={instructor.firebaseUid}
                  className={`student-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleToggleInstructor(instructor.firebaseUid)}
                >
                  <div className="student-info-list">
                    <span className="student-name-list">
                      {instructor.firstName} {instructor.lastName}
                    </span>
                    <span className="student-email">{instructor.emailAddress}</span>
                  </div>
                  <div className="student-checkbox right-side">
                    {isSelected && <MdCheck size={14} />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="share-modal-footer">
          <button className="cancel-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            className="done-btn"
            onClick={handleShare}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ShareWithInstructorModal;
