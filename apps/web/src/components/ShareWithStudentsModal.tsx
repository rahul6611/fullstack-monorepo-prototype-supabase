import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdShare, MdCheck } from 'react-icons/md';
import { getInstructorStudents } from '../services/moduleService';
import type { StudentUser } from '../types/user';
import { syncItemShareWithStudents, type ShareItemType } from '../services/shareService';
import SkeletonLoader from './SkeletonLoader';
import './ShareWithStudentsModal.css';

interface ShareWithStudentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  instructorId: string;
  itemType: ShareItemType;
  itemId: string;
  itemTitle: string;
}

const ShareWithStudentsModal: React.FC<ShareWithStudentsModalProps> = ({
  isOpen,
  onClose,
  instructorId,
  itemType,
  itemId,
  itemTitle
}) => {
  const { t } = useTranslation();
  const [students, setStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [sharedStudentIds, setSharedStudentIds] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addToClass, setAddToClass] = useState(true);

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
    if (!isOpen || !instructorId || !itemId) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const studentsResult = await getInstructorStudents(instructorId);
        setStudents(studentsResult);

        const sharedIds = studentsResult
          .filter((student) => {
            const sharedItems: any[] = (student as any).sharedItems || [];
            return sharedItems.some(
              (item) =>
                item.itemType === itemType &&
                item.itemId === itemId &&
                item.instructorId === instructorId
            );
          })
          .map((student) => student.firebaseUid);

        setSharedStudentIds(sharedIds);
        setSelectedStudentIds(sharedIds);
      } catch (err) {
        console.error('Error loading share data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [isOpen, instructorId, itemType, itemId]);

  const handleToggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSelectAll = () => {
    if (selectedStudentIds.length === students.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(students.map(s => s.firebaseUid));
    }
  };

  const handleShare = async () => {
    setSaving(true);
    try {
      const allStudentIds = students.map(s => s.firebaseUid);
      await syncItemShareWithStudents(instructorId, itemType, itemId, selectedStudentIds, allStudentIds);
      onClose();
    } catch (err) {
      console.error('Error sharing item:', err);
      alert(t('share.failedToShare'));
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
            <h2>{t('share.shareWithStudents')}</h2>
            <p>{itemTitle}</p>
          </div>
        </div>

        <div className="share-controls">
          <label className="share-control-item">
            <input
              type="checkbox"
              checked={students.length > 0 && selectedStudentIds.length === students.length}
              onChange={handleSelectAll}
            />
            <span>{t('share.selectAll')}</span>
          </label>
          <label className="share-control-item">
            <input
              type="checkbox"
              checked={addToClass}
              onChange={(e) => setAddToClass(e.target.checked)}
            />
            <span>{t('share.addToCurrentClass')}</span>
          </label>
        </div>

        <div className="share-student-list">
          {loading ? (
            <SkeletonLoader count={4} type="text" style={{ height: '70px', borderRadius: '16px', marginBottom: '12px' }} />
          ) : students.length === 0 ? (
            <div style={{ padding: '20px 0', textAlign: 'center', fontSize: '14px', color: '#777' }}>
              {t('share.noLinkedStudentsFound')}
            </div>
          ) : (
            students.map((student) => {
              const isSelected = selectedStudentIds.includes(student.firebaseUid);

              return (
                <div
                  key={student.firebaseUid}
                  className={`student-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleToggleStudent(student.firebaseUid)}
                >
                  <div className="student-info-list">
                    <span className="student-name-list">
                      {student.firstName} {student.lastName}
                    </span>
                    <span className="student-email">{student.emailAddress}</span>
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
            {t('common.cancel')}
          </button>
          <button
            className="done-btn"
            onClick={handleShare}
            disabled={saving}
          >
            {saving ? t('profile.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ShareWithStudentsModal;


