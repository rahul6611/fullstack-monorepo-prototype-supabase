import { supabase } from '../config/supabase';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

// LocalStorage keys
const RECORDING_CHUNKS_KEY = "recordingChunks";
const RECORDING_METADATA_KEY = "recordingMetadata";

export interface MediaItem {
  id: string;
  url: string;
  type: string;
  fileName: string;
  fileSize: number;
  cloudinaryPublicId?: string;
  createdAt: any;
}

export interface UploadProgress {
  id: string;
  name: string;
  progress: number;
  status: 'uploading' | 'completed' | 'failed' | 'recovering';
  chunkInfo?: string;
  error?: string;
}

export interface RecordingMetadata {
  id: string;
  fileName: string;
  mediaType: MediaType;
  timestamp: number;
  chunkCount: number;
}

export type MediaType = 'video' | 'audio' | 'image' | 'pdf';

// ============= LocalStorage Functions =============

export const saveToLocalStorage = (
  chunks: Blob[],
  recordingId: string,
  mediaType: MediaType
): void => {
  try {
    const metadata: RecordingMetadata = {
      id: recordingId,
      fileName: `${mediaType}_${Date.now()}.webm`,
      mediaType: mediaType,
      timestamp: Date.now(),
      chunkCount: chunks.length,
    };

    const promises = chunks.map(chunk => {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(chunk);
      });
    });

    Promise.all(promises).then(base64Chunks => {
      localStorage.setItem(RECORDING_CHUNKS_KEY, JSON.stringify(base64Chunks));
      localStorage.setItem(RECORDING_METADATA_KEY, JSON.stringify(metadata));
      console.log(`💾 Saved ${base64Chunks.length} chunks to localStorage`);
    });
  } catch (error) {
    console.error('❌ Failed to save to localStorage:', error);
  }
};

export const checkPendingRecovery = (): RecordingMetadata | null => {
  try {
    const metadataStr = localStorage.getItem(RECORDING_METADATA_KEY);
    const chunksStr = localStorage.getItem(RECORDING_CHUNKS_KEY);

    if (metadataStr && chunksStr) {
      const metadata: RecordingMetadata = JSON.parse(metadataStr);
      console.log(`🔄 Found pending recovery: ${metadata.fileName} (${metadata.chunkCount} chunks)`);
      return metadata;
    }
    return null;
  } catch (error) {
    console.error('Error checking pending recovery:', error);
    return null;
  }
};

export const recoverFromLocalStorage = async (
  metadata: RecordingMetadata,
  onProgress: (progress: UploadProgress) => void
): Promise<{ secure_url: string; public_id: string }> => {
  const uploadId = `recovery_${Date.now()}`;

  onProgress({
    id: uploadId,
    name: metadata.fileName,
    progress: 0,
    status: 'recovering',
    chunkInfo: `🔄 Recovering ${metadata.chunkCount} chunks`,
  });

  const chunksStr = localStorage.getItem(RECORDING_CHUNKS_KEY);
  if (!chunksStr) throw new Error('No chunks found');

  const base64Chunks: string[] = JSON.parse(chunksStr);

  const blobs = await Promise.all(
    base64Chunks.map(async (base64) => {
      const response = await fetch(base64);
      return await response.blob();
    })
  );

  const blob = new Blob(blobs, {
    type: metadata.mediaType === 'video' ? 'video/webm' : 'audio/webm'
  });
  const file = new File([blob], metadata.fileName, {
    type: metadata.mediaType === 'video' ? 'video/webm' : 'audio/webm'
  });

  const cloudinaryResponse = await uploadToCloudinary(file, (percent) => {
    onProgress({
      id: uploadId,
      name: metadata.fileName,
      progress: Math.round(percent * 0.9),
      status: 'recovering',
      chunkInfo: `☁️ Uploading: ${percent}%`,
    });
  });

  await saveToFirebase(cloudinaryResponse, metadata.fileName, file.size, metadata.mediaType);

  localStorage.removeItem(RECORDING_CHUNKS_KEY);
  localStorage.removeItem(RECORDING_METADATA_KEY);

  return cloudinaryResponse;
};

