import path from 'node:path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { paths } from '../config/paths.js';
import { AppError } from '../shared/errors/AppError.js';

const ZIP_MIME_TYPES = new Set([
  'application/zip',
  'application/x-zip-compressed',
  'application/x-zip',
  'multipart/x-zip',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, paths.uploadDir);
  },
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase() || '.zip';
    const uploadId = uuidv4();
    cb(null, `${uploadId}${extension}`);
  },
});

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const isZipExtension = extension === '.zip';
  const isZipMime =
    ZIP_MIME_TYPES.has(file.mimetype) || file.mimetype === 'application/octet-stream';

  if (!isZipExtension || !isZipMime) {
    cb(new AppError('Only ZIP files are allowed', 400));
    return;
  }

  cb(null, true);
};

export const upload = multer({
  storage,
  limits: {
    fileSize: env.maxUploadSizeBytes,
  },
  fileFilter,
});
