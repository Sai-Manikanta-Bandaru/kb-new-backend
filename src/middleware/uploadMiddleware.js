import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Helper function to create storage configuration based on upload type
const createStorage = (subfolder) => {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const uploadPath = path.join(process.cwd(), 'uploads', subfolder);
      if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
      }
      cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname);
      cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
    },
  });
};

const fileFilter = (req, file, cb) => {
  const allowedImageTypes = /jpeg|jpg|png|gif|webp|svg/;
  const allowedVideoTypes = /mp4|webm|mkv|mov|avi/;
  const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
  const mime = file.mimetype;

  const isImage = allowedImageTypes.test(ext) || mime.startsWith('image/');
  const isVideo = allowedVideoTypes.test(ext) || mime.startsWith('video/');

  if (isImage || isVideo) {
    cb(null, true);
  } else {
    cb(new Error('Only images (JPEG, PNG, WEBP, GIF) and videos (MP4, WEBM, MKV, MOV) are allowed!'));
  }
};

export const uploadLogo = multer({
  storage: createStorage('logos'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit for logos
  fileFilter,
});

export const uploadMedia = multer({
  storage: createStorage('content'),
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB limit for media
  fileFilter,
});
