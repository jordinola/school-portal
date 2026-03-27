import fs from 'fs/promises';
import path from 'path';
import type { StorageService, UploadContext } from './StorageService';

export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor() {
    // Resolved relative to project root (where pnpm dev is run)
    this.root = path.join(process.cwd(), 'materials');
  }

  async upload(file: Express.Multer.File, context: UploadContext): Promise<string> {
    // Sanitize path components to prevent directory traversal
    const safeClass = context.className.replace(/[^a-zA-Z0-9 _-]/g, '_');
    const safeDate = context.sessionDate.slice(0, 10); // "YYYY-MM-DD"
    const dir = path.join(this.root, safeClass, safeDate);
    await fs.mkdir(dir, { recursive: true });

    const filename = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const filePath = path.join(dir, filename);
    await fs.writeFile(filePath, file.buffer);

    // Return a server-relative URL that Express static middleware will serve
    return `/files/materials/${safeClass}/${safeDate}/${filename}`;
  }

  async delete(fileUrl: string): Promise<void> {
    // Strip the /files/materials/ prefix to get the relative path under this.root
    const relativePath = fileUrl.replace(/^\/files\/materials\//, '');
    const filePath = path.join(this.root, relativePath);
    try {
      await fs.unlink(filePath);
    } catch {
      // File may already be gone — treat as success
    }
  }
}
