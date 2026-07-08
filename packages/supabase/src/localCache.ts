import * as FileSystem from 'expo-file-system/legacy';
import { useState, useEffect } from 'react';

export async function getLocalMediaUri(remoteUrl: string): Promise<string> {
  if (!remoteUrl) return '';
  if (
    remoteUrl.startsWith('file://') ||
    remoteUrl.startsWith('/') ||
    remoteUrl.startsWith('content://') ||
    remoteUrl.startsWith('assets-library://')
  ) {
    return remoteUrl;
  }

  if (
    remoteUrl.includes('youtube.com') ||
    remoteUrl.includes('youtu.be') ||
    remoteUrl.includes('facebook.com') ||
    remoteUrl.includes('instagram.com') ||
    remoteUrl.includes('tiktok.com')
  ) {
    return remoteUrl;
  }

  try {
    const filename = remoteUrl.split('/').pop()?.split('?')[0] || `media_${Date.now()}`;
    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const localUri = FileSystem.documentDirectory + safeFilename;

    const fileInfo = await FileSystem.getInfoAsync(localUri);
    if (fileInfo.exists && fileInfo.size > 0) {
      console.log(`📦 Media loaded from local cache: ${safeFilename}`);
      return localUri;
    }

    console.log(`☁️ Downloading media to local cache: ${remoteUrl} -> ${localUri}`);
    await FileSystem.downloadAsync(remoteUrl, localUri);
    return localUri;
  } catch (error) {
    console.warn('⚠️ Failed to cache media locally, using remote URL as fallback:', error);
    return remoteUrl;
  }
}

export function useCachedUri(remoteUrl: string): string {
  const [cachedUri, setCachedUri] = useState(remoteUrl);

  useEffect(() => {
    let active = true;
    if (remoteUrl) {
      getLocalMediaUri(remoteUrl)
        .then((uri) => {
          if (active) setCachedUri(uri);
        })
        .catch(() => {
          if (active) setCachedUri(remoteUrl);
        });
    }
    return () => {
      active = false;
    };
  }, [remoteUrl]);

  return cachedUri;
}
