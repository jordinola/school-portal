import multer from 'multer';
import type { RequestHandler } from 'express';

const ALLOWED_MIMETYPES = [
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  'application/vnd.ms-powerpoint', // .ppt
  'application/pdf',
  'application/vnd.apple.keynote', // .key
  'application/vnd.oasis.opendocument.presentation', // .odp
];

export const uploadSingle: RequestHandler = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMETYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type not allowed: ${file.mimetype}`));
    }
  },
}).single('file');
