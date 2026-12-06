import mongoose from "mongoose";
import { configs } from "#configs/index.js";
import { logger } from "#utils/logger.js";

export const connectMongoDB = async (): Promise<void> => {
  try {
    await mongoose.connect(configs.mongoURI);
    logger.info("MongoDB connected");
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error(message);
    process.exit(1);
  }
};
