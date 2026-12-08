import { cloudinary } from "#clients/cloudinary.js";
import { AppError } from "#errors/AppError.js";
import { nanoid } from "nanoid";
import { logger } from "#utils/logger.js";
import { ERROR_CODES } from "#constants/index.js";

/**
 * Handles image uploading to Cloudinary storage.
 */
export class CloudinaryProvider {
  /**
   * Uploads multiple image buffers to Cloudinary and returns their URLs.
   */
  static async uploadImages(files: Express.Multer.File[]): Promise<string[]> {
    if (!files || !Array.isArray(files) || files.length === 0) {
      return [];
    }

    const uploadPromises = files.map((file) => {
      return new Promise<string>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "eKart", public_id: nanoid() },
          (err, result) => {
            if (err || !result) {
              logger.error("Cloudinary image upload failed", err);
              return reject(
                new AppError(
                  err?.message || "Cloudinary upload failed",
                  500,
                  ERROR_CODES.IMAGE_UPLOAD_FAILED,
                ),
              );
            }
            resolve(result.secure_url);
          },
        );

        stream.end(file.buffer);
      });
    });

    return Promise.all(uploadPromises);
  }
}
