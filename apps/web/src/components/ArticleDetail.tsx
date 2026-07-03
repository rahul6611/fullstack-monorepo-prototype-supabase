import React, { useState } from "react";
import "./ArticleDetail.css";
import { FiPlay, FiPause } from "react-icons/fi";
import VideoPlayer from "./VideoPlayer";
import PdfViewer from "./PdfViewer";
import SocialVideoEmbed from "./SocialVideoEmbed";
import type { ArticleData, ArticleSection } from "../types/article";

interface ArticleDetailProps {
  articleData: ArticleData;
}

function ArticleDetail({ articleData }: ArticleDetailProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const { title, bannerImage, bannerVideo, bannerEmbedUrl, bannerSocialType, sections } = articleData;

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  if (!articleData) return <div className="song-detail">No article data available</div>;

  const hasHeaderEmbed = !!(bannerEmbedUrl && bannerSocialType);
  const hasHeaderMedia = !!(bannerImage || bannerVideo || hasHeaderEmbed);
  const sortedSections = [...(sections ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const renderParagraph = (text: string, key: string) => {
    const isHtml = /<[a-z][\s\S]*>/i.test(text);
    if (isHtml) {
      return (
        <div
          key={key}
          className="article-paragraph article-paragraph-rich"
          dangerouslySetInnerHTML={{ __html: text }}
        />
      );
    }
    return (
      <p key={key} className="article-paragraph">
        {text}
      </p>
    );
  };

  const isMediaSection = (type: string) =>
    ["image", "content-media", "video", "pdf", "image-grid"].includes(type);

  const renderSection = (section: ArticleSection, index: number) => {
    const key = section.id || `section-${index}`;
    const isMedia = isMediaSection(section.type);

    const inner = (() => {
      switch (section.type) {
        case "image":
        case "content-media":
          if (!section.src) return null;
          if (section.mediaType === "embed" && section.socialType) {
            return (
              <SocialVideoEmbed
                url={section.src}
                socialType={section.socialType}
                title={section.alt || `Embedded video ${index + 1}`}
              />
            );
          }
          if (section.mediaType === "video") {
            return (
              <div className="article-video-container">
                <VideoPlayer controls className="article-video">
                  <source src={section.src} type="video/mp4" />
                </VideoPlayer>
              </div>
            );
          }
          return (
            <div className="article-image-container">
              <img
                src={section.src}
                alt={section.alt || `Image ${index + 1}`}
                className="article-image"
              />
            </div>
          );

        case "image-grid":
          return (
            <div className="article-image-grid">
              {section.images?.map((img, i) => (
                <div key={i} className="grid-image-item">
                  <div className="grid-image-wrapper">
                    <img src={img.src} alt={img.alt || `Image ${i + 1}`} className="grid-image" />
                  </div>
                  {img.caption && <p className="image-caption">{img.caption}</p>}
                </div>
              ))}
            </div>
          );

        case "subtitle":
          return <h2 className="article-subtitle">{section.text}</h2>;

        case "paragraph":
          return renderParagraph(section.text || "", key);

        case "pdf":
          return section.src ? (
            <div className="article-pdf-section">
              <PdfViewer url={section.src} />
            </div>
          ) : null;

        case "notation-table":
          if (!section.data?.sections?.length) return null;
          return (
            <div className="article-notation-section">
              <div className="notation-grid-container">
                <table className="notation-grid-table">
                  <thead>
                    <tr>
                      <th className="beat-label">Beat No.</th>
                      {section.data.sections[0].bol.map((_, i) => (
                        <th key={i} className={Math.floor(i / 4) % 2 === 0 ? "white-col" : "gray-col"}>
                          {i + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.data.sections.map((sec, sectionIndex) => (
                      <React.Fragment key={sectionIndex}>
                        {sec.bol.some((val) => val !== "") && (
                          <tr>
                            <td className="row-label">Bol</td>
                            {sec.bol.map((val, i) => (
                              <td key={i} className={Math.floor(i / 4) % 2 === 0 ? "white-col" : "gray-col"}>
                                {val}
                              </td>
                            ))}
                          </tr>
                        )}
                        <tr>
                          <td className="row-label">Lyric</td>
                          {sec.lyric.map((val, i) => (
                            <td key={i} className={Math.floor(i / 4) % 2 === 0 ? "white-col" : "gray-col"}>
                              {val}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="row-label">Notation</td>
                          {sec.notation.map((val, i) => (
                            <td key={i} className={Math.floor(i / 4) % 2 === 0 ? "white-col" : "gray-col"}>
                              {val}
                            </td>
                          ))}
                        </tr>
                        {sectionIndex < section.data!.sections.length - 1 && (
                          <tr className="spacer-row">
                            <td colSpan={sec.bol.length + 1}></td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );

        case "audio":
          return (
            <div className="article-audio-player">
              <button type="button" className="audio-play-btn-small" onClick={handlePlayPause}>
                {isPlaying ? <FiPause size={20} /> : <FiPlay size={20} />}
              </button>
              <div className="audio-waveform">
                <svg className="waveform-svg" viewBox="0 0 100 40" preserveAspectRatio="none">
                  {[...Array(50)].map((_, i) => {
                    const height = Math.random() * 30 + 5;
                    return (
                      <rect
                        key={i}
                        x={i * 2}
                        y={(40 - height) / 2}
                        width="1.5"
                        height={height}
                        fill="#c4b5fd"
                        rx="0.5"
                      />
                    );
                  })}
                </svg>
              </div>
              <span className="audio-duration">{section.duration}</span>
            </div>
          );

        case "video":
          return (
            <div className="article-video-container">
              <VideoPlayer controls className="article-video">
                <source src={section.src} type="video/mp4" />
              </VideoPlayer>
            </div>
          );

        case "list":
          return (
            <ul className="article-list">
              {section.items?.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          );

        default:
          return null;
      }
    })();

    if (!inner) return null;

    return (
      <div
        key={key}
        className={`article-block ${isMedia ? "article-block--media" : "article-block--text"}`}
      >
        {inner}
      </div>
    );
  };

  return (
    <div className="article-detail">
      <div className="article-body">
        <header className="article-header-meta">
          <h1 className="article-title">{title}</h1>
          {articleData.description && (
            <p className="article-lead">{articleData.description}</p>
          )}
        </header>
      </div>

      {hasHeaderMedia && (
        <div className={`article-hero ${hasHeaderEmbed ? "article-hero--embed" : ""}`}>
          {hasHeaderEmbed ? (
            <SocialVideoEmbed
              url={bannerEmbedUrl!}
              socialType={bannerSocialType}
              title={title}
            />
          ) : bannerVideo ? (
            <video className="article-hero-media" poster={bannerImage || undefined} controls playsInline>
              <source src={bannerVideo} type="video/mp4" />
            </video>
          ) : (
            <img src={bannerImage} alt={title} className="article-hero-media" />
          )}
        </div>
      )}

      <div className="article-blocks">
        {sortedSections.map((section, index) => renderSection(section, index))}
      </div>
    </div>
  );
}

export default ArticleDetail;
