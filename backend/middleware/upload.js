import multer from 'multer';

const allowedTypes = new Map([
  ['application/pdf', new Set(['.pdf'])],
  ['image/jpeg', new Set(['.jpg', '.jpeg'])],
  ['image/png', new Set(['.png'])]
]);

export const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
export const uploadAttachment = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ATTACHMENT_SIZE,
    files: 1,
    fields: 1,
    parts: 2,
    fieldNameSize: 50,
    fieldSize: 1024
  },
  fileFilter: (_req, file, callback) => {
    const extensions = allowedTypes.get(file.mimetype);
    const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
    if (!extensions || !extensions.has(extension)) {
      const error = new Error('Only PDF, JPEG, and PNG attachments are allowed.');
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  }
});
