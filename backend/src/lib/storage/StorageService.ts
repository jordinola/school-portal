export interface UploadContext {
  className: string;
  sessionDate: string; // ISO date string e.g. "2026-03-24"
}

export interface StorageService {
  /** Stores the file and returns a server-relative URL path (e.g. /files/materials/...) */
  upload(file: Express.Multer.File, context: UploadContext): Promise<string>;
  /** Deletes a file by its stored server-relative URL path */
  delete(fileUrl: string): Promise<void>;
}
