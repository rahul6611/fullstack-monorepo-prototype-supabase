import { useState, useEffect, useCallback } from 'react';
import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { ROUTES } from '../utils/routes';
import { fetchUserData } from '../services/userService';
import { getInstructorStudents } from '../services/moduleService';
import type { StudentUser } from '../types/user';
import { MdPeople, MdAdd, MdChevronLeft, MdChevronRight, MdMoreVert, MdSchool, MdCalendarToday, MdRateReview, MdEvent, MdFiberManualRecord } from 'react-icons/md';
import WeeklyPracticePlanModal, { type PracticePart, type PracticeExercise, type PracticeContentType, type PracticeAccompaniment, PRACTICE_PLAN_PART_COLORS } from './WeeklyPracticePlanModal';
import { createClassAssignment, getClassAssignmentsByStudent, addAssignmentToClass, removeAssignmentsFromClass, deleteClassAssignment, updateClassAssignmentPartMinutes, duplicatePracticePlan, updateClassAssignmentDate, createAssignmentSubmission, getSubmissionsByStudent } from '../services/assignmentService';
import type { ClassAssignment, AssignmentItem } from '../types/assignment';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import PracticeTrackModal from './PracticeTrackModal';
import './StudentAssignments.css';

type StudentsTab = 'Students' | 'Classes' | 'Review' | 'Schedule';

const getTabFromPath = (pathname: string): StudentsTab => {
  if (pathname === ROUTES.STUDENTS_CLASSES) return 'Classes';
  if (pathname === ROUTES.STUDENTS_REVIEW) return 'Review';
  if (pathname === ROUTES.STUDENTS_SCHEDULE) return 'Schedule';
  return 'Students';
};

const getPathForTab = (tab: StudentsTab): string => {
  switch (tab) {
    case 'Classes': return ROUTES.STUDENTS_CLASSES;
    case 'Review': return ROUTES.STUDENTS_REVIEW;
    case 'Schedule': return ROUTES.STUDENTS_SCHEDULE;
    default: return ROUTES.STUDENTS;
  }
};

