import * as FileSystem from 'expo-file-system/legacy';
import { unzip, strFromU8 } from 'fflate';
import { Buffer } from 'buffer';

type ShareIntentLike = {
  text?: string | null;
  files?: Array<{
    path?: string | null;
    mimeType?: string | null;
    fileName?: string | null;
  }> | null;
};

export const cleanWhatsAppExportText = (rawText: string): string => rawText.trim();

export const readTextFileFromUri = async (uri: string): Promise<string> => {
  const readableUri = await ensureReadableUri(uri);
  return FileSystem.readAsStringAsync(readableUri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
};

const normalizeUri = (uri: string): string => {
  if (!uri) return uri;
  if (uri.includes('://')) return uri;
  if (uri.startsWith('/')) return `file://${uri}`;
  return uri;
};

const buildCacheUri = (fileName?: string | null): string | null => {
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!baseDir) return null;

  const normalizedName = (fileName ?? 'shared-import')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const hasExtension = /\.[a-z0-9]+$/i.test(normalizedName);
  const safeName = hasExtension ? normalizedName : `${normalizedName || 'shared-import'}.tmp`;

  return `${baseDir}share-import-${Date.now()}-${safeName}`;
};

const ensureReadableUri = async (uri: string, fileName?: string | null): Promise<string> => {
  const normalizedUri = normalizeUri(uri);
  if (!normalizedUri.startsWith('content://')) {
    return normalizedUri;
  }

  const cachedUri = buildCacheUri(fileName);
  if (!cachedUri) {
    return normalizedUri;
  }

  await FileSystem.copyAsync({
    from: normalizedUri,
    to: cachedUri,
  });

  return cachedUri;
};

const readBinaryFileFromUri = async (uri: string, fileName?: string | null): Promise<Uint8Array> => {
  const readableUri = await ensureReadableUri(uri, fileName);
  const base64 = await FileSystem.readAsStringAsync(readableUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return Uint8Array.from(Buffer.from(base64, 'base64'));
};

const stripBom = (text: string): string => text.replace(/^\uFEFF/, '');

const isZipLikeFile = (file: { path?: string | null; mimeType?: string | null; fileName?: string | null }): boolean => {
  const fileName = file.fileName?.toLowerCase() ?? '';
  const filePath = file.path?.toLowerCase() ?? '';
  const mimeType = file.mimeType?.toLowerCase() ?? '';

  return (
    fileName.endsWith('.zip') ||
    filePath.endsWith('.zip') ||
    mimeType === 'application/zip' ||
    mimeType === 'application/x-zip-compressed' ||
    mimeType === 'multipart/x-zip' ||
    mimeType === 'application/octet-stream'
  );
};

const unzipEntriesAsync = (zipBytes: Uint8Array): Promise<Record<string, Uint8Array>> =>
  new Promise((resolve, reject) => {
    unzip(zipBytes, (error, entries) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(entries);
    });
  });

const extractTextFromZipUri = async (uri: string, fileName?: string | null): Promise<string | null> => {
  const zipBytes = await readBinaryFileFromUri(uri, fileName);
  const entries = await unzipEntriesAsync(zipBytes);

  const candidates = Object.entries(entries)
    .filter(([name, content]) => {
      const normalized = name.toLowerCase();
      return (
        normalized.endsWith('.txt') &&
        !normalized.startsWith('__macosx/') &&
        content instanceof Uint8Array &&
        content.byteLength > 0
      );
    })
    .map(([name, content]) => ({
      name,
      text: stripBom(strFromU8(content as Uint8Array)).trim(),
    }))
    .filter((entry) => entry.text.length > 0);

  if (!candidates.length) return null;

  const bestMatch =
    candidates.find((entry) => /_chat|whatsapp|sohbet|chat/i.test(entry.name)) ??
    candidates.sort((left, right) => right.text.length - left.text.length)[0];

  return bestMatch.text.trim();
};

export const extractConversationTextFromShareIntent = async (
  shareIntent: ShareIntentLike
): Promise<string | null> => {
  const textCandidate = shareIntent.text?.trim();
  if (textCandidate) {
    return textCandidate;
  }

  const files = shareIntent.files?.filter((file) => !!file.path) ?? [];

  for (const file of files) {
    if (!file.path) continue;

    const fileName = file.fileName?.toLowerCase() ?? '';
    const filePath = file.path.toLowerCase();
    const mimeType = file.mimeType?.toLowerCase() ?? '';
    const isTextLike =
      fileName.endsWith('.txt') ||
      filePath.endsWith('.txt') ||
      mimeType.startsWith('text/');

    if (isTextLike) {
      try {
        const fileText = await readTextFileFromUri(file.path);
        const trimmed = fileText.trim();
        if (trimmed) return trimmed;
      } catch {
        // try next strategy
      }
    }

    if (isZipLikeFile(file)) {
      try {
        const extracted = await extractTextFromZipUri(file.path, file.fileName);
        if (extracted) return extracted;
      } catch {
        // try next strategy
      }
    }
  }

  for (const file of files) {
    if (!file.path) continue;
    try {
      const fallbackText = await readTextFileFromUri(file.path);
      const trimmed = fallbackText.trim();
      if (trimmed) return trimmed;
    } catch {
      // ignore and continue
    }
  }

  return null;
};
