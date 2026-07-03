import { isPortraitSocialType } from '../utils/articleMedia';
import { parseSocialVideo, getSocialTypeLabel, type SocialVideoType } from '../utils/socialEmbed';

interface SocialVideoEmbedProps {
  url: string;
  socialType?: SocialVideoType;
  title?: string;
  className?: string;
}

const SocialVideoEmbed = ({ url, socialType, title, className = 'article-social-embed' }: SocialVideoEmbedProps) => {
  const parsed = parseSocialVideo(url, socialType);
  if (!parsed) {
    return (
      <p className="article-social-embed-error">
        {`Invalid ${getSocialTypeLabel(socialType || 'youtube')} URL`}
      </p>
    );
  }

  const embedClass = [
    className,
    isPortraitSocialType(parsed.type) ? 'article-social-embed--portrait' : 'article-social-embed--landscape',
  ].join(' ');

  return (
    <div className={embedClass}>
      <iframe
        src={parsed.embedUrl}
        title={title || `${getSocialTypeLabel(parsed.type)} video`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        frameBorder="0"
      />
    </div>
  );
};

export default SocialVideoEmbed;
