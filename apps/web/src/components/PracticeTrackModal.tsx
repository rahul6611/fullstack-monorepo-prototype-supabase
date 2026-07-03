import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  MdClose,
  MdVideocam,
  MdAudiotrack,
  MdStop,
  MdFiberManualRecord,
  MdOpenInFull,
  MdCloseFullscreen,
} from 'react-icons/md';
import {
  startCamera,
  stopCamera,
  stopRecording as stopRecordingService,
  startChunkedRecording,
  createRecordingFileName,
  type MediaType,
  type UploadProgress,
} from '../services/mediaUploadService';
import {
  getRaagNotations,
  getGatBandishEntries,
  getNotationByCompositionEntryId,
  getRaagNotationById,
} from '../services/raagService';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../config/firebase';
import { convertNotationDataToTableProps } from '../utils/notationHelpers';
import NotationTableNew from './NotationTableNew';
import type { AssignmentItem } from '../types/assignment';
import { useUserPreferences } from '../hooks/useUserPreferences';
import './PracticeTrackModal.css';

function buildSectionsFromNotationRows(notationRows: unknown[]): Array<{
  label: string;
  rows: Array<{ key: string; cells: any[] }>;
}> {
  const rows = (notationRows || []).map((r: any, i: number) => ({ ...r, index: i }));
  if (rows.length === 0) return [];

  const phrases: { phraseId: string; sectionLabel: string; rows: any[] }[] = [];
  rows.forEach((row: any) => {
    const pId = row.phraseId || 'default';
    const lastPhrase = phrases[phrases.length - 1];
    if (lastPhrase && lastPhrase.phraseId === pId) {
      lastPhrase.rows.push(row);
    } else {
      phrases.push({
        phraseId: pId,
        sectionLabel: row.sectionLabel || 'Sthayi',
        rows: [row],
      });
    }
  });

  return phrases
    .map((phrase) => {
      const tableProps = convertNotationDataToTableProps(phrase.rows, phrase.sectionLabel);
      return {
        label: phrase.sectionLabel,
        rows: tableProps?.rows ?? [],
      };
    })
    .filter((s) => s.rows.length > 0);
}

export interface PracticeCompositionBlock {
  id: string;
  name: string;
  taal: string;
  compositionType: string;
  sections: Array<{ label: string; rows: Array<{ key: string; cells: any[] }> }>;
  beatsPerCycle: number;
  isAalap: boolean;
}

interface PracticeTrackModalProps {
  isOpen: boolean;
  assignment: AssignmentItem | null;
  classAssignmentId: string;
  planInstructorId?: string;
  onSave: (data: {
    assignmentId: string;
    classAssignmentId: string;
    mediaUrl: string;
    mediaType: 'video' | 'audio';
    practiceCount: number;
  }) => void;
  onClose: () => void;
}

