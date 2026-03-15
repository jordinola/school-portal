import path from 'path';
import fs from 'fs';
import { randomBytes } from 'crypto';
import type { Express } from 'express';

export interface StorageProvider {
  upload(file: Express.Multer.File): Promise<{ url: string }>;
}

function getBackendUrl(): string {
  return process.env['BACKEND_URL'] ?? 'http://localhost:4000';
}

const localProvider: StorageProvider = {
  async upload(file) {
    const uploadsDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const ext = path.extname(file.originalname);
    const filename = `${randomBytes(16).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), file.buffer);
    return { url: `${getBackendUrl()}/uploads/${filename}` };
  },
};

const stubProvider = (name: string): StorageProvider => ({
  async upload() {
    throw new Error(`Storage provider "${name}" is not configured yet`);
  },
});

function getProvider(): StorageProvider {
  const provider = process.env['STORAGE_PROVIDER'] ?? 'local';
  switch (provider) {
    case 'local': return localProvider;
    case 's3':    return stubProvider('s3');
    case 'gcs':   return stubProvider('gcs');
    case 'azure': return stubProvider('azure');
    default:      return stubProvider(provider);
  }
}

export async function uploadFile(file: Express.Multer.File): Promise<{ url: string }> {
  return getProvider().upload(file);
}
