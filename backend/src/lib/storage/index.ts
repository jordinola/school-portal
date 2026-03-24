import type { StorageService } from './StorageService';
import { LocalStorageService } from './LocalStorageService';
import { CloudStorageService } from './CloudStorageService';

let _instance: StorageService | null = null;

export function getStorageService(): StorageService {
  if (!_instance) {
    _instance = process.env['STORAGE_PROVIDER']
      ? new CloudStorageService()
      : new LocalStorageService();
  }
  return _instance;
}
