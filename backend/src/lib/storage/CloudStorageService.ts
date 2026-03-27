import type { StorageService, UploadContext } from './StorageService';

export class CloudStorageService implements StorageService {
  async upload(_file: Express.Multer.File, _context: UploadContext): Promise<string> {
    throw new Error('Cloud storage provider not configured. Set STORAGE_PROVIDER and implement this class.');
  }

  async delete(_fileUrl: string): Promise<void> {
    throw new Error('Cloud storage provider not configured.');
  }
}
