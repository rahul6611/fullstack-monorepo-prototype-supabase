import { useState, useEffect } from 'react';
import { MdClose, MdSearch } from 'react-icons/md';
import { individualKhyalNotationExercises } from '../utils/khyalNotationExercises';
import { individualExercises } from '../utils/individualExercises';
import { getAllRaags, type RaagData } from '../services/raagService';
import {
  getClassAssignmentsByStudent,
  createClassAssignment,
  addAssignmentToClass,
} from '../services/assignmentService';
import { classesData } from '../utils/classesData';
import type { AssignmentType } from '../types/assignment';
import './AddAssignmentModal.css';

interface AddAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  instructorId: string;
  classDate: string;
  onAssignmentAdded: () => void;
}

const AddAssignmentModal: React.FC<AddAssignmentModalProps> = ({
  isOpen,
  onClose,
  studentId,
  instructorId,
  classDate,
  onAssignmentAdded,
}) => {
  const [assignmentType, setAssignmentType] = useState<AssignmentType>('exercise');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<{ id: string; title: string; description?: string; type: AssignmentType } | null>(null);
  const [saving, setSaving] = useState(false);
  const [firebaseRaags, setFirebaseRaags] = useState<RaagData[]>([]);
  const [loadingRaags, setLoadingRaags] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const loadRaags = async () => {
        setLoadingRaags(true);
        try {
          const raags = await getAllRaags();
          setFirebaseRaags(raags);
        } catch (error) {
          console.error('Error loading raags:', error);
        } finally {
          setLoadingRaags(false);
        }
      };
      loadRaags();
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!selectedItem) {
      alert('Please select an exercise or raag');
      return;
    }

    setSaving(true);
    try {
      let classAssignments = await getClassAssignmentsByStudent(studentId);
      let classAssignment = classAssignments.find(a => a.classDate === classDate);

      if (!classAssignment) {
        const classItem = classesData.find(c => c.date === classDate) || classesData[0];
        const classAssignmentId = await createClassAssignment(
          studentId,
          instructorId,
          classItem.id,
          classDate,
          classItem.time
        );
        classAssignments = await getClassAssignmentsByStudent(studentId);
        classAssignment = classAssignments.find(a => a.id === classAssignmentId);
      }

      if (!classAssignment) {
        throw new Error('Failed to create or find class assignment');
      }

      await addAssignmentToClass(classAssignment.id, {
        type: selectedItem.type,
        itemId: selectedItem.id,
        title: selectedItem.title,
        description: selectedItem.description,
        assignedBy: instructorId,
      });

      onAssignmentAdded();
      onClose();
      setSelectedItem(null);
      setSearchQuery('');
    } catch (error) {
      console.error('Error adding assignment:', error);
      alert('Failed to add assignment. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const getFilteredItems = () => {
    const query = searchQuery.toLowerCase().trim();
    
    if (assignmentType === 'exercise') {
      const staticExercises = Object.entries(individualKhyalNotationExercises)
        .filter(([, exercise]) => !exercise.isRaag)
        .map(([id, exercise]) => ({
          id,
          title: exercise.title,
          description: exercise.description,
          type: 'exercise' as AssignmentType,
          source: 'static' as const,
        }));

      const legacyExercises = individualExercises.map(ex => ({
        id: ex.individualExerciseId,
        title: ex.individualExerciseLabel,
        description: ex.raagData?.description || ex.songData?.description || ex.articleData?.description,
        type: 'exercise' as AssignmentType,
        source: 'legacy' as const,
      }));

      const allExercises = [...staticExercises, ...legacyExercises];
      
      return allExercises.filter(item =>
        item.title.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query)
      );
    } else {
      // Raags
      const staticRaags = Object.entries(individualKhyalNotationExercises)
        .filter(([, exercise]) => exercise.isRaag === true)
        .map(([id, exercise]) => ({
          id,
          title: exercise.title,
          description: exercise.description,
          type: 'raag' as AssignmentType,
          source: 'static' as const,
        }));

      const firebaseRaagsList = firebaseRaags.map(raag => ({
        id: raag.id,
        title: raag.name,
        description: raag.description,
        type: 'raag' as AssignmentType,
        source: 'firebase' as const,
      }));

      const allRaags = [...staticRaags, ...firebaseRaagsList];
      
      return allRaags.filter(item =>
        item.title.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query)
      );
    }
  };

  const filteredItems = getFilteredItems();

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add Assignment</h2>
          <button className="close-button" onClick={onClose}>
            <MdClose />
          </button>
        </div>

        <div className="modal-body">
          <div className="assignment-type-selector">
            <button
              className={`type-btn ${assignmentType === 'exercise' ? 'active' : ''}`}
              onClick={() => {
                setAssignmentType('exercise');
                setSelectedItem(null);
                setSearchQuery('');
              }}
            >
              Exercises
            </button>
            <button
              className={`type-btn ${assignmentType === 'raag' ? 'active' : ''}`}
              onClick={() => {
                setAssignmentType('raag');
                setSelectedItem(null);
                setSearchQuery('');
              }}
            >
              Raags
            </button>
          </div>

          <div className="search-box">
            <MdSearch className="search-icon" />
            <input
              type="text"
              placeholder={`Search ${assignmentType === 'exercise' ? 'exercises' : 'raags'}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>

          <div className="items-list">
            {loadingRaags && assignmentType === 'raag' ? (
              <div className="loading-state">Loading raags...</div>
            ) : filteredItems.length === 0 ? (
              <div className="empty-state">No {assignmentType === 'exercise' ? 'exercises' : 'raags'} found</div>
            ) : (
              filteredItems.map((item) => (
                <div
                  key={`${(item as any).source || 'item'}-${item.id}`}
                  className={`item-card ${selectedItem?.id === item.id ? 'selected' : ''}`}
                  onClick={() => setSelectedItem(item)}
                >
                  <div className="item-title">{item.title}</div>
                  {item.description && (
                    <div className="item-description">{item.description}</div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="cancel-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            className="submit-button"
            onClick={handleSubmit}
            disabled={!selectedItem || saving}
          >
            {saving ? 'Adding...' : 'Add Assignment'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddAssignmentModal;

