// Stores uploaded application documents on disk (server/uploads/applications/<id>/<key>.<ext>).
// Files are only ever served through an authenticated route - never as public static files.
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT = path.resolve(__dirname, '../uploads/applications');

const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

// First bytes of each allowed type - the client-declared mime type is not trusted on its own.
const MAGIC = {
  'application/pdf': (b) => b.slice(0, 4).toString() === '%PDF',
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
};

export const safeDisplayName = (name) =>
  String(name || 'document').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120);

export async function saveDocument({ applicationId, key, mimeType, data, accept, maxBytes }) {
  if (!accept.includes(mimeType)) return { error: `File type not allowed. Allowed: ${accept.map((m) => EXT[m].toUpperCase()).join(', ')}` };
  const base64 = String(data || '').replace(/^data:[^;]+;base64,/, '');
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(base64)) return { error: 'Invalid file data' };
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) return { error: 'File is empty' };
  if (buffer.length > maxBytes) return { error: `File is too large (max ${Math.round(maxBytes / 1024 / 1024)}MB)` };
  if (!MAGIC[mimeType](buffer)) return { error: 'File content does not match its type' };

  const dir = path.join(UPLOAD_ROOT, String(Number(applicationId)));
  await fs.mkdir(dir, { recursive: true });
  // Replace any earlier upload for this document (it may have a different extension).
  for (const ext of Object.values(EXT)) await fs.rm(path.join(dir, `${key}.${ext}`), { force: true });
  const fileName = `${key}.${EXT[mimeType]}`;
  await fs.writeFile(path.join(dir, fileName), buffer, { flag: 'w' });
  return { fileName, size: buffer.length };
}

export async function removeDocument(applicationId, storedName) {
  if (!storedName) return;
  await fs.rm(path.join(UPLOAD_ROOT, String(Number(applicationId)), path.basename(storedName)), { force: true });
}

export const documentPath = (applicationId, storedName) =>
  path.join(UPLOAD_ROOT, String(Number(applicationId)), path.basename(storedName));