export const dismissRecovery = (): void => {
  localStorage.removeItem(RECORDING_CHUNKS_KEY);
  localStorage.removeItem(RECORDING_METADATA_KEY);
};

// ============= Upload Functions =============

export const uploadToCloudinary = async (
  file: File,
  onProgress: (percent: number) => void
): Promise<{ secure_url: string; public_id: string; type: string }> => {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percentComplete = Math.round((e.loaded / e.total) * 100);
        onProgress(percentComplete);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        try {
          const response = JSON.parse(xhr.responseText);
          console.log('✅ Cloudinary upload successful:', response.secure_url);
          resolve({
            secure_url: response.secure_url,
            public_id: response.public_id,
            type: file.type.startsWith('video') ? 'video' :
              file.type.startsWith('audio') ? 'audio' :
                file.type.startsWith('image') ? 'image' : 'auto'
          });
        } catch (error) {
          reject(new Error('Failed to parse Cloudinary response'));
        }
      } else {
        console.error(`❌ Cloudinary error ${xhr.status}:`, xhr.responseText);
        reject(new Error(`Upload failed: ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Network error during upload'));
    });

    const resourceType = file.type.startsWith('video') ? 'video' :
      file.type.startsWith('audio') ? 'video' :
        file.type.startsWith('image') ? 'image' :
          file.type === 'application/pdf' ? 'image' : 'auto';

    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`);
    xhr.send(formData);
  });
};

export const uploadChunkToCloudinaryChunked = async (
  chunk: Blob,
  chunkIndex: number,
  recordingId: string,
  uploadId?: string
): Promise<void> => {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    
    // For chunked upload, we need to send the chunk as part of a larger file
    const fileName = `recording_${recordingId}.webm`;
    formData.append('file', chunk, fileName);
    formData.append('upload_preset', UPLOAD_PRESET);
    
    // Generate or use existing upload ID for this recording session
    const cloudinaryUploadId = uploadId || `upload_${recordingId}_${Date.now()}`;
    
    const xhr = new XMLHttpRequest();
    
    // Set headers for chunked upload
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`);
    
    // Add custom headers for chunk tracking
    const chunkSize = chunk.size;
    const chunkStart = chunkIndex * chunkSize;
    const chunkEnd = chunkStart + chunkSize - 1;
    
    // Cloudinary chunked upload headers
    xhr.setRequestHeader('X-Unique-Upload-Id', cloudinaryUploadId);
    xhr.setRequestHeader('Content-Range', `bytes ${chunkStart}-${chunkEnd}/*`);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        console.log(`⚡ Chunk ${chunkIndex + 1} upload progress: ${percent}%`);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status === 200 || xhr.status === 206) { // 206 = Partial Content
        try {
          JSON.parse(xhr.responseText);
          console.log(`✅ Chunk ${chunkIndex + 1} uploaded successfully`);
          resolve();
        } catch (error) {
          console.log(`✅ Chunk ${chunkIndex + 1} uploaded (partial)`);
          resolve(); // Still resolve as chunk was accepted
        }
      } else {
        console.error(`❌ Chunk ${chunkIndex + 1} failed:`, xhr.responseText);
        reject(new Error(`Chunk upload failed: ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => {
      console.error(`❌ Network error uploading chunk ${chunkIndex + 1}`);
      reject(new Error('Network error during chunk upload'));
    });

    console.log(`⚡ Uploading chunk ${chunkIndex + 1} (${chunkSize} bytes) - Range: ${chunkStart}-${chunkEnd}`);
    xhr.send(formData);
  });
};

export const saveToFirebase = async (
  cloudinaryResponse: { secure_url: string; public_id: string },
  fileName: string,
  fileSize: number,
  type: string
): Promise<string> => {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    const dbData = {
      url: cloudinaryResponse.secure_url,
      type: type,
      file_name: fileName,
      file_size: fileSize,
      cloudinary_public_id: cloudinaryResponse.public_id,
      uploaded_by: user?.id || null,
    };

    const { data, error } = await supabase.from('media').insert(dbData).select('id').single();
    if (error) throw error;
    console.log('✅ Supabase media save successful, ID:', data.id);
    return data.id;
  } catch (error: any) {
    console.error('❌ Supabase media save failed:', error);
    throw new Error(`Supabase error: ${error.message || 'Unknown error'}`);
  }
};

export const deleteMediaFromFirebase = async (mediaId: string): Promise<void> => {
  try {
    const { error } = await supabase.from('media').delete().eq('id', mediaId);
    if (error) throw error;
    console.log('✅ Media deleted from Supabase');
  } catch (error: any) {
    console.error('❌ Delete failed:', error);
    throw new Error(`Delete error: ${error.message || 'Unknown error'}`);
  }
};

// ============= Camera/Recording Functions =============

// Helper function to detect iOS Safari
const isIOSSafari = (): boolean => {
  const ua = navigator.userAgent || navigator.vendor || (window as any).opera;
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
  const isSafari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|OPiOS/.test(ua);
  return isIOS && isSafari;
};

/** Mime type for MediaRecorder that includes audio on iOS Safari (Safari uses MP4, not WebM). */
export const getRecordingMimeType = (mediaType: MediaType): string => {
  if (mediaType === 'image' || mediaType === 'pdf') return 'image/png'; // PDFs are handled separately but for recording purposes return image/png as fallback
  const isSafari = typeof navigator !== 'undefined' && /Safari/.test(navigator.userAgent || '') && !/Chrome|CriOS|FxiOS|OPiOS/.test(navigator.userAgent || '');
  if (mediaType === 'video') {
    if (isSafari) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.('video/mp4'))
        return 'video/mp4';
      return 'video/mp4'; // Safari uses MP4 even when isTypeSupported is missing
    }
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.('video/webm;codecs=vp8,opus'))
      return 'video/webm;codecs=vp8,opus';
    return 'video/webm';
  }
  if (mediaType === 'audio') {
    if (isSafari) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.('audio/mp4'))
        return 'audio/mp4';
      return 'audio/mp4';
    }
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.('audio/webm;codecs=opus'))
      return 'audio/webm;codecs=opus';
    return 'audio/webm';
  }
  return (mediaType === 'video' || (mediaType as string) === 'pdf') ? 'video/webm' : 'audio/webm';
};

