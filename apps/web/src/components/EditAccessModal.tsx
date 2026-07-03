import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiEdit2 } from 'react-icons/fi';
import { MdCheck } from 'react-icons/md';
import { getInstructorStudents } from '../services/moduleService';
import type { StudentUser } from '../types/user';
import {
  syncExerciseCollectionEditAccess,
  syncGatBandishEditAccess,
  type ShareItemType
} from '../services/shareService';
import SkeletonLoader from './SkeletonLoader';
import './ShareWithStudentsModal.css';

interface EditAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  instructorId: string;
  itemType: ShareItemType;
  itemId: string;
  itemTitle: string;
  gatBandishId?: string;
}

const EditAccessModal: React.FC<EditAccessModalProps> = ({
  isOpen,
  onClose,
  instructorId,
  itemType,
  itemId,
  gatBandishId,
  itemTitle
}) => {
  const { t } = useTranslation();
  const [students, setStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [hasAccessStudentIds, setHasAccessStudentIds] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addToClass, setAddToClass] = useState(true);

  const isExerciseCollectionAccess = itemType === 'exerciseCollection';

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
    if (!isExerciseCollectionAccess && !gatBandishId) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const studentsResult = await getInstructorStudents(instructorId);
        setStudents(studentsResult);

        const withAccess = studentsResult
          .filter((student) => {
            const sharedItems: any[] = (student as any).sharedItems || [];
            return sharedItems.some((item: any) => {
              if (item.itemId !== itemId || item.instructorId !== instructorId) {
                return false;
              }

              if (isExerciseCollectionAccess) {
                return item.itemType === 'exerciseCollection' && item.hasEditAccess === true;
              }

              return (
                (item.itemType === itemType ||
                  (itemType !== 'raag' && item.itemType === 'raag')) &&
                (item.editAccessGatBandishIds || []).includes(gatBandishId)
              );
            });
          })
          .map((s) => s.firebaseUid);

        setHasAccessStudentIds(withAccess);
        setSelectedStudentIds(withAccess);
      } catch (err) {
        console.error('Error loading edit access data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [isOpen, instructorId, itemType, itemId, gatBandishId, isExerciseCollectionAccess]);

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

  const handleSave = async () => {
    setSaving(true);
    try {
      const allStudentIds = students.map(s => s.firebaseUid);
      if (isExerciseCollectionAccess) {
        await syncExerciseCollectionEditAccess(
          instructorId,
          itemId,
          selectedStudentIds,
          allStudentIds
        );
      } else if (gatBandishId) {
        await syncGatBandishEditAccess(
          instructorId,
          itemType,
          itemId,
          gatBandishId,
          selectedStudentIds,
          allStudentIds
        );
      }
      onClose();
    } catch (err) {
      console.error('Error granting edit access:', err);
      alert(t('share.failedToUpdateAccess'));
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) {
    return null;
  }



  return (
    <div className="share-modal-backdrop" onClick={onClose}>
      <div className="share-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="share-modal-header">
          <div className="share-icon-wrapper">
            <FiEdit2 className="fade-in-icon" size={24} />
          </div>
          <div className="share-header-text">
            <h2>{t('raagDetail.editAccess')}</h2>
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
            <SkeletonLoader
              count={4}
              type="text"
              style={{ height: '70px', borderRadius: '16px', marginBottom: '12px' }}
            />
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
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? t('profile.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditAccessModal;
