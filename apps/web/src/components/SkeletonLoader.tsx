import React from 'react';
import './SkeletonLoader.css';

interface SkeletonLoaderProps {
  count?: number;
  type?: 'card' | 'button' | 'text' | 'module-card' | 'detail-page' | 'exercise-collection-page' | 'article-detail-page' | 'article-editor-page';
  className?: string;
  style?: React.CSSProperties;
}

const SkeletonLoader = ({ count = 1, type = 'button', className = '', style }: SkeletonLoaderProps) => {
  if (type === 'module-card') {
    return (
      <>
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className="skeleton-module-card" aria-label="Loading module...">
            <div className="skeleton-module-image-container">
              <div className="skeleton-loader skeleton-image" />
              <div className="skeleton-difficulty-badge" />
            </div>
            <div className="skeleton-module-content">
              <div className="skeleton-loader skeleton-title" style={{ height: '24px', width: '80%', marginBottom: '12px' }} />
              <div className="skeleton-loader skeleton-text" style={{ height: '14px', width: '100%', marginBottom: '8px' }} />
              <div className="skeleton-loader skeleton-text" style={{ height: '14px', width: '90%', marginBottom: '8px' }} />
              <div className="skeleton-loader skeleton-text" style={{ height: '14px', width: '75%', marginBottom: '16px' }} />
              <div className="skeleton-module-stats">
                <div className="skeleton-loader skeleton-stat" style={{ height: '20px', width: '80px' }} />
                <div className="skeleton-loader skeleton-stat" style={{ height: '20px', width: '70px' }} />
                <div className="skeleton-loader skeleton-stat" style={{ height: '20px', width: '60px' }} />
              </div>
            </div>
          </div>
        ))}
      </>
    );
  }

  if (type === 'exercise-collection-page') {
    return (
      <div className="skeleton-exercise-collection-page" aria-label="Loading collection...">
        <header className="skeleton-collection-header">
          <div className="skeleton-header-left">
            <div className="skeleton-back-button" />
            <div className="skeleton-title" style={{ width: '220px', height: '28px' }} />
          </div>
          <div className="skeleton-add-exercise-btn" />
        </header>
        <div className="skeleton-collection-content">
          <aside className="skeleton-collection-sidebar">
            <div className="skeleton-sidebar-card">
              <div className="skeleton-sidebar-item">
                <div className="skeleton-stat-circle" />
                <div className="skeleton-stat-label" />
              </div>
              <div className="skeleton-sidebar-item">
                <div className="skeleton-stat-circle" />
                <div className="skeleton-stat-label" />
              </div>
              <div className="skeleton-sidebar-item">
                <div className="skeleton-stat-circle" />
                <div className="skeleton-stat-label" />
              </div>
            </div>
          </aside>
          <main className="skeleton-collection-main">
            <div className="skeleton-filter-bar">
              <div className="skeleton-filter-label" />
              <div className="skeleton-raag-select" />
            </div>
            <div className="skeleton-exercises-placeholder" />
          </main>
        </div>
      </div>
    );
  }

  if (type === 'article-detail-page') {
    return (
      <div className="skeleton-article-detail-page" aria-label="Loading article...">
        <header className="skeleton-article-top-bar">
          <div className="skeleton-back-button" style={{ borderRadius: 8, width: 80, height: 36 }} />
          <div className="skeleton-loader" style={{ width: 40, height: 40, borderRadius: 8 }} />
        </header>
        <div className="skeleton-article-body">
          <div className="skeleton-loader skeleton-title" style={{ width: '75%', height: 28, marginBottom: 10 }} />
          <div className="skeleton-loader skeleton-text-line" style={{ width: '55%', height: 28, marginBottom: 10 }} />
          <div className="skeleton-loader skeleton-text-line" style={{ width: '40%', height: 28, marginBottom: 20 }} />
          <div className="skeleton-article-divider" />
        </div>
        <div className="skeleton-article-hero" />
        <div className="skeleton-article-body skeleton-article-body--sections">
          <div className="skeleton-loader skeleton-text-line" style={{ width: '40%', height: 20, marginBottom: 16 }} />
          <div className="skeleton-loader skeleton-text-line" style={{ width: '100%', height: 14, marginBottom: 8 }} />
          <div className="skeleton-loader skeleton-text-line" style={{ width: '100%', height: 14, marginBottom: 8 }} />
          <div className="skeleton-loader skeleton-text-line" style={{ width: '85%', height: 14, marginBottom: 24 }} />
          <div className="skeleton-article-media" />
        </div>
      </div>
    );
  }

  if (type === 'article-editor-page') {
    return (
      <div className="skeleton-article-editor-page" aria-label="Loading article editor...">
        <div className="skeleton-article-editor-header">
          <div className="skeleton-back-button" style={{ borderRadius: 8, width: 72, height: 32 }} />
          <div className="skeleton-loader" style={{ width: 140, height: 24, borderRadius: 6 }} />
        </div>
        <div className="skeleton-article-mode-tabs">
          <div className="skeleton-loader" style={{ flex: 1, height: 44, borderRadius: 8 }} />
          <div className="skeleton-loader" style={{ flex: 1, height: 44, borderRadius: 8 }} />
        </div>
        <div className="skeleton-article-editor-block">
          <div className="skeleton-loader" style={{ width: 48, height: 12, marginBottom: 12, borderRadius: 4 }} />
          <div className="skeleton-loader" style={{ width: '100%', height: 88, borderRadius: 8 }} />
        </div>
        <div className="skeleton-article-editor-block">
          <div className="skeleton-loader" style={{ width: 120, height: 12, marginBottom: 12, borderRadius: 4 }} />
          <div className="skeleton-loader" style={{ width: '100%', height: 140, borderRadius: 8 }} />
        </div>
        <div className="skeleton-article-divider" />
        <div className="skeleton-article-editor-block">
          <div className="skeleton-loader" style={{ width: 80, height: 12, marginBottom: 12, borderRadius: 4 }} />
          <div className="skeleton-loader" style={{ width: '100%', height: 36, borderRadius: 6, marginBottom: 8 }} />
          <div className="skeleton-loader" style={{ width: '100%', height: 120, borderRadius: 8 }} />
        </div>
      </div>
    );
  }

  if (type === 'detail-page') {
    return (
      <div className="skeleton-detail-page" aria-label="Loading...">
        <header className="skeleton-detail-header">
          <div className="skeleton-header-left">
            <div className="skeleton-back-button" />
            <div className="skeleton-title-wrapper">
              <div className="skeleton-title" />
            </div>
          </div>
          <div className="skeleton-header-right">
            <div className="skeleton-tab-button" />
            <div className="skeleton-tab-button" />
          </div>
        </header>
        <div className="skeleton-detail-content">
          <div className="skeleton-content-card">
            <div className="skeleton-card-header">
              <div className="skeleton-card-title" />
            </div>
            <div className="skeleton-card-content">
              <div className="skeleton-text-line" style={{ width: '100%' }} />
              <div className="skeleton-text-line" style={{ width: '95%' }} />
              <div className="skeleton-text-line" style={{ width: '85%' }} />
            </div>
          </div>
          <div className="skeleton-content-card">
            <div className="skeleton-card-header">
              <div className="skeleton-card-title" />
            </div>
            <div className="skeleton-table">
              <div className="skeleton-table-row" />
              <div className="skeleton-table-row" />
              <div className="skeleton-table-row" />
              <div className="skeleton-table-row" />
              <div className="skeleton-table-row" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className={`skeleton-loader skeleton-${type} ${className}`}
          style={style}
          aria-label="Loading..."
        />
      ))}
    </>
  );
};

export default SkeletonLoader;

