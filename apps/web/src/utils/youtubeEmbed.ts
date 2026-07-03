/** YouTube iframe loop requires both loop=1 and playlist=<same video id>. */
export function buildYoutubeEmbedSrc(videoId: string, loop: boolean): string {
  const base = `https://www.youtube.com/embed/${videoId}`;
  if (!loop) return base;
  return `${base}?loop=1&playlist=${videoId}`;
}
