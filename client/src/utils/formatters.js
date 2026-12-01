export function formatBytes(bytes, decimals = 1) {
  if (!+bytes) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function formatTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const now = new Date();

  const isToday = date.toDateString() === now.toDateString();
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (isToday) {
    return timeStr;
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday, ${timeStr}`;
  }

  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

export function formatDuration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function isUrl(string) {
  try {
    const url = new URL(string.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

/**
 * Combine Android/OS share_target text fields without duplicating URLs or filenames.
 */
export function buildSharedText({ title = '', text = '', url = '', fileNames = [] } = {}) {
  const lowerFileNames = new Set(
    fileNames.filter(Boolean).map((n) => n.trim().toLowerCase())
  );

  const clean = (val) => {
    const trimmed = (val || '').trim();
    if (!trimmed) return '';
    if (lowerFileNames.has(trimmed.toLowerCase())) return '';
    return trimmed;
  };

  const cleanTitle = clean(title);
  const cleanText = clean(text);
  const cleanUrl = clean(url);

  // When sharing files, only keep explicit caption/text or URL (skip redundant title)
  if (fileNames.length > 0) {
    if (cleanText && cleanUrl && !cleanText.includes(cleanUrl)) {
      return `${cleanText}\n${cleanUrl}`;
    }
    return cleanText || cleanUrl;
  }

  // If the shared text is purely a link (or url with no caption), keep it pure so link UI triggers
  if (cleanUrl && !cleanText) {
    return cleanUrl;
  }
  if (cleanText && isUrl(cleanText) && (!cleanUrl || cleanText === cleanUrl)) {
    return cleanText;
  }

  const parts = [];
  if (cleanTitle && !cleanText.includes(cleanTitle) && cleanTitle !== cleanUrl) {
    parts.push(cleanTitle);
  }
  if (cleanText) {
    parts.push(cleanText);
  }
  if (cleanUrl && !cleanText.includes(cleanUrl)) {
    parts.push(cleanUrl);
  }

  return parts.join('\n').trim();
}
