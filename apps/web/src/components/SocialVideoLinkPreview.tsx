import { FiPlay } from 'react-icons/fi';
import { isPortraitSocialType } from '../utils/articleMedia';
import { getSocialTypeLabel, parseSocialVideo, type SocialVideoType } from '../utils/socialEmbed';
import './AddMediaModal.css';

interface SocialVideoLinkPreviewProps {
  url: string;
  socialType?: SocialVideoType;
  showValidLabel?: boolean;
  compact?: boolean;
}

const SocialVideoLinkPreview = ({
  url,
  socialType,
  showValidLabel = true,
  compact = false,
}: SocialVideoLinkPreviewProps) => {
  const parsed = parseSocialVideo(url, socialType);

  if (!parsed) {
    if (!url.trim()) return null;
    return <div className="youtube-preview-error">Invalid social video URL</div>;
  }

  const wrapperClass = [
    'youtube-preview-wrapper',
    compact ? 'youtube-preview-wrapper--compact' : '',
    isPortraitSocialType(parsed.type) ? 'youtube-preview-wrapper--portrait' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`youtube-preview-container${compact ? ' youtube-preview-container--compact' : ''}`}>
      <div className={wrapperClass}>
        {parsed.type !== 'youtube' ? (
          <iframe
            src={parsed.embedUrl}
            title={`${getSocialTypeLabel(parsed.type)} preview`}
            className="youtube-preview-img"
            style={{ border: 0 }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : parsed.thumbnailUrl ? (
          <img src={parsed.thumbnailUrl} alt="Video thumbnail" className="youtube-preview-img" />
        ) : (
          <div
            className="youtube-preview-img"
            style={{ display: 'grid', placeItems: 'center', background: '#111827', color: '#fff' }}
          >
            {getSocialTypeLabel(parsed.type)}
          </div>
        )}
        <div className="youtube-play-icon">
          <FiPlay />
        </div>
      </div>
      {showValidLabel && (
        <div className="youtube-preview-info">
          <span className="youtube-preview-valid">{`Valid ${getSocialTypeLabel(parsed.type)} link`}</span>
        </div>
      )}
    </div>
  );
};

export default SocialVideoLinkPreview;
