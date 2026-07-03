import { useState, useRef, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { MdChevronLeft, MdChevronRight, MdZoomIn, MdZoomOut, MdRefresh } from 'react-icons/md';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import './PdfViewer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  url: string;
}

const PdfViewer: React.FC<PdfViewerProps> = ({ url }) => {
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [containerWidth, setContainerWidth] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        const newWidth = Math.max(entry.contentRect.width - 48, 200);
        setContainerWidth(newWidth);
      }
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages);
    setLoading(false);
  }

  function onDocumentLoadError(err: Error) {
    console.error('PDF load error:', err);
    setError(err.message || 'Failed to load PDF');
    setLoading(false);
  }

  const changePage = (offset: number) => {
    setPageNumber(prevPageNumber => {
      const newPage = prevPageNumber + offset;
      if (newPage < 1 || (numPages && newPage > numPages)) return prevPageNumber;
      return newPage;
    });
  };

  const zoomIn = () => setScale(s => Math.min(s + 0.2, 3.0));
  const zoomOut = () => setScale(s => Math.max(s - 0.2, 0.5));
  const resetZoom = () => setScale(1.0);

  return (
    <div className="pdf-viewer-container" ref={containerRef}>
      <div className="pdf-viewer-toolbar">
        <div className="pdf-viewer-toolbar-left">
          <button
            onClick={() => changePage(-1)}
            disabled={pageNumber <= 1}
            className="pdf-toolbar-btn"
            title="Previous Page"
          >
            <MdChevronLeft size={24} />
          </button>
          <span className="pdf-page-info">
            <span className="pdf-page-label">Page </span>{pageNumber} <span className="pdf-page-of-separator">/</span> <span className="pdf-page-of-text">of </span> {numPages || '--'}
          </span>
          <button
            onClick={() => changePage(1)}
            disabled={numPages === null || pageNumber >= numPages}
            className="pdf-toolbar-btn"
            title="Next Page"
          >
            <MdChevronRight size={24} />
          </button>
        </div>

        <div className="pdf-viewer-toolbar-right">
          <button onClick={zoomOut} className="pdf-toolbar-btn" title="Zoom Out">
            <MdZoomOut size={22} />
          </button>
          <span className="pdf-zoom-info">{Math.round(scale * 100)}%</span>
          <button onClick={zoomIn} className="pdf-toolbar-btn" title="Zoom In">
            <MdZoomIn size={22} />
          </button>
          <button onClick={resetZoom} className="pdf-toolbar-btn reset-zoom-btn" title="Reset Zoom">
            <MdRefresh size={22} />
          </button>
        </div>
      </div>

      <div className="pdf-viewer-document-scroll">
        <Document
          file={url}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          loading={<div className="pdf-loading">Loading PDF...</div>}
        >
          <Page
            pageNumber={pageNumber}
            scale={scale}
            width={containerWidth}
            renderTextLayer={true}
            renderAnnotationLayer={true}
            loading={<div className="pdf-loading">Rendering page...</div>}
            className="pdf-page"
          />
        </Document>
      </div>

      {error && (
        <div className="pdf-error">
          <p>{error}</p>
          <button onClick={() => window.open(url, '_blank')} className="pdf-open-btn">
            Open PDF in new tab
          </button>
        </div>
      )}
    </div>
  );
};

export default PdfViewer;