// Helper function to check if HTTPS is being used
const isSecureContext = (): boolean => {
  return window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
};

export const startCamera = async (
  mediaType: MediaType,
  videoRef?: HTMLVideoElement | null
): Promise<MediaStream> => {
  const iosSafari = isIOSSafari();
  const secureContext = isSecureContext();

  // iOS/iPhone requires HTTPS – mediaDevices is unavailable over HTTP
  if (!secureContext) {
    throw new Error(
      'Microphone access requires HTTPS on iPhone. ' +
      'You are using HTTP. To fix: run the app with HTTPS (e.g. "npm run dev" with Vite configured for HTTPS), ' +
      'then open https://192.168.1.13:5173 in Safari on your iPhone. ' +
      'You may need to accept the browser security warning for the self-signed certificate.'
    );
  }

  // Check if getUserMedia is available
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Camera/microphone access is not supported in this browser. Try using Safari (not an in-app browser).');
  }

  // Check permissions first (skip on iOS Safari as Permissions API is not fully supported)
  if (!iosSafari) {
    try {
      if (mediaType === 'video' || mediaType === 'image') {
        const cameraPermission = await navigator.permissions.query({ name: 'camera' as PermissionName });
        if (cameraPermission.state === 'denied') {
          throw new Error('Camera permission denied. Please enable camera access in your browser settings.');
        }
      }
      if (mediaType === 'video' || mediaType === 'audio') {
        const micPermission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        if (micPermission.state === 'denied') {
          throw new Error('Microphone permission denied. Please enable microphone access in your browser settings.');
        }
      }
    } catch (permError) {
      // Permissions API might not be available, continue anyway
      console.warn('Permission check failed, continuing:', permError);
    }
  }

  const constraints = mediaType === 'video' || mediaType === 'image'
    ? {
      video: {
        facingMode: 'user',
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      // Request microphone explicitly for video so iOS Safari records audio (required for video+audio)
      audio: mediaType === 'video' ? {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      } : false,
    }
    : { audio: true };

  console.log(`🎤 Requesting ${mediaType} access...`);
  
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    console.log(`✅ ${mediaType} access granted`);

    if ((mediaType === 'video' || mediaType === 'image') && videoRef) {
      setTimeout(() => {
        if (videoRef && stream) {
          videoRef.srcObject = stream;
          videoRef.muted = true;
          videoRef.play().catch(err => {
            console.error('Video play error:', err);
            // Try to handle video play errors gracefully
            if (err.name === 'NotAllowedError') {
              console.warn('Video autoplay blocked, user interaction required');
            }
          });
        }
      }, 100);
    }

    return stream;
  } catch (err: any) {
    console.error('Media access error:', err);
    
    // Provide user-friendly error messages
    let errorMessage = `Unable to access ${mediaType}. `;
    
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      if (iosSafari) {
        errorMessage += 'Permission denied. On iPhone/iPad Safari, please:\n' +
          '1. Tap "Allow" when prompted for microphone access\n' +
          '2. If you previously denied, go to Settings > Safari > Microphone and enable for this site\n' +
          '3. Ensure you are using HTTPS (not HTTP) – try refreshing the page';
      } else {
        errorMessage += 'Permission denied. Please allow camera/microphone access in your browser settings.';
      }
    } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      errorMessage += 'No camera/microphone found. Please connect a device.';
    } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      errorMessage += 'Camera/microphone is already in use by another application. Please close other apps using the camera.';
    } else if (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError') {
      errorMessage += 'Camera/microphone does not support the required settings.';
    } else if (err.name === 'NotSupportedError') {
      errorMessage += 'Camera/microphone access is not supported in this browser.';
    } else {
      errorMessage += `Error: ${err.message || 'Unknown error'}`;
    }
    
    throw new Error(errorMessage);
  }
};

