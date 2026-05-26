import { createServerSupabaseClient } from '@/lib/supabase';
import { list as blobList, put as blobPut, del as blobDel, getDownloadUrl as blobDownloadUrl, type ListBlobResult } from '@vercel/blob';

export type BucketName = 'cattle-photos' | 'vaccination-certificates' | 'documents';
export type StorageBackend = 'supabase' | 'vercel-blob';

const DEFAULT_TTL_SECONDS = 300;

/**
 * Backend activo por defecto. Configurable via STORAGE_BACKEND env var.
 * - 'supabase' (default): usa Supabase Storage privado con URL firmada.
 * - 'vercel-blob': usa Vercel Blob (público por path, requiere BLOB_*_READ_WRITE_TOKEN).
 *
 * Ambos coexisten — un upload pasado puede vivir en cualquiera; signedUrl()
 * inspecciona el prefijo del path para decidir.
 */
export function getDefaultBackend(): StorageBackend {
  const v = (process.env.STORAGE_BACKEND ?? 'supabase').toLowerCase();
  return v === 'vercel-blob' ? 'vercel-blob' : 'supabase';
}

function getBlobToken(): string | undefined {
  return process.env.BLOB_SIGBOVINO_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
}

// ---------------------------------------------------------------------------
// Supabase Storage helpers
// ---------------------------------------------------------------------------

async function supabaseUpload(bucket: BucketName, path: string, body: Blob | Buffer, contentType: string): Promise<{ path: string }> {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.storage.from(bucket).upload(path, body as Blob, { contentType, upsert: true });
  if (error) throw error;
  return { path: `${bucket}/${path}` };
}

async function supabaseSignedUrl(bucket: BucketName, path: string, ttlSec = DEFAULT_TTL_SECONDS): Promise<string> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, ttlSec);
  if (error) throw error;
  return data.signedUrl;
}

async function supabaseRemove(bucket: BucketName, path: string): Promise<void> {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw error;
}

function splitBucketAndPath(fullPath: string): { bucket: BucketName; path: string } {
  const idx = fullPath.indexOf('/');
  if (idx === -1) throw new Error(`Path inválido: ${fullPath}`);
  return { bucket: fullPath.slice(0, idx) as BucketName, path: fullPath.slice(idx + 1) };
}

// ---------------------------------------------------------------------------
// Vercel Blob helpers (data existente o storage alternativo)
// ---------------------------------------------------------------------------

const VERCEL_PREFIX = 'vercel-blob:';

export const vercelBlob = {
  isConfigured(): boolean {
    return !!getBlobToken();
  },

  /**
   * Sube a Vercel Blob con un path lógico (sin el prefijo).
   * Devuelve la URL pública del blob.
   */
  async upload(pathname: string, body: Blob | Buffer | string, contentType?: string): Promise<{ url: string; pathname: string }> {
    const token = getBlobToken();
    if (!token) throw new Error('BLOB_READ_WRITE_TOKEN no configurado');
    const result = await blobPut(pathname, body, {
      access: 'public',
      token,
      contentType,
    });
    return { url: result.url, pathname: result.pathname };
  },

  async list(prefix?: string): Promise<ListBlobResult> {
    const token = getBlobToken();
    if (!token) throw new Error('BLOB_READ_WRITE_TOKEN no configurado');
    return blobList({ token, prefix });
  },

  async remove(url: string): Promise<void> {
    const token = getBlobToken();
    if (!token) throw new Error('BLOB_READ_WRITE_TOKEN no configurado');
    await blobDel(url, { token });
  },

  /**
   * Para blobs públicos, devuelve un download URL (Content-Disposition: attachment).
   * Para acceso simple basta con la URL pública.
   */
  downloadUrl(url: string): string {
    return blobDownloadUrl(url);
  },
};

// ---------------------------------------------------------------------------
// Fachada `files` — API estable para servicios de la app
// ---------------------------------------------------------------------------

function mimeToExt(mime: string): string | null {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
    default:
      return null;
  }
}

export const files = {
  /**
   * Sube la foto de un animal. Backend:
   * - Si `backend` se pasa, usa ese.
   * - Si no, usa STORAGE_BACKEND env (default 'supabase').
   *
   * Devuelve un path "lógico" que `files.signedUrl()` sabe resolver.
   */
  async uploadCattlePhoto(cattleId: string, body: Blob | Buffer, contentType: string, backend?: StorageBackend): Promise<{ path: string }> {
    const ext = mimeToExt(contentType) ?? 'jpg';
    const filename = `${cattleId}/${Date.now()}.${ext}`;
    const target = backend ?? getDefaultBackend();

    if (target === 'vercel-blob') {
      const { url } = await vercelBlob.upload(`cattle-photos/${filename}`, body, contentType);
      return { path: `${VERCEL_PREFIX}${url}` };
    }

    return supabaseUpload('cattle-photos', filename, body, contentType);
  },

  async uploadVaccinationCertificate(vaccinationId: string, body: Blob | Buffer, contentType: string, backend?: StorageBackend): Promise<{ path: string }> {
    const ext = mimeToExt(contentType) ?? 'pdf';
    const filename = `${vaccinationId}/${Date.now()}.${ext}`;
    const target = backend ?? getDefaultBackend();

    if (target === 'vercel-blob') {
      const { url } = await vercelBlob.upload(`vaccination-certificates/${filename}`, body, contentType);
      return { path: `${VERCEL_PREFIX}${url}` };
    }

    return supabaseUpload('vaccination-certificates', filename, body, contentType);
  },

  async uploadDocument(folder: string, filename: string, body: Blob | Buffer, contentType: string, backend?: StorageBackend): Promise<{ path: string }> {
    const safe = filename.replace(/[^a-zA-Z0-9._-]+/g, '_');
    const pathname = `${folder}/${Date.now()}_${safe}`;
    const target = backend ?? getDefaultBackend();

    if (target === 'vercel-blob') {
      const { url } = await vercelBlob.upload(`documents/${pathname}`, body, contentType);
      return { path: `${VERCEL_PREFIX}${url}` };
    }

    return supabaseUpload('documents', pathname, body, contentType);
  },

  /**
   * Resuelve un path a URL firmada/accesible. Acepta:
   * - `vercel-blob:https://...` (Vercel Blob, devuelve la URL pública tal cual)
   * - `<bucket>/<path>` (Supabase Storage, devuelve URL firmada con TTL)
   */
  async signedUrl(path: string, ttlSec = DEFAULT_TTL_SECONDS): Promise<string> {
    if (path.startsWith(VERCEL_PREFIX)) {
      return path.slice(VERCEL_PREFIX.length);
    }
    const { bucket, path: relative } = splitBucketAndPath(path);
    return supabaseSignedUrl(bucket, relative, ttlSec);
  },

  async remove(path: string): Promise<void> {
    if (path.startsWith(VERCEL_PREFIX)) {
      await vercelBlob.remove(path.slice(VERCEL_PREFIX.length));
      return;
    }
    const { bucket, path: relative } = splitBucketAndPath(path);
    await supabaseRemove(bucket, relative);
  },

  /**
   * Acceso directo al backend Vercel Blob (para inspeccionar data existente).
   */
  vercel: vercelBlob,
};
