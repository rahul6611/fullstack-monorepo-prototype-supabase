import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdCheck, MdPersonAdd } from 'react-icons/md';
import { getInstructorStudents, assignModuleToStudent, removeModuleFromStudent } from '../services/moduleService';
import type { StudentUser } from '../types/user';
import SkeletonLoader from './SkeletonLoader';
import './ShareWithStudentsModal.css';

interface AssignModuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  instructorId: string;
  moduleId: string;
  moduleTitle: string;
}

const AssignModuleModal: React.FC<AssignModuleModalProps> = ({
  isOpen,
  onClose,
  instructorId,
  moduleId,
  moduleTitle
}) => {
  const { t } = useTranslation();
  const [students, setStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [initialSelectedIds, setInitialSelectedIds] = useState<string[]>([]);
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
    if (!isOpen || !instructorId || !moduleId) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const studentsResult = await getInstructorStudents(instructorId);
        setStudents(studentsResult);

        const assignedIds = studentsResult
          .filter((student) => {
            const assignedModules = student.assignedModules || [];
            return assignedModules.includes(moduleId);
          })
          .map((student) => student.firebaseUid);

        setInitialSelectedIds(assignedIds);
        setSelectedStudentIds(assignedIds);
      } catch (err) {
        console.error('Error loading assignment data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [isOpen, instructorId, moduleId]);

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
      // Find students to assign
      const toAssign = selectedStudentIds.filter(id => !initialSelectedIds.includes(id));
      // Find students to unassign
      const toRemove = initialSelectedIds.filter(id => !selectedStudentIds.includes(id));

      const assignPromises = toAssign.map(id => assignModuleToStudent(id, moduleId, instructorId));
      const removePromises = toRemove.map(id => removeModuleFromStudent(id, moduleId, instructorId));

      await Promise.all([...assignPromises, ...removePromises]);
      onClose();
    } catch (err) {
      console.error('Error saving assignments:', err);
      alert('Failed to save assignments');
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
          <div className="share-icon-wrapper" style={{ background: '#4c1d95' }}>
            <MdPersonAdd className="fade-in-icon" style={{ color: '#fff' }} />
          </div>
          <div className="share-header-text">
            <h2>Assign to Students</h2>
            <p>{moduleTitle}</p>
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
            onClick={handleSave}
            disabled={saving}
            style={{ background: '#4c1d95' }}
          >
            {saving ? t('profile.saving') : t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AssignModuleModal;