export const stopCamera = (stream: MediaStream | null, videoRef?: HTMLVideoElement | null): void => {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
  }
  if (videoRef) {
    videoRef.srcObject = null;
  }
};

export const capturePhoto = async (
  videoRef: HTMLVideoElement,
  onProgress: (progress: UploadProgress) => void,
  onComplete: (url: string) => void,
  onError: (error: string) => void
): Promise<void> => {
  if (!videoRef) {
    onError('Camera not ready');
    return;
  }

  const uploadId = `photo_${Date.now()}`;
  
  try {
    const video = videoRef;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get canvas context');
    
    ctx.drawImage(video, 0, 0);
    
    onProgress({
      id: uploadId,
      name: `photo_${Date.now()}.png`,
      progress: 0,
      status: 'uploading',
      chunkInfo: '📸 Processing...',
    });

    canvas.toBlob(async (blob) => {
      if (!blob) throw new Error('Failed to create photo blob');

      const fileName = `photo_${Date.now()}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      const cloudinaryResponse = await uploadToCloudinary(file, (percent) => {
        onProgress({
          id: uploadId,
          name: fileName,
          progress: percent,
          status: 'uploading',
          chunkInfo: `☁️ Uploading: ${percent}%`,
        });
      });

      await saveToFirebase(cloudinaryResponse, fileName, file.size, 'image');

      onProgress({
        id: uploadId,
        name: fileName,
        progress: 100,
        status: 'completed',
        chunkInfo: '✅ Photo uploaded!',
      });

      onComplete(cloudinaryResponse.secure_url);
    }, 'image/png', 0.95);

  } catch (error: any) {
    console.error('❌ Photo capture failed:', error);
    onError(error.message || 'Photo capture failed');
  }
};

export const createMediaRecorder = (
  stream: MediaStream,
  mediaType: MediaType,
  onDataAvailable: (chunk: Blob) => void,
  onStop: () => void
): MediaRecorder => {
  const mimeType = getRecordingMimeType(mediaType);
  const options: MediaRecorderOptions = {};
  if (mediaType !== 'image' && (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported || MediaRecorder.isTypeSupported(mimeType))) {
    options.mimeType = mimeType;
  }
  const mediaRecorder = new MediaRecorder(stream, options);
  
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) {
      console.log(`📦 Data available: ${e.data.size} bytes`);
      onDataAvailable(e.data);
    }
  };

  mediaRecorder.onstop = () => {
    console.log('🛑 MediaRecorder onstop event fired');
    try {
      onStop();
    } catch (error) {
      console.error('❌ Error in onstop callback:', error);
    }
  };

  mediaRecorder.onerror = (event: any) => {
    console.error('❌ MediaRecorder error:', event.error);
  };

  return mediaRecorder;
};

export const startRecording = (
  mediaRecorder: MediaRecorder,
  interval: number = 2000
): void => {
  mediaRecorder.start(interval);
  console.log(`🔴 Recording started`);
};

export const stopRecording = (mediaRecorder: MediaRecorder | null): void => {
  if (mediaRecorder) {
    if (mediaRecorder.state === 'recording') {
      console.log('⏹️ Stopping recording...');
      // Request any remaining data before stopping
      try {
        mediaRecorder.requestData();
      } catch (e) {
        console.warn('Could not request data:', e);
      }
      mediaRecorder.stop();
    } else if (mediaRecorder.state === 'paused') {
      console.log('⏹️ Resuming and stopping recording...');
      mediaRecorder.resume();
      try {
        mediaRecorder.requestData();
      } catch (e) {
        console.warn('Could not request data:', e);
      }
      mediaRecorder.stop();
    } else {
      console.log(`⏹️ MediaRecorder state is: ${mediaRecorder.state}`);
    }
  } else {
    console.warn('⏹️ No MediaRecorder to stop');
  }
};

export const handleFileUpload = async (
  file: File,
  onProgress: (progress: UploadProgress) => void,
  onComplete: (url: string, type: string) => void,
  onError: (error: string) => void
): Promise<void> => {
  const uploadId = `${Date.now()}_${file.name}`;

  onProgress({
    id: uploadId,
    name: file.name,
    progress: 0,
    status: 'uploading',
    chunkInfo: '☁️ Uploading...',
  });

  try {
    const cloudinaryResponse = await uploadToCloudinary(file, (percent) => {
      onProgress({
        id: uploadId,
        name: file.name,
        progress: percent,
        status: 'uploading',
        chunkInfo: `☁️ Uploading: ${percent}%`,
      });
    });

    const fileType = file.type.startsWith('video') ? 'video' :
      file.type.startsWith('audio') ? 'audio' :
        file.type === 'application/pdf' ? 'pdf' : 'image';

    if (file.size > 50 * 1024 * 1024) {
      throw new Error('File size exceeds 50MB limit');
    }

    onProgress({
      id: uploadId,
      name: file.name,
      progress: 100,
      status: 'completed',
      chunkInfo: '✅ Completed!',
    });

    onComplete(cloudinaryResponse.secure_url, fileType);
  } catch (error: any) {
    console.error('❌ Upload failed:', error);
    onError(error.message || 'Upload failed');
    onProgress({
      id: uploadId,
      name: file.name,
      progress: 0,
      status: 'failed',
      error: error.message || 'Upload failed',
    });
  }
};

/**
 * Uploads a file to Cloudinary and reports progress, but DOES NOT save to Firebase.
 * Use this when the caller persists the media elsewhere (e.g. raag/bandish media collections).
 */
export const handleFileUploadCloudinaryOnly = async (
  file: File,
  onProgress: (progress: UploadProgress) => void,
  onComplete: (result: { url: string; type: MediaType; publicId: string; fileName: string; fileSize: number }) => void,
  onError: (error: string) => void
): Promise<void> => {
  const uploadId = `${Date.now()}_${file.name}`;

  onProgress({
    id: uploadId,
    name: file.name,
    progress: 0,
    status: 'uploading',
    chunkInfo: '☁️ Uploading...',
  });

  try {
    const cloudinaryResponse = await uploadToCloudinary(file, (percent) => {
      onProgress({
        id: uploadId,
        name: file.name,
        progress: percent,
        status: 'uploading',
        chunkInfo: `☁️ Uploading: ${percent}%`,
      });
    });

    const mediaType = getMediaTypeFromFile(file);

    if (file.size > 50 * 1024 * 1024) {
      throw new Error('File size exceeds 50MB limit');
    }

    onProgress({
      id: uploadId,
      name: file.name,
      progress: 100,
      status: 'completed',
      chunkInfo: '✅ Completed!',
    });

    onComplete({
      url: cloudinaryResponse.secure_url,
      type: mediaType,
      publicId: cloudinaryResponse.public_id,
      fileName: file.name,
      fileSize: file.size,
    });
  } catch (error: any) {
    console.error('❌ Upload failed:', error);
    onError(error.message || 'Upload failed');
    onProgress({
      id: uploadId,
      name: file.name,
      progress: 0,
      status: 'failed',
      error: error.message || 'Upload failed',
    });
  }
};

/**
 * Uploads recording chunks to Cloudinary and reports progress, but DOES NOT save to Firebase.
 * Use this when the caller persists the media elsewhere (e.g. raag/bandish media collections).
 */
export const processRecordingChunksCloudinaryOnly = async (
  chunks: Blob[],
  mediaType: MediaType,
  fileName: string,
  onProgress: (progress: UploadProgress) => void,
  onComplete: (result: { url: string; publicId: string; fileName: string; fileSize: number; type: MediaType }) => void,
  onError: (error: string) => void
): Promise<void> => {
  const uploadId = `recording_${Date.now()}`;

  onProgress({
    id: uploadId,
    name: fileName,
    progress: 0,
    status: 'uploading',
    chunkInfo: '🔄 Preparing recording...',
  });

  const blob = new Blob(chunks, {
    type: mediaType === 'video' ? 'video/webm' : 'audio/webm',
  });
  const file = new File([blob], fileName, {
    type: mediaType === 'video' ? 'video/webm' : 'audio/webm',
  });

  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);

  try {
    const cloudinaryResponse = await uploadToCloudinary(file, (percent) => {
      onProgress({
        id: uploadId,
        name: fileName,
        progress: percent,
        status: 'uploading',
        chunkInfo: `☁️ Uploading: ${percent}% (${sizeMB} MB)`,
      });
    });

    onProgress({
      id: uploadId,
      name: fileName,
      progress: 100,
      status: 'completed',
      chunkInfo: `✅ Done! (${sizeMB} MB)`,
    });

    onComplete({
      url: cloudinaryResponse.secure_url,
      publicId: cloudinaryResponse.public_id,
      fileName,
      fileSize: file.size,
      type: mediaType,
    });
  } catch (error: any) {
    console.error('❌ Upload failed:', error);
    onError(error.message || 'Upload failed');
    onProgress({
      id: uploadId,
      name: fileName,
      progress: 0,
      status: 'failed',
      error: error.message || 'Upload failed',
    });
  }
};

export const processRecordingChunks = async (
  chunks: Blob[],
  mediaType: MediaType,
  fileName: string,
  onProgress: (progress: UploadProgress) => void,
  onComplete: (url: string) => void,
  onError: (error: string) => void
): Promise<void> => {
  const uploadId = `recording_${Date.now()}`;

  onProgress({
    id: uploadId,
    name: fileName,
    progress: 60,
    status: 'uploading',
    chunkInfo: '🔄 Creating final file...',
  });

  const blob = new Blob(chunks, {
    type: mediaType === 'video' ? 'video/webm' : 'audio/webm'
  });
  const file = new File([blob], fileName, {
    type: mediaType === 'video' ? 'video/webm' : 'audio/webm'
  });

  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
  console.log(`📤 Uploading final file: ${sizeMB} MB`);

  try {
    const cloudinaryResponse = await uploadToCloudinary(file, (percent) => {
      onProgress({
        id: uploadId,
        name: fileName,
        progress: 60 + (percent * 0.35),
        status: 'uploading',
        chunkInfo: `☁️ Final upload: ${percent}%`,
      });
    });

    await saveToFirebase(cloudinaryResponse, fileName, file.size, mediaType);

    onProgress({
      id: uploadId,
      name: fileName,
      progress: 100,
      status: 'completed',
      chunkInfo: `✅ Done! (${sizeMB} MB)`,
    });

    onComplete(cloudinaryResponse.secure_url);
  } catch (error: any) {
    console.error('❌ Upload failed:', error);
    onError(error.message || 'Upload failed');
    onProgress({
      id: uploadId,
      name: fileName,
      progress: 0,
      status: 'failed',
      error: error.message || 'Upload failed',
    });
  }
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

export const getMediaTypeFromFile = (file: File): MediaType => {
  if (file.type.startsWith('video')) return 'video';
  if (file.type.startsWith('audio')) return 'audio';
  if (file.type.startsWith('image')) return 'image';
  if (file.type === 'application/pdf') return 'pdf';
  return 'video'; // default
};

export const validateMediaFile = (file: File, allowedTypes: MediaType[]): boolean => {
  const fileType = getMediaTypeFromFile(file);
  return allowedTypes.includes(fileType);
};

export const getMimeType = (mediaType: MediaType): string => {
  switch (mediaType) {
    case 'video':
      return 'video/webm;codecs=vp8,opus';
    case 'audio':
      return 'audio/webm;codecs=opus';
    default:
      return 'video/webm;codecs=vp8,opus';
  }
};

export const createRecordingFileName = (mediaType: MediaType): string => {
  const mime = getRecordingMimeType(mediaType);
  const ext = mime.includes('mp4') ? 'mp4' : 'webm';
  return `${mediaType}_${Date.now()}.${ext}`;
};

export const createPhotoFileName = (): string => {
  return `photo_${Date.now()}.png`;
};

// ============= Chunked Recording Functions =============

export interface ChunkedRecordingConfig {
  recordingId: string;
  fileName: string;
  mediaType: MediaType;
  onChunkAvailable: (chunk: Blob, chunkIndex: number) => void;
  onProgress: (progress: UploadProgress) => void;
  onComplete: (url: string) => void;
  onError: (error: string) => void;
}

export const startChunkedRecording = async (
  stream: MediaStream,
  config: ChunkedRecordingConfig
): Promise<MediaRecorder> => {
  const { recordingId, fileName, mediaType, onChunkAvailable, onProgress, onComplete, onError } = config;
  const recordingMimeType = getRecordingMimeType(mediaType);
  const blobType = mediaType === 'video' ? (recordingMimeType.startsWith('video/') ? recordingMimeType : 'video/webm') : (recordingMimeType.startsWith('audio/') ? recordingMimeType : 'audio/webm');

  const MIN_CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
  const pendingChunks: Blob[] = [];
  let uploadedChunksCount = 0;
  const allChunks: Blob[] = [];
  let cloudinaryUploadId = ""; // Will be generated on first upload

  console.log(`🎬 Recording ${mediaType.toUpperCase()} with 5MB chunked upload (${blobType})`);

  onProgress({
    id: recordingId,
    name: fileName,
    progress: 0,
    status: 'uploading',
    chunkInfo: '🔴 Recording... (Accumulating 5MB chunks)',
  });

  const mediaRecorder = createMediaRecorder(
    stream,
    mediaType,
    (chunk) => {
      if (chunk.size > 0) {
        allChunks.push(chunk);
        pendingChunks.push(chunk);
        onChunkAvailable(chunk, allChunks.length - 1);
        
        const pendingSize = pendingChunks.reduce((sum, chunk) => sum + chunk.size, 0);
        const pendingSizeMB = (pendingSize / (1024 * 1024)).toFixed(2);

        console.log(`📦 Chunk added. Total chunks: ${allChunks.length}, Pending: ${pendingSizeMB} MB, Chunk size: ${chunk.size} bytes`);

        // Save to localStorage
        saveToLocalStorage(allChunks, recordingId, mediaType);

        // If accumulated chunks >= 5MB, upload them
        if (pendingSize >= MIN_CHUNK_SIZE) {
          const uploadBlob = new Blob(pendingChunks, { type: blobType });

          console.log(`⚡ Uploading chunk batch (${pendingSizeMB} MB)...`);

          onProgress({
            id: recordingId,
            name: fileName,
            progress: Math.min(uploadedChunksCount * 15, 50),
            status: 'uploading',
            chunkInfo: `⚡ Uploading batch ${uploadedChunksCount + 1} (${pendingSizeMB} MB)...`,
          });

          // Generate upload ID on first upload
          if (!cloudinaryUploadId) {
            cloudinaryUploadId = `upload_${recordingId}_${Date.now()}`;
          }

          uploadChunkToCloudinaryChunked(
            uploadBlob,
            uploadedChunksCount,
            recordingId,
            cloudinaryUploadId
          ).then(() => {
            uploadedChunksCount++;
            pendingChunks.length = 0; // Clear pending chunks
            
            onProgress({
              id: recordingId,
              name: fileName,
              progress: Math.min(uploadedChunksCount * 15, 50),
              status: 'uploading',
              chunkInfo: `✅ ${uploadedChunksCount} batches uploaded! Recording...`,
            });
          }).catch((error) => {
            console.error(`⚠️ Batch upload failed (saved locally):`, error);
          });
        } else {
          // Update UI with pending size
          onProgress({
            id: recordingId,
            name: fileName,
            progress: Math.min((pendingSize / MIN_CHUNK_SIZE) * 15, 15),
            status: 'uploading',
            chunkInfo: `💾 Accumulating... ${pendingSizeMB} MB / 5 MB`,
          });
        }
      }
    },
    async () => {
      console.log(`⏹️ Recording stopped. Finalizing...`);

      // Wait a bit to ensure all chunks are collected
      await new Promise(resolve => setTimeout(resolve, 500));

      // Check if we have any chunks
      if (allChunks.length === 0) {
        console.error('❌ No chunks recorded');
        onError('No recording data available');
        onProgress({
          id: recordingId,
          name: fileName,
          progress: 0,
          status: 'failed',
          error: 'No recording data available',
        });
        return;
      }

      onProgress({
        id: recordingId,
        name: fileName,
        progress: 60,
        status: 'uploading',
        chunkInfo: '🔄 Creating final file...',
      });

      // Upload any remaining pending chunks first
      if (pendingChunks.length > 0) {
        const pendingSizeMB = (pendingChunks.reduce((sum, chunk) => sum + chunk.size, 0) / (1024 * 1024)).toFixed(2);
        console.log(`📤 Uploading remaining ${pendingChunks.length} chunks (${pendingSizeMB} MB)...`);
        
        try {
          const uploadBlob = new Blob(pendingChunks, { type: blobType });

          if (!cloudinaryUploadId) {
            cloudinaryUploadId = `upload_${recordingId}_${Date.now()}`;
          }
          
          await uploadChunkToCloudinaryChunked(
            uploadBlob,
            uploadedChunksCount,
            recordingId,
            cloudinaryUploadId
          );
          uploadedChunksCount++;
          pendingChunks.length = 0;
        } catch (error) {
          console.error(`⚠️ Final batch upload failed (will merge with final file):`, error);
        }
      }

      // Upload final file (all chunks merged)
      const blob = new Blob(allChunks, { type: blobType });
      const file = new File([blob], fileName, { type: blobType });

      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      console.log(`📤 Uploading final file: ${sizeMB} MB (${allChunks.length} chunks)`);

      try {
        const cloudinaryResponse = await uploadToCloudinary(file, (percent) => {
          onProgress({
            id: recordingId,
            name: fileName,
            progress: 60 + (percent * 0.35),
            status: 'uploading',
            chunkInfo: `☁️ Final upload: ${percent}%`,
          });
        });

        await saveToFirebase(cloudinaryResponse, fileName, file.size, mediaType);

        localStorage.removeItem(RECORDING_CHUNKS_KEY);
        localStorage.removeItem(RECORDING_METADATA_KEY);
        cloudinaryUploadId = "";

        console.log(`✅ Complete! ${uploadedChunksCount} batches + final upload`);

        onProgress({
          id: recordingId,
          name: fileName,
          progress: 100,
          status: 'completed',
          chunkInfo: `✅ Done! (${sizeMB} MB, ${uploadedChunksCount} batches uploaded)`,
        });

        onComplete(cloudinaryResponse.secure_url);
      } catch (error: any) {
        console.error('❌ Upload failed:', error);
        onError(error.message || 'Upload failed');
        onProgress({
          id: recordingId,
          name: fileName,
          progress: 0,
          status: 'failed',
          error: error.message || 'Upload failed',
        });
      }
    }
  );

  mediaRecorder.start(2000);
  console.log(`🔴 Recording started (5MB batch uploads)`);

  return mediaRecorder;
};
