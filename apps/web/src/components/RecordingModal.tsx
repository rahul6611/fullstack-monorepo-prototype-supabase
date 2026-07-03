import { useState, useRef, useEffect } from 'react';
import { MdClose, MdVideocam, MdAudiotrack, MdStop, MdPlayArrow, MdCloudUpload } from 'react-icons/md';
import {
  startCamera,
  stopCamera,
  createMediaRecorder,
  startRecording,
  stopRecording,
  processRecordingChunks,
  handleFileUpload,
  type MediaType,
  type UploadProgress,
} from '../services/mediaUploadService';
import './RecordingModal.css';

interface RecordingModalProps {
  isOpen: boolean;
  onComplete: (url: string, type: string) => void;
  onCancel: () => void;
}

const RecordingModal: React.FC<RecordingModalProps> = ({ isOpen, onComplete, onCancel }) => {
  const [mediaType, setMediaType] = useState<MediaType>('video');
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (streamRef.current) {
        stopCamera(streamRef.current, videoRef.current || undefined);
        streamRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        stopRecording(mediaRecorderRef.current);
      }
      setIsRecording(false);
      setRecordedUrl(null);
      chunksRef.current = [];
      setUploadProgress(null);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        stopCamera(streamRef.current, videoRef.current || undefined);
      }
    };
  }, []);

  const handleStartRecording = async () => {
    try {
      const stream = await startCamera(mediaType, videoRef.current || undefined);
      streamRef.current = stream;

      chunksRef.current = [];
      
      const mediaRecorder = createMediaRecorder(
        stream,
        mediaType,
        (chunk) => {
          chunksRef.current.push(chunk);
        },
        () => {
          setIsRecording(false);
        }
      );

      mediaRecorderRef.current = mediaRecorder;
      startRecording(mediaRecorder);
      setIsRecording(true);
    } catch (error: any) {
      alert(error.message || 'Failed to start recording');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current) {
      stopRecording(mediaRecorderRef.current);
    }
    if (streamRef.current) {
      stopCamera(streamRef.current, videoRef.current || undefined);
      streamRef.current = null;
    }
  };

  const handleProcessRecording = async () => {
    if (chunksRef.current.length === 0) {
      alert('No recording data available');
      return;
    }

    setIsUploading(true);
    const fileName = `${mediaType}_${Date.now()}.webm`;

    try {
      await processRecordingChunks(
        chunksRef.current,
        mediaType,
        fileName,
        (progress) => {
          setUploadProgress(progress);
        },
        (url) => {
          setRecordedUrl(url);
          setIsUploading(false);
          onComplete(url, mediaType);
        },
        (error) => {
          alert(error);
          setIsUploading(false);
        }
      );
    } catch (error: any) {
      alert(error.message || 'Failed to process recording');
      setIsUploading(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const fileType = file.type.startsWith('video') ? 'video' : 
                     file.type.startsWith('audio') ? 'audio' : 'video';

    try {
      await handleFileUpload(
        file,
        (progress) => {
          setUploadProgress(progress);
        },
        (url, type) => {
          setIsUploading(false);
          onComplete(url, type);
        },
        (error) => {
          alert(error);
          setIsUploading(false);
        }
      );
    } catch (error: any) {
      alert(error.message || 'Failed to upload file');
      setIsUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="recording-modal-overlay" onClick={onCancel}>
      <div className="recording-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="recording-modal-header">
          <h2>Record or Upload Practice</h2>
          <button className="recording-modal-close" onClick={onCancel}>
            <MdClose />
          </button>
        </div>

        <div className="recording-modal-body">
          <div className="media-type-selector">
            <button
              className={`media-type-btn ${mediaType === 'video' ? 'active' : ''}`}
              onClick={() => {
                if (!isRecording) setMediaType('video');
              }}
              disabled={isRecording}
            >
              <MdVideocam /> Video
            </button>
            <button
              className={`media-type-btn ${mediaType === 'audio' ? 'active' : ''}`}
              onClick={() => {
                if (!isRecording) setMediaType('audio');
              }}
              disabled={isRecording}
            >
              <MdAudiotrack /> Audio
            </button>
          </div>

          {mediaType === 'video' && (
            <div className="video-preview-container">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="video-preview"
              />
            </div>
          )}

          <div className="recording-controls">
            {!isRecording && !isUploading && (
              <>
                <button className="record-btn" onClick={handleStartRecording}>
                  <MdVideocam /> Start Recording
                </button>
                <button
                  className="upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <MdCloudUpload /> Upload File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*,audio/*"
                  onChange={handleFileSelect}
                  style={{ display: 'none' }}
                />
              </>
            )}

            {isRecording && (
              <button className="stop-btn" onClick={handleStopRecording}>
                <MdStop /> Stop Recording
              </button>
            )}

            {!isRecording && chunksRef.current.length > 0 && !isUploading && (
              <button className="process-btn" onClick={handleProcessRecording}>
                <MdCloudUpload /> Upload Recording
              </button>
            )}
          </div>

          {uploadProgress && (
            <div className="upload-progress">
              <div className="upload-progress-bar">
                <div
                  className="upload-progress-fill"
                  style={{ width: `${uploadProgress.progress}%` }}
                />
              </div>
              <span className="upload-progress-text">
                {uploadProgress.progress}% - {uploadProgress.chunkInfo || 'Uploading...'}
              </span>
            </div>
          )}

          {recordedUrl && (
            <div className="recorded-preview">
              <p>Recording uploaded successfully!</p>
              <button
                className="play-btn"
                onClick={() => window.open(recordedUrl, '_blank')}
              >
                <MdPlayArrow /> View Recording
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RecordingModal;

