import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiPause, FiPlay } from 'react-icons/fi';
import { MdFastForward, MdFastRewind } from 'react-icons/md';
import './VideoPlayer.css';

const DEFAULT_SEEK_SECONDS = 3;
const SINGLE_CLICK_DELAY_MS = 250;
const SEEK_FLASH_DURATION_MS = 600;
const CONTROLS_BAR_HEIGHT_PX = 48;

export interface VideoPlayerProps extends Omit<React.VideoHTMLAttributes<HTMLVideoElement>, 'onClick' | 'onDoubleClick'> {
  seekSeconds?: number;
}

const VideoPlayer = React.forwardRef<HTMLVideoElement, VideoPlayerProps>(function VideoPlayer(
  { seekSeconds = DEFAULT_SEEK_SECONDS, className, children, src, controls = true, ...videoProps },
  forwardedRef,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const internalRef = useRef<HTMLVideoElement>(null);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showCenterControl, setShowCenterControl] = useState(false);
  const [seekFlash, setSeekFlash] = useState<'back' | 'forward' | null>(null);

  const setVideoRef = useCallback(
    (node: HTMLVideoElement | null) => {
      internalRef.current = node;
      if (typeof forwardedRef === 'function') {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const getVideo = () => internalRef.current;

  const syncPlayingState = useCallback(() => {
    const video = getVideo();
    if (video) {
      setIsPlaying(!video.paused);
    }
  }, []);

  useEffect(() => {
    const video = getVideo();
    if (!video) return undefined;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);

    setIsPlaying(!video.paused);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
    };
  }, [src]);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
      if (seekFlashTimerRef.current) clearTimeout(seekFlashTimerRef.current);
    };
  }, []);

  const clearPendingClick = useCallback(() => {
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
  }, []);

  const isClickOnNativeControls = useCallback((clientY: number) => {
    const video = getVideo();
    if (!video || !controls) return false;

    const rect = video.getBoundingClientRect();
    return clientY > rect.bottom - CONTROLS_BAR_HEIGHT_PX;
  }, [controls]);

  const togglePlayPause = useCallback(() => {
    const video = getVideo();
    if (!video) return;

    if (video.paused) {
      void video.play();
    } else {
      video.pause();
    }
    setShowCenterControl(true);
  }, []);

  const seekBy = useCallback(
    (direction: 'back' | 'forward') => {
      const video = getVideo();
      if (!video) return;

      const delta = direction === 'back' ? -seekSeconds : seekSeconds;
      const nextTime = Math.min(Math.max(video.currentTime + delta, 0), video.duration || Infinity);
      video.currentTime = nextTime;

      setSeekFlash(direction);
      if (seekFlashTimerRef.current) clearTimeout(seekFlashTimerRef.current);
      seekFlashTimerRef.current = setTimeout(() => setSeekFlash(null), SEEK_FLASH_DURATION_MS);
    },
    [seekSeconds],
  );

  const handlePlayAreaClick = useCallback(
    (e: React.MouseEvent) => {
      if (isClickOnNativeControls(e.clientY)) return;

      e.preventDefault();
      e.stopPropagation();
      clearPendingClick();

      clickTimerRef.current = setTimeout(() => {
        clickTimerRef.current = null;
        togglePlayPause();
      }, SINGLE_CLICK_DELAY_MS);
    },
    [clearPendingClick, isClickOnNativeControls, togglePlayPause],
  );

  const handlePlayAreaDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isClickOnNativeControls(e.clientY)) return;

      e.preventDefault();
      e.stopPropagation();
      clearPendingClick();

      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const clickX = e.clientX - rect.left;
      const isLeftHalf = clickX < rect.width / 2;
      seekBy(isLeftHalf ? 'back' : 'forward');
    },
    [clearPendingClick, isClickOnNativeControls, seekBy],
  );

  const handleCenterControlClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      clearPendingClick();
      togglePlayPause();
    },
    [clearPendingClick, togglePlayPause],
  );

  const showOverlay = isHovered || showCenterControl || seekFlash !== null;

  return (
    <div
      ref={containerRef}
      className="video-player-container"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setShowCenterControl(false);
      }}
      onClick={handlePlayAreaClick}
      onDoubleClick={handlePlayAreaDoubleClick}
    >
      <video
        ref={setVideoRef}
        className={['video-player-element', className].filter(Boolean).join(' ')}
        src={src}
        controls={controls}
        onClick={handlePlayAreaClick}
        onDoubleClick={handlePlayAreaDoubleClick}
        onLoadedMetadata={syncPlayingState}
        {...videoProps}
      >
        {children}
      </video>

      {showOverlay && (
        <div className="video-player-overlay" aria-hidden="true">
          {seekFlash === 'back' && (
            <div className="video-player-seek-flash video-player-seek-flash--left">
              <MdFastRewind />
              <span>{seekSeconds}</span>
            </div>
          )}

          {seekFlash === 'forward' && (
            <div className="video-player-seek-flash video-player-seek-flash--right">
              <MdFastForward />
              <span>{seekSeconds}</span>
            </div>
          )}

          {isHovered && !seekFlash && (
            <>
              <div className="video-player-seek-hint video-player-seek-hint--left">
                <MdFastRewind />
                <span>{seekSeconds}s</span>
              </div>
              <div className="video-player-seek-hint video-player-seek-hint--right">
                <MdFastForward />
                <span>{seekSeconds}s</span>
              </div>
            </>
          )}

          {(isHovered || showCenterControl) && !seekFlash && (
            <button
              type="button"
              className="video-player-center-control"
              onClick={handleCenterControlClick}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <FiPause /> : <FiPlay />}
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export default VideoPlayer;