const PracticeTrackModal: React.FC<PracticeTrackModalProps> = ({
  isOpen,
  assignment,
  classAssignmentId,
  planInstructorId,
  onSave,
  onClose,
}) => {
  const { notationSystem } = useUserPreferences();
  const [practiceCount, setPracticeCount] = useState<number>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [mediaType, setMediaType] = useState<MediaType>('audio');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [isPipMode, setIsPipMode] = useState(false);
  const [pipPosition, setPipPosition] = useState({ x: window.innerWidth - 100, y: window.innerHeight - 100 });
  const [compositionBlocks, setCompositionBlocks] = useState<PracticeCompositionBlock[]>([]);
  const [loadingNotation, setLoadingNotation] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dragRef = useRef<{ isDragging: boolean; offsetX: number; offsetY: number }>({
    isDragging: false,
    offsetX: 0,
    offsetY: 0,
  });
  const pipRef = useRef<HTMLDivElement | null>(null);

  const showNotation = assignment?.type === 'raag' || assignment?.type === 'song';

  useEffect(() => {
    if (!isOpen || !assignment || !showNotation) {
      setCompositionBlocks([]);
      return;
    }

    const loadNotation = async () => {
      setLoadingNotation(true);
      try {
        const collectionName = assignment.type === 'song' ? 'songs' : 'raags';
        const itemId = assignment.itemId;
        const blocks: PracticeCompositionBlock[] = [];

        const parentItemId = (assignment as AssignmentItem & { parentItemId?: string }).parentItemId;
        if (parentItemId?.trim() && (assignment.type === 'raag' || assignment.type === 'song')) {
          const nEntry = await getRaagNotationById(
            parentItemId,
            `gatBandish_${itemId}`,
            collectionName,
          );
          const nd = nEntry?.notationData as any;
          const notationRows = nd?.notationRows as unknown[] | undefined;
          if (notationRows?.length) {
            const sections = buildSectionsFromNotationRows(notationRows);
            if (sections.length > 0) {
              const title = assignment.title || '';
              const afterDash = title.includes(' — ')
                ? title.split(' — ').slice(1).join(' — ').trim()
                : title.trim();
              blocks.push({
                id: nEntry!.id,
                name: afterDash || 'Composition',
                taal: nd?.taal || '',
                compositionType: '',
                sections,
                beatsPerCycle: typeof nd?.beatsPerCycle === 'number' ? nd.beatsPerCycle : 16,
                isAalap: false,
              });
              setCompositionBlocks(blocks);
              return;
            }
          }
        }

        const titlePrefix = assignment.title?.split(' — ')?.[0]?.trim();
        if (
          titlePrefix &&
          planInstructorId &&
          (assignment.type === 'raag' || assignment.type === 'song') &&
          blocks.length === 0
        ) {
          try {
            const col = collectionName;
            const nameQuery = query(
              collection(db, col),
              where('createdBy', '==', planInstructorId),
              where('name', '==', titlePrefix),
              limit(15),
            );
            const nameSnap = await getDocs(nameQuery);
            for (const docSnap of nameSnap.docs) {
              const nEntry = await getRaagNotationById(
                docSnap.id,
                `gatBandish_${itemId}`,
                col,
              );
              const nd = nEntry?.notationData as any;
              const notationRows = nd?.notationRows as unknown[] | undefined;
              if (!notationRows?.length) continue;
              const sections = buildSectionsFromNotationRows(notationRows);
              if (sections.length === 0) continue;
              const afterDash = assignment.title.includes(' — ')
                ? assignment.title.split(' — ').slice(1).join(' — ').trim()
                : assignment.title.trim();
              blocks.push({
                id: nEntry!.id,
                name: afterDash || 'Composition',
                taal: nd?.taal || '',
                compositionType: '',
                sections,
                beatsPerCycle: typeof nd?.beatsPerCycle === 'number' ? nd.beatsPerCycle : 16,
                isAalap: false,
              });
              setCompositionBlocks(blocks);
              return;
            }
          } catch (e) {
            console.warn('PracticeTrackModal name-based raag lookup:', e);
          }
        }

        const byComposition = await getNotationByCompositionEntryId(itemId);
        if (byComposition) {
          const nd = byComposition.notationEntry.notationData as any;
          const notationRows = nd?.notationRows as unknown[] | undefined;
          if (notationRows?.length) {
            const sections = buildSectionsFromNotationRows(notationRows);
            if (sections.length > 0) {
              const title = assignment.title || '';
              const afterDash = title.includes(' — ')
                ? title.split(' — ').slice(1).join(' — ').trim()
                : title.trim();
              blocks.push({
                id: byComposition.notationEntry.id,
                name: afterDash || 'Composition',
                taal: nd?.taal || '',
                compositionType: nd?.type || '',
                sections,
                beatsPerCycle: typeof nd?.beatsPerCycle === 'number' ? nd.beatsPerCycle : 16,
                isAalap: false,
              });
              setCompositionBlocks(blocks);
              return;
            }
          }
        }

        const [notationsResult, gatResult] = await Promise.allSettled([
          getRaagNotations(itemId, collectionName),
          getGatBandishEntries(itemId, collectionName),
        ]);
        const notations =
          notationsResult.status === 'fulfilled' ? notationsResult.value : [];
        const gatEntries = gatResult.status === 'fulfilled' ? gatResult.value : [];
        if (notationsResult.status === 'rejected') {
          console.error('Error loading notation docs:', notationsResult.reason);
        }
        if (gatResult.status === 'rejected') {
          console.warn('Gat/bandish list unavailable (legacy or songs):', gatResult.reason);
        }

        const notationById = new Map(notations.map((n) => [n.id, n]));

        for (let index = 0; index < gatEntries.length; index++) {
          const entry = gatEntries[index];
          if (!entry.id) continue;
          const docId = `gatBandish_${entry.id}`;
          const nEntry = notationById.get(docId);
          const nd = nEntry?.notationData;
          const notationRows = nd?.notationRows as unknown[] | undefined;
          if (!notationRows?.length) continue;

          const sections = buildSectionsFromNotationRows(notationRows);
          if (sections.length === 0) continue;

          blocks.push({
            id: docId,
            name: entry.name?.trim() || `Composition ${index + 1}`,
            taal: entry.taal || '',
            compositionType: entry.type || '',
            sections,
            beatsPerCycle: typeof nd?.beatsPerCycle === 'number' ? nd.beatsPerCycle : 16,
            isAalap: entry.type === 'Aalap',
          });
        }

        if (blocks.length === 0) {
          for (const n of notations) {
            if (!n.id) continue;
            const nd = n.notationData;
            const notationRows = nd?.notationRows as unknown[] | undefined;
            if (!notationRows?.length) continue;
            if (String(n.id).startsWith('gatBandish_')) continue;

            const sections = buildSectionsFromNotationRows(notationRows);
            if (sections.length === 0) continue;

            blocks.push({
              id: n.id,
              name: (nd as any)?.compositionName?.trim?.() || `Notation`,
              taal: (nd as any)?.taal || '',
              compositionType: '',
              sections,
              beatsPerCycle: typeof nd?.beatsPerCycle === 'number' ? nd.beatsPerCycle : 16,
              isAalap: false,
            });
          }
        }

        setCompositionBlocks(blocks);
      } catch (err) {
        console.error('Error loading notation:', err);
        setCompositionBlocks([]);
      } finally {
        setLoadingNotation(false);
      }
    };

    loadNotation();
  }, [isOpen, assignment, showNotation]);

  useEffect(() => {
    if (!isOpen) {
      cleanupRecording();
      setRecordedUrl(null);
      setRecordingTime(0);
      setPracticeCount(1);
      setIsRecording(false);
      setIsPipMode(false);
      setUploadProgress(null);
      chunksRef.current = [];
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      cleanupRecording();
    };
  }, []);

  useEffect(() => {
    if (!isRecording || mediaType !== 'video') return;
    const v = videoRef.current;
    const s = streamRef.current;
    if (!v || !s) return;
    v.srcObject = s;
    v.muted = true;
    v.play().catch((err) => {
      console.error('Video play error:', err);
    });
  }, [isRecording, mediaType]);

  const cleanupRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      stopRecordingService(mediaRecorderRef.current);
    }
    if (streamRef.current) {
      stopCamera(streamRef.current, videoRef.current || undefined);
    }
    streamRef.current = null;
    mediaRecorderRef.current = null;
    chunksRef.current = [];
  };

  /** Mirrors RaagDetailEnhanced `startRecording` (add media / ref index 998): startCamera → 500ms → startChunkedRecording. */
  const handleStartRecording = async () => {
    try {
      const stream = await startCamera(mediaType, videoRef.current || undefined);
      streamRef.current = stream;
      await new Promise((resolve) => setTimeout(resolve, 500));

      chunksRef.current = [];
      setRecordedUrl(null);
      setIsUploading(true);
      setUploadProgress(null);

      const recordingId = `recording_practice_${Date.now()}`;
      const fileName = createRecordingFileName(mediaType);

      const stopStreamAfterRecording = () => {
        if (streamRef.current) {
          stopCamera(streamRef.current, videoRef.current || undefined);
          streamRef.current = null;
        }
        mediaRecorderRef.current = null;
      };

      const mediaRecorder = await startChunkedRecording(stream, {
        recordingId,
        fileName,
        mediaType,
        onChunkAvailable: (chunk, _chunkIndex) => {
          chunksRef.current.push(chunk);
        },
        onProgress: (progress) => {
          setUploadProgress(progress);
        },
        onComplete: async (url) => {
          console.log('✅ Recording uploaded to Cloudinary:', url);
          setRecordedUrl(url);
          setIsUploading(false);
          stopStreamAfterRecording();
        },
        onError: (error) => {
          console.error('Recording error:', error);
          setIsUploading(false);
          alert(`Recording failed: ${error}`);
          stopStreamAfterRecording();
        },
      });

      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Recording error:', err);
      setIsUploading(false);
      alert('Unable to start recording');
    }
  };

  const handleStopRecording = () => {
    const mediaRecorder = mediaRecorderRef.current;
    if (mediaRecorder && isRecording) {
      console.log('⏹️ Stopping recording...');
      stopRecordingService(mediaRecorder);
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    if (isPipMode) {
      setIsPipMode(false);
    }
  };

  const persistRecordingAndClose = async () => {
    if (!assignment || !recordedUrl) return;
    try {
      await onSave({
        assignmentId: assignment.id,
        classAssignmentId,
        mediaUrl: recordedUrl,
        mediaType: mediaType === 'video' ? 'video' : 'audio',
        practiceCount,
      });
      onClose();
    } catch (error: any) {
      alert(error.message || 'Failed to save practice');
    }
  };

  const handleSave = async () => {
    if (isUploading) {
      alert('Recording is uploading, please wait.');
      return;
    }
    if (!recordedUrl) {
      alert('No uploaded recording available yet.');
      return;
    }
    await persistRecordingAndClose();
  };

  const handleQuickSave = async () => {
    if (!assignment) return;
    setIsSaving(true);
    try {
      await onSave({
        assignmentId: assignment.id,
        classAssignmentId,
        mediaUrl: '',
        mediaType: mediaType === 'video' ? 'video' : 'audio',
        practiceCount,
      });
    } catch (error: any) {
      alert(error.message || 'Failed to save practice');
    } finally {
      setIsSaving(false);
    }
  };

  const togglePipMode = () => {
    setIsPipMode((prev) => !prev);
    if (!isPipMode) {
      setPipPosition({ x: window.innerWidth - 100, y: window.innerHeight - 100 });
    }
  };

  const handlePipMouseDown = useCallback((e: React.MouseEvent) => {
    if (!pipRef.current) return;
    const rect = pipRef.current.getBoundingClientRect();
    dragRef.current = {
      isDragging: true,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    };
    e.preventDefault();
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current.isDragging) return;
      setPipPosition({
        x: e.clientX - dragRef.current.offsetX,
        y: e.clientY - dragRef.current.offsetY,
      });
    };
    const handleMouseUp = () => {
      dragRef.current.isDragging = false;
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!isOpen || !assignment) return null;

  const pipBubble = isPipMode && isRecording
    ? createPortal(
        <div
          ref={pipRef}
          className="practice-pip-bubble"
          style={{ left: pipPosition.x, top: pipPosition.y }}
          onMouseDown={handlePipMouseDown}
        >
          {mediaType === 'video' && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="pip-video"
            />
          )}
          {mediaType === 'audio' && (
            <div className="pip-audio-wave">
              <MdAudiotrack />
            </div>
          )}
          <div className="pip-recording-indicator">
            <span className="pip-rec-dot" />
            {formatTime(recordingTime)}
          </div>
          <button className="pip-expand-btn" onClick={togglePipMode} title="Expand">
            <MdOpenInFull />
          </button>
          <button className="pip-stop-btn" onClick={handleStopRecording} title="Stop">
            <MdStop />
          </button>
        </div>,
        document.body,
      )
    : null;

  if (isPipMode && isRecording) {
    return <>{pipBubble}</>;
  }

  return createPortal(
    <div className="practice-track-overlay" onClick={(e) => { if (e.target === e.currentTarget && !isRecording) onClose(); }}>
      <div className="practice-track-modal">
        <div className="practice-track-header">
          <div className="practice-track-header-left">
            <span className="practice-track-type-badge">
              {assignment.type === 'raag' ? 'Raag' : assignment.type === 'song' ? 'Song' : 'Exercise'}
            </span>
            <h2 className="practice-track-title">{assignment.title}</h2>
          </div>
          <div className="practice-track-header-right">
            {/* {isRecording && (
              <button className="pip-toggle-btn" onClick={togglePipMode} title="Picture-in-picture mode">
                <MdCloseFullscreen />
              </button>
            )} */}
            {!isRecording && (
              <button className="practice-track-close" onClick={onClose}>
                <MdClose />
              </button>
            )}
          </div>
        </div>

        <div className="practice-track-body">
          {showNotation && (
            <div className="practice-track-notation">
              {loadingNotation && <div className="notation-loading">Loading notation...</div>}
              {!loadingNotation && compositionBlocks.length > 0 && (
                <div className="notation-compositions-scroll">
                  {compositionBlocks.map((comp, idx) => (
                    <div key={comp.id} className="practice-notation-composition">
                      {/* <div className="practice-composition-header">
                        <span className="practice-composition-index">{idx + 1}</span>
                        <div className="practice-composition-meta">
                          <span className="practice-composition-name">{comp.name}</span>
                          {(comp.compositionType || comp.taal) && (
                            <span className="practice-composition-sub">
                              {[comp.compositionType, comp.taal].filter(Boolean).join(' • ')}
                            </span>
                          )}
                        </div>
                      </div> */}
                      <div className="notation-scroll-container">
                        <NotationTableNew
                          sections={comp.sections}
                          beatsPerCycle={comp.beatsPerCycle}
                          notationSystem={notationSystem}
                          taalName={comp.taal}
                          isAalap={comp.isAalap}
                          hideHeader={false}
                          containerStyle={{ fontSize: '12px' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {!loadingNotation && compositionBlocks.length === 0 && (
                <div className="notation-empty">No notation available</div>
              )}
            </div>
          )}

          <div className="practice-track-controls-section">
            <div className="practice-modal-settings-row">
              <div className="media-type-row">
                <button
                  className={`media-type-pill ${mediaType === 'audio' ? 'active' : ''}`}
                  onClick={() => { if (!isRecording) setMediaType('audio'); }}
                  disabled={isRecording}
                >
                  <MdAudiotrack /> Audio
                </button>
                <button
                  className={`media-type-pill ${mediaType === 'video' ? 'active' : ''}`}
                  onClick={() => { if (!isRecording) setMediaType('video'); }}
                  disabled={isRecording}
                >
                  <MdVideocam /> Video
                </button>
              </div>

              <div className="practice-count-container">
                <label className="practice-count-label">Practice Count:</label>
                <select
                  className="practice-count-select"
                  value={practiceCount}
                  onChange={(e) => setPracticeCount(Number(e.target.value))}
                  disabled={isRecording}
                >
                  {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                {practiceCount > 0 && (assignment as any).minutes && (
                  <span className="practice-time-info">
                    = {practiceCount * ((assignment as any).minutes || 1)} min
                  </span>
                )}
              </div>
            </div>

            {isRecording && (
              <div className="recording-live-area">
                {mediaType === 'video' && (
                  <div className="recording-video-preview">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="live-video"
                    />
                  </div>
                )}
                {mediaType === 'audio' && (
                  <div className="recording-audio-visualizer">
                    <div className="audio-wave-bars">
                      {Array.from({ length: 20 }).map((_, i) => (
                        <div
                          key={i}
                          className="audio-bar"
                          style={{ animationDelay: `${i * 0.05}s` }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                <div className="recording-timer">
                  <span className="rec-dot" />
                  REC {formatTime(recordingTime)}
                </div>
              </div>
            )}

            {!isRecording && recordedUrl && (
              <div className="recording-done-area">
                <div className="recording-done-icon">&#10003;</div>
                <p>Recording saved successfully!</p>
              </div>
            )}

            {!isRecording && !recordedUrl && chunksRef.current.length > 0 && (
              <div className="recording-ready-area">
                <p>Recording ready. Click Save to upload.</p>
              </div>
            )}

            {uploadProgress && isUploading && (
              <div className="practice-upload-progress">
                <div className="practice-progress-bar">
                  <div
                    className="practice-progress-fill"
                    style={{ width: `${uploadProgress.progress}%` }}
                  />
                </div>
                <span className="practice-progress-text">
                  {uploadProgress.progress}% - {uploadProgress.chunkInfo || 'Uploading...'}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="practice-track-footer">
          {!isRecording && chunksRef.current.length === 0 && !recordedUrl && (
            <>
              <button className="practice-record-btn" onClick={handleStartRecording} disabled={isUploading || isSaving}>
                <MdFiberManualRecord /> Record
              </button>
              <button
                className="practice-quick-save-btn"
                onClick={handleQuickSave}
                disabled={isUploading || isSaving}
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </>
          )}
          {isRecording && (
            <button className="practice-stop-btn" onClick={handleStopRecording}>
              <MdStop /> Stop
            </button>
          )}
          {!isRecording && chunksRef.current.length > 0 && !recordedUrl && (
            <button className="practice-save-btn" onClick={handleSave} disabled={isUploading}>
              {isUploading ? 'Uploading...' : 'Save'}
            </button>
          )}
          {recordedUrl && (
            <button className="practice-save-btn" onClick={() => void persistRecordingAndClose()}>
              Done
            </button>
          )}
        </div>
      </div>
      {pipBubble}
    </div>,
    document.body,
  );
};

export default PracticeTrackModal;
