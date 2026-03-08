export type MaterialType =
  | 'PDF'
  | 'Document'
  | 'Presentation'
  | 'Spreadsheet'
  | 'Video'
  | 'Audio'
  | 'Image'
  | 'Link'
  | 'Other';

export type StorageProvider =
  | 'GoogleDrive'
  | 'Dropbox'
  | 'OneDrive'
  | 'AWSS3'
  | 'AzureBlob'
  | 'Local'
  | 'Other';

export type MaterialStatus = 'Active' | 'Archived' | 'Deleted';

export interface CourseMaterial {
  materialId: number;
  classId?: number;
  title: string;
  description?: string;
  materialType: MaterialType;
  fileUrl: string;
  fileSizeMb?: number;
  storageProvider: StorageProvider;
  thumbnailUrl?: string;
  status: MaterialStatus;
  uploadDate: string;
  categories?: { category: { categoryId: number; categoryName: string } }[];
  uploader?: { firstName: string; lastName: string };
}

export interface MaterialFormValues {
  title: string;
  description?: string;
  materialType: MaterialType;
  fileUrl: string;
  fileSizeMb?: number;
  storageProvider: StorageProvider;
  classId?: number;
  thumbnailUrl?: string;
}
