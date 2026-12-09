import multer from "multer";
import { env } from "../config/env";
import { AppError } from "../utils/errors";

const maxBytes = env.UPLOAD_DICOM_MAX_MB * 1024 * 1024;

export const uploadExamImages = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 10,
  },
  fileFilter: (_req, file, callback) => {
    const raster = ["image/jpeg", "image/png"];
    const name = file.originalname.toLowerCase();
    const isDicom =
      name.endsWith(".dcm") &&
      (file.mimetype === "application/dicom" || file.mimetype === "application/octet-stream");

    if (raster.includes(file.mimetype) || isDicom) {
      callback(null, true);
      return;
    }
    callback(
      new AppError(
        400,
        "UNSUPPORTED_MEDIA_TYPE",
        "Formatos aceitos nesta fase: JPEG, PNG e DICOM (.dcm)."
      )
    );
  },
});
