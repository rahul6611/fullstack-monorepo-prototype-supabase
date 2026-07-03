/**
 * Helper function to download a file from a URL.
 * It attempts to fetch the file as a blob to bypass cross-origin restrictions
 * that prevent the 'download' attribute on <a> tags from working as expected.
 * 
 * @param url The URL of the file to download
 * @param fileName The name to save the file as
 */
export const downloadFile = async (url: string, fileName: string) => {
  if (!url) return;

  // If it's a YouTube URL or social link, we can't download it directly this way
  if (url.includes('youtube.com') || url.includes('youtu.be') || 
      url.includes('facebook.com') || url.includes('instagram.com') || 
      url.includes('tiktok.com')) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Network response was not ok');
    
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Clean up
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
  } catch (error) {
    console.error('Download failed, falling back to new tab:', error);
    // Fallback: try opening in a new tab which might trigger download if headers are right,
    // or at least show the content.
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    // Still try the download attribute as a last resort
    link.setAttribute('download', fileName || '');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};