const StudentsNew = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const activeTab: StudentsTab = getTabFromPath(location.pathname);
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const [students, setStudents] = useState<Array<StudentUser & { firebaseUid: string }>>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [classAssignments, setClassAssignments] = useState<ClassAssignment[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const DATES_PER_PAGE = 3;
  const [classesPage, setClassesPage] = useState(0);
  const [cardPartMinutes, setCardPartMinutes] = useState<Record<string, number[]>>({});
  const [savingPartMinutesId, setSavingPartMinutesId] = useState<string | null>(null);
  const [openClassMenuId, setOpenClassMenuId] = useState<string | null>(null);
  const [editingClassAssignment, setEditingClassAssignment] = useState<ClassAssignment | null>(null);
  const [editingInitialParts, setEditingInitialParts] = useState<PracticePart[] | null>(null);
  const [savingPracticePlan, setSavingPracticePlan] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ isOpen: boolean; classAssignmentId: string | null }>({ isOpen: false, classAssignmentId: null });
  const [duplicatingClassId, setDuplicatingClassId] = useState<string | null>(null);
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [trackingAssignment, setTrackingAssignment] = useState<AssignmentItem | null>(null);
  const [trackingClassAssignmentId, setTrackingClassAssignmentId] = useState<string>('');
  const [trackingPlanInstructorId, setTrackingPlanInstructorId] = useState<string>('');
  const [practiceTracking, setPracticeTracking] = useState<Record<string, { count: number; minutes: number }>>({});
  const [practiceSubmissions, setPracticeSubmissions] = useState<Record<string, any[]>>({});
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!openClassMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.class-card-menu-wrapper') || target?.closest('.class-card-menu')) {
        return;
      }
      setOpenClassMenuId(null);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openClassMenuId]);

  useEffect(() => {
    if (!currentUser) return;

    const loadData = async () => {
      try {
        setLoading(true);
        const data = await fetchUserData(currentUser.uid);
        setUserData(data);

        let studentList: Array<StudentUser & { firebaseUid: string }> = [];

        const accountType = (data as any)?.accountType || (data as any)?.account_type;
        const instructorIds = (data as any)?.instructorIds || (data as any)?.instructor_ids;

        if (accountType === 'Instructor') {
          studentList = (await getInstructorStudents(currentUser.uid)) as any;
        } else if (accountType === 'Student' && instructorIds) {
          for (const instructorId of instructorIds) {
            const list = await getInstructorStudents(instructorId);
            studentList.push(...(list as any));
          }
          studentList = Array.from(
            new Map(studentList.map((s) => [s.firebaseUid, s])).values()
          );
        }

        studentList.sort((a, b) =>
          `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
        );
        setStudents(studentList);
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentUser]);

  const loadAssignmentsForStudent = useCallback(
    async (studentId: string) => {
      if (!currentUser || !studentId) {
        setClassAssignments([]);
        return;
      }

      const instructorFilter = undefined;

      try {
        setLoadingAssignments(true);
        const assignments = await getClassAssignmentsByStudent(studentId, instructorFilter);
        setClassAssignments(assignments as any);

        const submissions = await getSubmissionsByStudent(studentId, instructorFilter);
        const trackingMap: Record<string, { count: number; minutes: number }> = {};
        const submissionsMap: Record<string, any[]> = {};
        
        for (const sub of submissions) {
          const classAssignment = assignments.find(a => a.id === sub.classAssignmentId);
          const trackKey = `${sub.classAssignmentId}_${sub.assignmentId}`;
          
          if (!submissionsMap[trackKey]) {
            submissionsMap[trackKey] = [];
          }
          submissionsMap[trackKey].push(sub);

          if (classAssignment) {
            const assignmentItem = classAssignment.assignments.find(a => a.id === sub.assignmentId);
            const assignmentMinutes = (assignmentItem as any)?.minutes || 0;
            const count = sub.practiceCount ?? 1;
            
            if (!trackingMap[trackKey]) {
              trackingMap[trackKey] = { count: 0, minutes: 0 };
            }
            trackingMap[trackKey].count += count;
            trackingMap[trackKey].minutes += count * assignmentMinutes;
          }
        }
        setPracticeTracking(trackingMap);
        setPracticeSubmissions(submissionsMap);
      } catch (error) {
        console.error('Error loading assignments or submissions for student:', error);
      } finally {
        setLoadingAssignments(false);
      }
    },
    [currentUser, userData?.accountType],
  );

  const handleStudentSelect = (studentId: string) => {
    setSelectedStudentId(studentId);
  };

  useEffect(() => {
    const accountType = userData?.accountType;
    if (!currentUser) return;

    if (accountType === 'Instructor') {
      if (selectedStudentId) {
        void loadAssignmentsForStudent(selectedStudentId);
      } else {
        setClassAssignments([]);
      }
    } else if (accountType === 'Student' && location.pathname === ROUTES.STUDENTS_CLASSES) {
      void loadAssignmentsForStudent(currentUser.uid);
    } else {
      setClassAssignments([]);
    }
  }, [selectedStudentId, userData?.accountType, loadAssignmentsForStudent, currentUser, location.pathname]);

  const handleAssignClass = () => {
    if (isInstructorView && selectedStudentId) {
      setEditingClassAssignment(null);
      setEditingInitialParts(null);
      setIsModalOpen(true);
    }
    if (isStudentClassesTab && !isInstructorView && currentUser) {
      setEditingClassAssignment(null);
      setEditingInitialParts(null);
      setIsModalOpen(true);
    }
  };

  const handleTrackClick = (assignment: AssignmentItem, classAssignmentId: string) => {
    const ca = classAssignments.find((c) => c.id === classAssignmentId);
    setTrackingAssignment(assignment);
    setTrackingClassAssignmentId(classAssignmentId);
    setTrackingPlanInstructorId(ca?.instructorId || '');
    setTrackingModalOpen(true);
  };

  const handleTrackSave = async (data: {
    assignmentId: string;
    classAssignmentId: string;
    mediaUrl: string;
    mediaType: 'video' | 'audio';
    practiceCount: number;
  }) => {
    if (!currentUser) return;
    try {
      const classAssignment = classAssignments.find((a) => a.id === data.classAssignmentId);
      if (!classAssignment) return;

      const fileName = data.mediaUrl ? `practice_${data.mediaType}_${Date.now()}.webm` : '';
      await createAssignmentSubmission(
        data.assignmentId,
        data.classAssignmentId,
        currentUser.uid,
        classAssignment.instructorId,
        data.mediaUrl,
        data.mediaType,
        fileName,
        0,
        data.practiceCount
      );

      const assignment = classAssignment.assignments.find((a) => a.id === data.assignmentId);
      const assignmentMinutes = (assignment as any)?.minutes || 0;
      const trackKey = `${data.classAssignmentId}_${data.assignmentId}`;
      setPracticeTracking((prev) => {
        const existing = prev[trackKey] || { count: 0, minutes: 0 };
        return {
          ...prev,
          [trackKey]: {
            count: existing.count + data.practiceCount,
            minutes: existing.minutes + assignmentMinutes * data.practiceCount,
          },
        };
      });

      void loadAssignmentsForStudent(effectiveStudentId);

      setTrackingModalOpen(false);
      setTrackingAssignment(null);
      setTrackingClassAssignmentId('');
    } catch (error) {
      console.error('Error saving practice tracking:', error);
      alert('Failed to save practice. Please try again.');
    }
  };

  const isInstructorView = userData?.accountType === 'Instructor';
  const isStudentClassesTab = userData?.accountType === 'Student' && location.pathname === ROUTES.STUDENTS_CLASSES;
  const effectiveStudentId = isInstructorView ? selectedStudentId : currentUser?.uid || '';

  const formatDateLabel = (dateString: string) => {
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  };

  const sortedClasses = [...classAssignments].sort((a, b) => {
    const dA = new Date(a.classDate).getTime();
    const dB = new Date(b.classDate).getTime();
    return dB - dA;
  });

  const classesByDate = new Map<string, ClassAssignment[]>();
  for (const ca of sortedClasses) {
    const date = ca.classDate;
    if (!classesByDate.has(date)) classesByDate.set(date, []);
    classesByDate.get(date)!.push(ca);
  }
  const sortedDates = Array.from(classesByDate.keys()).sort(
    (a, b) => new Date(b).getTime() - new Date(a).getTime(),
  );
  for (const date of sortedDates) {
    const list = classesByDate.get(date)!;
    list.sort((a, b) => {
      const tA = (a.createdAt?.toMillis?.() ?? a.createdAt?.seconds ?? 0) || 0;
      const tB = (b.createdAt?.toMillis?.() ?? b.createdAt?.seconds ?? 0) || 0;
      return tB - tA;
    });
  }

  const totalClassesPages = Math.max(1, Math.ceil(sortedDates.length / DATES_PER_PAGE));
  const currentPageDates = sortedDates.slice(
    classesPage * DATES_PER_PAGE,
    (classesPage + 1) * DATES_PER_PAGE,
  );

  const getPartMinutesForCard = (ca: ClassAssignment): number[] => {
    const stored = cardPartMinutes[ca.id];
    if (stored && stored.length > 0) return stored;
    const pm = (ca as any).partMinutes as number[] | undefined;
    if (pm && pm.length > 0) return pm;
    return [10, 20, 30];
  };

  const setPartMinutesLocal = (classAssignmentId: string, partIndex: number, value: number) => {
    const ca = classAssignments.find((c) => c.id === classAssignmentId);
    if (!ca) return;
    const current = getPartMinutesForCard(ca);
    const next = [...current];
    next[partIndex] = Math.max(1, Math.min(120, Number(value) || 1));
    setCardPartMinutes((prev) => ({ ...prev, [classAssignmentId]: next }));
  };

  const savePartMinutes = async (classAssignmentId: string) => {
    const ca = classAssignments.find((c) => c.id === classAssignmentId);
    if (!ca) return;
    const next = getPartMinutesForCard(ca);
    setSavingPartMinutesId(classAssignmentId);
    try {
      await updateClassAssignmentPartMinutes(classAssignmentId, next);
      await loadAssignmentsForStudent(effectiveStudentId || '');
      setCardPartMinutes((prev) => {
        const nextState = { ...prev };
        delete nextState[classAssignmentId];
        return nextState;
      });
    } catch (err) {
      console.error('Error updating part minutes:', err);
    } finally {
      setSavingPartMinutesId(null);
    }
  };

  return (
    <div className="students-page-wrap">

      {/* {isInstructorView && (
        <nav className="students-tabs-nav pill-tabs-nav">
          <button
            type="button"
            className={`category-tab ${activeTab === 'Students' ? 'active' : ''}`}
            onClick={() => navigate(getPathForTab('Students'))}
          >
            <MdPeople size={20} aria-hidden />
            {t('students.tabStudents')}
          </button>
          <button
            type="button"
            className={`category-tab ${activeTab === 'Classes' ? 'active' : ''}`}
            onClick={() => navigate(getPathForTab('Classes'))}
          >
            <MdSchool size={20} aria-hidden />
            {t('students.tabClasses')}
          </button>
          <button
            type="button"
            className={`category-tab ${activeTab === 'Review' ? 'active' : ''}`}
            onClick={() => navigate(getPathForTab('Review'))}
          >
            <MdRateReview size={20} aria-hidden />
            {t('students.tabReview')}
          </button>
          <button
            type="button"
            className={`category-tab ${activeTab === 'Schedule' ? 'active' : ''}`}
            onClick={() => navigate(getPathForTab('Schedule'))}
          >
            <MdEvent size={20} aria-hidden />
            {t('students.tabSchedule')}
          </button>
        </nav>
      )} */}

      <div className="students-simple-container">
        {activeTab === 'Students' && (
          <div className="students-overview-section">
            <div className="students-welcome-card">
              <div className="students-select-card">
                <label className="students-select-label">
                  {userData?.accountType === 'Student' ? t('students.classmates') : t('students.selectStudent')}
                </label>
                <div className="dropdown-simple-wrapper students-select-inline">
                  <select
                    onChange={(e) => handleStudentSelect(e.target.value)}
                    value={selectedStudentId}
                    className="students-select"
                  >
                    <option value="">{loading ? t('students.loading') : t('students.selectName')}</option>
                    {students.map((student) => (
                      <option key={student.firebaseUid} value={student.firebaseUid}>
                        {student.firstName} {student.lastName}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedStudentId && isInstructorView && (
                  <button
                    type="button"
                    onClick={handleAssignClass}
                    className="assign-class-btn students-header-assign"
                    title={t('students.assignClass')}
                  >
                    <MdAdd size={22} />
                    {t('students.assignClass')}
                  </button>
                )}
              </div>
            </div>

            {isInstructorView && (
              <div className="students-grid-section">
                <h3 className="students-grid-title">{t('students.yourStudents')}</h3>
                {loading ? (
                  <div className="students-grid students-grid-skeleton">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="student-card student-card-skeleton" />
                    ))}
                  </div>
                ) : students.length === 0 ? (
                  <div className="students-empty-state">
                    <MdPeople size={48} className="students-empty-icon" />
                    <p>{t('students.noStudentsYet')}</p>
                  </div>
                ) : (
                  <div className="students-grid">
                    {students.map((student) => (
                      <button
                        type="button"
                        key={student.firebaseUid}
                        className={`student-card ${selectedStudentId === student.firebaseUid ? 'selected' : ''}`}
                        onClick={() => handleStudentSelect(student.firebaseUid)}
                      >
                        <div className="student-card-avatar">
                          {(student.firstName?.[0] || '?').toUpperCase()}
                        </div>
                        <span className="student-card-name">
                          {student.firstName} {student.lastName}
                        </span>
                        <span className="student-card-email">{student.emailAddress}</span>
                        {student.musicSubStyleTypes && student.musicSubStyleTypes.length > 0 && (
                          <div className="student-card-styles">
                            {student.musicSubStyleTypes.map(style => (
                              <span key={style} className="student-style-tag">{style}</span>
                            ))}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {userData?.accountType === 'Student' && students.length > 0 && (
              <div className="students-classmates-grid">
                <h3 className="students-grid-title">{t('students.classmatesList')}</h3>
                <div className="students-grid">
                  {students.map((student) => (
                    <div
                      key={student.firebaseUid}
                      className="student-card student-card-static"
                    >
                      <div className="student-card-avatar">
                        {(student.firstName?.[0] || '?').toUpperCase()}
                      </div>
                      <span className="student-card-name">
                        {student.firstName} {student.lastName}
                      </span>
                      <span className="student-card-email">{student.emailAddress}</span>
                      {student.musicSubStyleTypes && student.musicSubStyleTypes.length > 0 && (
                        <div className="student-card-styles">
                          {student.musicSubStyleTypes.map(style => (
                            <span key={style} className="student-style-tag">{style}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {(activeTab === 'Classes' || isStudentClassesTab) && (
          <>
            {activeTab === 'Classes' && isInstructorView && (
              <div className="tab-context-header">
                <div className="students-top-actions">
                  <div className="dropdown-simple-wrapper">
                    <MdPeople size={20} color="#6366f1" />
                    <span className="dropdown-label">
                      {t('students.selectStudent')}
                    </span>
                    <select
                      onChange={(e) => handleStudentSelect(e.target.value)}
                      value={selectedStudentId}
                      className="students-select"
                    >
                      <option value="">{loading ? t('students.loading') : t('students.selectName')}</option>
                      {students.map((student) => (
                        <option key={student.firebaseUid} value={student.firebaseUid}>
                          {student.firstName} {student.lastName}
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedStudentId && (
                    <button
                      type="button"
                      onClick={handleAssignClass}
                      className="assign-class-btn"
                      title={t('students.assignClass')}
                    >
                      <MdAdd size={24} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {isStudentClassesTab && !isInstructorView && (
              <div className="student-classes-view">
                <div className="student-classes-header student-classes-header--minimal">
                  <button
                    type="button"
                    onClick={handleAssignClass}
                    className="student-classes-add-btn"
                    title={t('students.addPracticePlan')}
                  >
                    <MdAdd size={22} />
                    {t('students.addPracticePlan')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'Review' && (
          <div className="students-placeholder-tab">
            <MdRateReview size={64} className="students-placeholder-icon" />
            <h3>{t('students.reviewComingSoon')}</h3>
            <p>{t('students.reviewComingSoonDesc')}</p>
          </div>
        )}

        {activeTab === 'Schedule' && (
          <div className="students-placeholder-tab">
            <MdCalendarToday size={64} className="students-placeholder-icon" />
            <h3>{t('students.scheduleComingSoon')}</h3>
            <p>{t('students.scheduleComingSoonDesc')}</p>
          </div>
        )}

      {(isInstructorView || isStudentClassesTab) && (
      <WeeklyPracticePlanModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialParts={editingInitialParts}
        initialDate={editingClassAssignment?.classDate}
        totalMinutes={editingInitialParts ? editingInitialParts.reduce((sum, p) => sum + p.minutes, 0) : 60}
        mode={editingInitialParts ? 'edit' : 'add'}
        isSaving={savingPracticePlan}
        onSave={async (parts, selectedDate) => {
          if (!currentUser) {
            setIsModalOpen(false);
            return;
          }

          setSavingPracticePlan(true);
          try {
            const instructorId = currentUser.uid;
            const studentId = isInstructorView ? selectedStudentId : currentUser.uid;

            if (!studentId) {
              setIsModalOpen(false);
              return;
            }

            const targetDateIso =
              selectedDate ?? editingClassAssignment?.classDate ?? new Date().toISOString().slice(0, 10);

            let classAssignment;

            if (editingClassAssignment) {
              classAssignment = editingClassAssignment;
            } else {
              const classId = `practice_plan_${Date.now()}`;
              const classTime = 'Practice plan';
              const classAssignmentId = await createClassAssignment(
                studentId,
                instructorId,
                classId,
                targetDateIso,
                classTime,
              );
              const existingAssignments = await getClassAssignmentsByStudent(studentId, instructorId);
              classAssignment = existingAssignments.find((a) => a.id === classAssignmentId) || null;
            }

            if (!classAssignment) {
              throw new Error('Could not create class assignment for practice plan');
            }

            if (editingClassAssignment && editingClassAssignment.id === classAssignment.id) {
              const existingItems = classAssignment.assignments || [];
              if (existingItems.length > 0) {
                await removeAssignmentsFromClass(
                  classAssignment.id,
                  existingItems.map((a) => a.id),
                );
              }
            }

            for (const part of parts) {
              for (const ex of part.exercises) {
                await addAssignmentToClass(classAssignment.id, {
                  type: ex.contentType === 'song' ? 'song' : ex.contentType === 'raag' ? 'raag' : 'exercise',
                  itemId: ex.contentId,
                  title: ex.contentName,
                  assignedBy: instructorId,
                  bpm: ex.bpms,
                  repetitions: ex.repetitions,
                  accompanimentType:
                    ex.accompaniment === 'tabla'
                      ? 'tabla'
                      : ex.accompaniment === 'metronome'
                      ? 'metronome'
                      : 'none',
                  minutes: part.minutes,
                  ...(ex.parentContentId && (ex.contentType === 'raag' || ex.contentType === 'song')
                    ? { parentItemId: ex.parentContentId }
                    : {}),
                });
              }
            }

            await updateClassAssignmentPartMinutes(
              classAssignment.id,
              parts.map((p) => p.minutes),
            );

            if (editingClassAssignment && selectedDate && selectedDate !== editingClassAssignment.classDate) {
              await updateClassAssignmentDate(classAssignment.id, selectedDate);
            }

            await loadAssignmentsForStudent(studentId);
          } catch (error) {
            console.error('Error saving weekly practice plan:', error);
            alert(t('students.failedToSavePracticePlan'));
          } finally {
            setSavingPracticePlan(false);
            setIsModalOpen(false);
            setEditingClassAssignment(null);
          }
        }}
        weekDescription={
          isInstructorView
            ? t('students.settingPlanFor', { name: students.find(s => s.firebaseUid === selectedStudentId)?.firstName || t('auth.student') })
            : t('students.setWhatYouWillPractice')
        }
      />
      )}

      {(activeTab === 'Classes' || isStudentClassesTab) && (
      <div style={{ width: '100%' }}>
        {effectiveStudentId && (
          <>
            {loadingAssignments ? (
              <div className="class-assignment-card" aria-hidden="true">
                <div className="assignment-header skeleton-line" />
                <div className="assignment-item skeleton-card">
                  <div className="assignment-item-header">
                    <div className="assignment-info">
                      <span className="assignment-type-badge skeleton-pill" />
                      <span className="assignment-title skeleton-line" />
                    </div>
                  </div>
                  <div className="assignment-meta-row">
                    <span className="assignment-meta-chip skeleton-pill" />
                    <span className="assignment-meta-chip skeleton-pill" />
                    <span className="assignment-meta-chip skeleton-pill" />
                  </div>
                </div>
              </div>
            ) : classAssignments.length === 0 ? (
              <div className="classes-empty-state">
                <h3 className="classes-empty-title" style={{ margin: 0 }}>
                  {isInstructorView
                    ? (selectedStudentId ? t('students.noAssignmentsForStudent') : t('students.selectStudentToViewPlans'))
                    : t('students.noPlansYetStudent')}
                </h3>
              </div>
            ) : (
              <>
                <div className="classes-list classes-grid-3">
                  {currentPageDates.map((date) => (
                    <div key={date} className="date-section date-column">
                      <div className="date-header">
                        <div className="date-title-group">
                          <span className="calendar-icon">📅</span>
                          <span className="date-title-main">
                            {formatDateLabel(date)}
                          </span>
                          {(() => {
                            const dateObj = new Date(date).toDateString();
                            const todayObj = new Date().toDateString();
                            const yesterdayDate = new Date();
                            yesterdayDate.setDate(yesterdayDate.getDate() - 1);
                            const yesterdayObj = yesterdayDate.toDateString();

                            if (dateObj === todayObj) {
                              return <span className="date-today-badge">{t('students.today')}</span>;
                            } else if (dateObj === yesterdayObj) {
                              return <span className="date-yesterday-badge">{t('students.yesterday')}</span>;
                            }
                            return null;
                          })()}
                        </div>
                      </div>
                      <div className="class-row-v2">
                      {classesByDate.get(date)!.map((classAssignment) => {
                        const partMinutes = getPartMinutesForCard(classAssignment);
                        const totalMinutes = partMinutes.reduce((s, m) => s + m, 0);
                        const assignmentsByType = {
                          exercise: (classAssignment.assignments || []).filter((a) => a.type === 'exercise' || a.type === 'taal'),
                          raag: (classAssignment.assignments || []).filter((a) => a.type === 'raag'),
                          song: (classAssignment.assignments || []).filter((a) => a.type === 'song'),
                        };
                        return (
                        <div key={classAssignment.id} className="class-row">
                          <div className="class-card-wrapper">
                            <div className="class-assignment-card">
                              <div className="card-distribute-section">
                                <div className="card-distribute-header">
                                  <span className="card-distribute-label">
                                    {t('practicePlanModal.distributeMinutes', { minutes: totalMinutes })}
                                  </span>
                                </div>
                                <div className="card-distribute-bar card-distribute-bar--view-only">
                                  {partMinutes.map((minutes, i) => {
                                    const color = PRACTICE_PLAN_PART_COLORS[i % PRACTICE_PLAN_PART_COLORS.length];
                                    const widthPct = totalMinutes > 0 ? (minutes / totalMinutes) * 100 : 0;
                                    return (
                                      <div
                                        key={i}
                                        className="card-distribute-segment"
                                        style={{
                                          width: `${widthPct}%`,
                                          backgroundColor: color.bg,
                                          color: color.text,
                                          borderColor: color.border,
                                        }}
                                      >
                                        {minutes} {t('practicePlanModal.min')}
                                      </div>
                                    );
                                  })}
                                </div>
                                 {(isStudentClassesTab || isInstructorView) && (() => {
                                  const trackedSegments: number[] = [];
                                  for (const a of classAssignment.assignments || []) {
                                    const tk = `${classAssignment.id}_${a.id}`;
                                    const m = practiceTracking[tk]?.minutes || 0;
                                    if (m > 0) trackedSegments.push(m);
                                  }
                                  const totalTracked = trackedSegments.reduce((s, m) => s + m, 0);
                                  if (totalTracked === 0) return null;
                                  const denom =
                                    totalTracked >= totalMinutes && totalMinutes > 0
                                      ? totalTracked
                                      : totalMinutes;
                                  const remainderMin = Math.max(0, totalMinutes - totalTracked);
                                  return (
                                    <div className="practice-tracking-card-segments" style={{ marginTop: 8 }}>
                                      <div className="card-distribute-bar card-distribute-bar--view-only">
                                        {trackedSegments.map((m, i) => {
                                          const color =
                                            PRACTICE_PLAN_PART_COLORS[
                                              i % PRACTICE_PLAN_PART_COLORS.length
                                            ];
                                          const widthPct = denom > 0 ? (m / denom) * 100 : 0;
                                          return (
                                            <div
                                              key={i}
                                              className="card-distribute-segment"
                                              style={{
                                                width: `${widthPct}%`,
                                                backgroundColor: color.bg,
                                                color: color.text,
                                                borderColor: color.border,
                                              }}
                                            >
                                              {m} {t('practicePlanModal.min')}
                                            </div>
                                          );
                                        })}
                                        {remainderMin > 0 && denom === totalMinutes && (
                                          <div
                                            className="card-distribute-segment practice-tracking-remainder"
                                            style={{
                                              width: `${(remainderMin / totalMinutes) * 100}%`,
                                              backgroundColor: '#f1f5f9',
                                              color: '#94a3b8',
                                              borderColor: '#e2e8f0',
                                            }}
                                          >
                                            {remainderMin} {t('practicePlanModal.min')}
                                          </div>
                                        )}
                                      </div>
                                      <span className="practice-tracking-row-caption">
                                        {totalTracked}/{totalMinutes} {t('practicePlanModal.min')} practiced
                                      </span>
                                    </div>
                                  );
                                })()}
                              </div>
                              {(isInstructorView || isStudentClassesTab) && (
                                <div className="class-card-menu-wrapper">
                                <button
                                  type="button"
                                  className="class-card-menu-btn"
                                  aria-label={t('students.assignmentOptions')}
                                  onClick={() =>
                                    setOpenClassMenuId((current) =>
                                      current === classAssignment.id ? null : classAssignment.id,
                                    )
                                  }
                                >
                                  <MdMoreVert />
                                </button>
                                {openClassMenuId === classAssignment.id && (
                                  <div className="class-card-menu">
                                    <button
                                      type="button"
                                      className="class-card-menu-item"
                                      onClick={() => {
                                        const assignments = classAssignment.assignments || [];
                                        const byMinutes = new Map<number, PracticeExercise[]>();
                                        for (const a of assignments) {
                                          const bpmsRaw = (a as any).bpm as number | number[] | undefined;
                                          const bpmsArr: number[] = Array.isArray(bpmsRaw) ? bpmsRaw : typeof bpmsRaw === 'number' ? [bpmsRaw] : [];
                                          const accompanimentRaw = (a as any).accompanimentType as PracticeAccompaniment | undefined;
                                          const accompaniment: PracticeAccompaniment = accompanimentRaw || 'tabla';
                                          const contentType: PracticeContentType = a.type === 'song' ? 'song' : a.type === 'raag' ? 'raag' : 'exercise';
                                          const ex: PracticeExercise = {
                                            id: a.id,
                                            contentType,
                                            contentId: a.itemId,
                                            contentName: a.title,
                                            bpms: bpmsArr.length > 0 ? bpmsArr : [30],
                                            repetitions: (a as any).repetitions || 5,
                                            accompaniment,
                                            ...((a as any).parentItemId
                                              ? { parentContentId: (a as any).parentItemId as string }
                                              : {}),
                                          };
                                          const min = (a as any).minutes ?? 10;
                                          if (!byMinutes.has(min)) byMinutes.set(min, []);
                                          byMinutes.get(min)!.push(ex);
                                        }

                                        const DEFAULT_MINUTES = [10, 20, 30];
                                        const storedPartMinutes = (classAssignment as any).partMinutes as number[] | undefined;

                                        let finalParts: PracticePart[] = [];
                                        if (storedPartMinutes && storedPartMinutes.length > 0) {
                                          finalParts = storedPartMinutes.map((minutes, i) => {
                                            const allMatching = byMinutes.get(minutes) || [];
                                            const totalPartsWithThisMin = storedPartMinutes.filter(m => m === minutes).length;
                                            const partsProcessedSoFarWithThisMin = storedPartMinutes.slice(0, i).filter(m => m === minutes).length;
                                            const totalItems = allMatching.length;
                                            const startIndex = Math.floor((partsProcessedSoFarWithThisMin / totalPartsWithThisMin) * totalItems);
                                            const endIndex = Math.floor(((partsProcessedSoFarWithThisMin + 1) / totalPartsWithThisMin) * totalItems);
                                            return {
                                              id: `existing-${classAssignment.id}-p${i}`,
                                              minutes,
                                              exercises: allMatching.slice(startIndex, endIndex),
                                            };
                                          });
                                        } else if (byMinutes.size > 0) {
                                          finalParts = DEFAULT_MINUTES.map((minutes, i) => ({
                                            id: `existing-${classAssignment.id}-p${i}`,
                                            minutes,
                                            exercises: byMinutes.get(minutes) || [],
                                          }));
                                          const extra = Array.from(byMinutes.entries())
                                            .filter(([minutes]) => !DEFAULT_MINUTES.includes(minutes))
                                            .sort(([a], [b]) => a - b)
                                            .map(([minutes], idx) => ({
                                              id: `existing-${classAssignment.id}-extra-${idx}`,
                                              minutes,
                                              exercises: byMinutes.get(minutes)!,
                                            }));
                                          finalParts = [...finalParts, ...extra];
                                        } else {
                                          finalParts = DEFAULT_MINUTES.map((minutes, i) => ({
                                            id: `existing-${classAssignment.id}-p${i}`,
                                            minutes,
                                            exercises: [],
                                          }));
                                        }

                                        setEditingClassAssignment(classAssignment);
                                        setEditingInitialParts(finalParts);
                                        setIsModalOpen(true);
                                        setOpenClassMenuId(null);
                                      }}
                                    >
                                      {t('students.editPracticePlan')}
                                    </button>
                                    <button
                                      type="button"
                                      className="class-card-menu-item"
                                      disabled={duplicatingClassId === classAssignment.id}
                                      onClick={async () => {
                                        setOpenClassMenuId(null);
                                        setDuplicatingClassId(classAssignment.id);
                                        try {
                                          const todayIso = new Date().toISOString().slice(0, 10);
                                          const studentId = isInstructorView ? selectedStudentId : currentUser?.uid;
                                          const instructorId = isInstructorView ? currentUser?.uid : classAssignment.instructorId;
                                          if (!studentId || !instructorId) return;
                                          await duplicatePracticePlan(
                                            classAssignment.id,
                                            studentId,
                                            instructorId,
                                            todayIso
                                          );
                                          setClassesPage(0);
                                          await loadAssignmentsForStudent(studentId);
                                        } catch (err) {
                                          console.error('Error duplicating practice plan:', err);
                                          const msg = err instanceof Error ? err.message : String(err);
                                          alert(`${t('students.failedToDuplicatePracticePlan')} ${msg}`);
                                        } finally {
                                          setDuplicatingClassId(null);
                                        }
                                      }}
                                    >
                                      {duplicatingClassId === classAssignment.id ? t('students.duplicating') : t('students.duplicatePracticePlan')}
                                    </button>
                                    <button
                                      type="button"
                                      className="class-card-menu-item danger"
                                      onClick={() => {
                                        setDeleteConfirmation({ isOpen: true, classAssignmentId: classAssignment.id });
                                        setOpenClassMenuId(null);
                                      }}
                                    >
                                      {t('students.deletePracticePlan')}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                            {classAssignment.assignments.length === 0 ? (
                              <div className="empty-assignments">
                                <p>{t('students.noAssignmentsForClass')}</p>
                              </div>
                            ) : (
                              <div className="assignments-by-type-list">
                                {[
                                  { key: 'exercise', labelKey: 'students.patterns', items: assignmentsByType.exercise },
                                  { key: 'raag', labelKey: 'students.raags', items: assignmentsByType.raag },
                                  { key: 'song', labelKey: 'students.songs', items: assignmentsByType.song },
                                ].map(({ key, labelKey, items }) => {
                                  if (items.length === 0) return null;
                                  const sectionMinutes = items.reduce((s, a) => s + ((a as any).minutes ?? 0), 0);
                                  const firstItemMinutes = (items[0] as any).minutes;
                                  const headerColorIdx = partMinutes.findIndex((m) => m === firstItemMinutes);
                                  const headerColor = PRACTICE_PLAN_PART_COLORS[headerColorIdx >= 0 ? headerColorIdx : (key === 'exercise' ? 0 : key === 'raag' ? 1 : 2) % PRACTICE_PLAN_PART_COLORS.length];
                                  return (
                                    <div key={key} className="assignments-type-section">
                                      <div className="assignments-type-header" style={{ color: headerColor.text }}>
                                        <span className="assignments-type-dot" style={{ backgroundColor: headerColor.border }} />
                                        {t(labelKey)} {sectionMinutes > 0 && `${sectionMinutes} ${t('practicePlanModal.min')}`}
                                      </div>
                                      <ul className="assignments-row-list">
                                        {items.map((assignment) => {
                                          const minutes = (assignment as any).minutes;
                                          const reps = (assignment as any).repetitions;
                                          const partColorIdx = partMinutes.findIndex((m) => m === (minutes ?? 0));
                                          const partColor = PRACTICE_PLAN_PART_COLORS[partColorIdx >= 0 ? partColorIdx : 0];
                                          const metaParts: string[] = [];
                                          if ((assignment as any).bpm) {
                                            metaParts.push(Array.isArray((assignment as any).bpm)
                                              ? `BPM ${(assignment as any).bpm.join(', ')}`
                                              : `BPM ${(assignment as any).bpm}`);
                                          }
                                          if (minutes != null) metaParts.push(`${minutes} ${t('practicePlanModal.min')}`);
                                          if (reps != null) metaParts.push(`${reps} ${t('students.reps')}`);
                                          if ((assignment as any).accompanimentType) {
                                            metaParts.push((assignment as any).accompanimentType === 'tabla'
                                              ? t('students.tabla')
                                              : (assignment as any).accompanimentType === 'metronome'
                                              ? t('students.metronome')
                                              : t('students.none'));
                                          }
                                          const typeLabel = assignment.type === 'raag'
                                            ? t('students.raag')
                                            : assignment.type === 'song'
                                            ? t('students.song')
                                            : t('students.exercise');
                                          return (
                                            <li
                                              key={assignment.id}
                                              className="assignment-row-item"
                                              style={{ borderLeftColor: partColor.border }}
                                            >
                                              <div className="assignment-row-line1">
                                                <span
                                                  className="assignment-row-badge"
                                                  style={{
                                                    backgroundColor: partColor.bg,
                                                    color: partColor.text,
                                                  }}
                                                >
                                                  {typeLabel}
                                                </span>
                                                <span className="assignment-row-name">{assignment.title}</span>
                                                
                                                <div className="assignment-row-actions">
                                                  {minutes != null && (
                                                    <span
                                                      className="assignment-row-pill"
                                                      style={{
                                                        backgroundColor: partColor.bg,
                                                        color: partColor.text,
                                                        borderColor: partColor.border,
                                                      }}
                                                    >
                                                      {minutes} {t('practicePlanModal.min')}
                                                    </span>
                                                  )}
                                                  {reps != null && (
                                                    <span
                                                      className="assignment-row-pill"
                                                      style={{
                                                        backgroundColor: partColor.bg,
                                                        color: partColor.text,
                                                        borderColor: partColor.border,
                                                      }}
                                                    >
                                                      {reps} {t('students.reps')}
                                                    </span>
                                                  )}
                                                  {isStudentClassesTab && !isInstructorView && (
                                                    <button
                                                      className="assignment-track-btn"
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleTrackClick(assignment, classAssignment.id);
                                                      }}
                                                    >
                                                      <MdFiberManualRecord /> Track
                                                    </button>
                                                  )}
                                                </div>
                                              </div>
                                              {metaParts.length > 0 && (
                                                <div className="assignment-row-line2">
                                                  {metaParts.join(' · ')}
                                                </div>
                                              )}
                                              {(isStudentClassesTab || isInstructorView) && (() => {
                                                const trackKey = `${classAssignment.id}_${assignment.id}`;
                                                const tracking = practiceTracking[trackKey];
                                                const submissions = practiceSubmissions[trackKey] || [];
                                                if (submissions.length === 0) return null;
                                                const isExpanded = expandedHistory[trackKey] || false;

                                                  return (
                                                    <div className="practice-details-container">
                                                      <div className="practice-detail-header-row">
                                                        <button 
                                                          className="practice-history-toggle-btn"
                                                          onClick={(e) => {
                                                            e.stopPropagation();
                                                            setExpandedHistory(prev => ({
                                                              ...prev,
                                                              [trackKey]: !isExpanded
                                                            }));
                                                          }}
                                                        >
                                                          {isExpanded ? 'Hide History' : 'View History'} ({submissions.length})
                                                        </button>
                                                        <div className="practice-detail-summary-top">
                                                           {tracking.count}× · {tracking.minutes} {t('practicePlanModal.min')} total tracked
                                                        </div>
                                                      </div>
                                                      
                                                      {isExpanded && submissions.map((sub, idx) => {
                                                        const subDate = sub.submittedAt?.toMillis?.() 
                                                          ? new Date(sub.submittedAt.toMillis()).toLocaleDateString() 
                                                          : '';
                                                        return (
                                                          <div key={sub.id} className="practice-detail-row">
                                                            <div className="practice-detail-left">
                                                              <span className="practice-detail-count">#{submissions.length - idx}</span>
                                                              <span className="practice-detail-info">
                                                                {sub.practiceCount || 1} {t('students.reps')} ({((sub.practiceCount || 1) * ((assignment as any)?.minutes || 0))} {t('practicePlanModal.min')}) • {subDate}
                                                              </span>
                                                            </div>
                                                            <div className="practice-detail-right">
                                                              {sub.mediaUrl ? (
                                                                <a 
                                                                  href={sub.mediaUrl} 
                                                                  target="_blank" 
                                                                  rel="noopener noreferrer"
                                                                  className="practice-media-link"
                                                                >
                                                                  {sub.mediaType === 'video' ? t('students.viewVideo') : t('students.listenAudio')}
                                                                </a>
                                                              ) : (
                                                                <span className="practice-no-media">{t('students.noRecording')}</span>
                                                              )}
                                                            </div>
                                                          </div>
                                                        );
                                                      })}
                                                    </div>
                                                  );
                                              })()}
                                            </li>
                                          );
                                        })}
                                      </ul>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            </div>
                          </div>
                        </div>
                      ); })}
                      </div>
                    </div>
                  ))}
                </div>

                {sortedClasses.length > 0 && (
                  <div className="classes-pagination">
                    <button
                      type="button"
                      className="week-range-arrow"
                      aria-label={t('students.previousPage')}
                      disabled={classesPage === 0}
                      onClick={() => setClassesPage((p) => Math.max(0, p - 1))}
                    >
                      <MdChevronLeft />
                    </button>
                    <span className="classes-pagination-label">
                      {t('students.pageOf', { current: classesPage + 1, total: totalClassesPages })}
                    </span>
                    <button
                      type="button"
                      className="week-range-arrow"
                      aria-label={t('students.nextPage')}
                      disabled={classesPage >= totalClassesPages - 1}
                      onClick={() => setClassesPage((p) => Math.min(totalClassesPages - 1, p + 1))}
                    >
                      <MdChevronRight />
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
      )}

      <DeleteConfirmationModal
        isOpen={deleteConfirmation.isOpen}
        onClose={() => setDeleteConfirmation({ isOpen: false, classAssignmentId: null })}
        onConfirm={async () => {
          if (!deleteConfirmation.classAssignmentId) return;
          try {
            await deleteClassAssignment(deleteConfirmation.classAssignmentId);
            if (effectiveStudentId) {
              await loadAssignmentsForStudent(effectiveStudentId);
            }
          } catch (err) {
            console.error('Error deleting practice plan:', err);
            alert(t('students.failedToDeletePracticePlan'));
          }
        }}
        title={t('students.deletePracticePlanTitle')}
        message={t('students.deletePracticePlanMessage')}
      />

      {isStudentClassesTab && !isInstructorView && (
        <PracticeTrackModal
          isOpen={trackingModalOpen}
          assignment={trackingAssignment}
          classAssignmentId={trackingClassAssignmentId}
          planInstructorId={trackingPlanInstructorId}
          onSave={handleTrackSave}
          onClose={() => {
            setTrackingModalOpen(false);
            setTrackingAssignment(null);
            setTrackingClassAssignmentId('');
            setTrackingPlanInstructorId('');
          }}
        />
      )}
      </div>
    </div>
  );
};

export default StudentsNew;
