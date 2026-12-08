import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { configs } from "#configs/index.js";

const redisConnection = new Redis(configs.redisURL, {
  maxRetriesPerRequest: null,
});

export interface WelcomeEmailData {
  email: string;
  name?: string;
  [key: string]: any;
}

export interface PasswordResetEmailData {
  email: string;
  name?: string;
  resetLink?: string;
  [key: string]: any;
}

export interface OrderConfirmationEmailData {
  email: string;
  orderId: string;
  [key: string]: any;
}

export interface OrderShippingStatusEmailData {
  email: string;
  orderId: string;
  shippingStatus?: string;
  [key: string]: any;
}

export interface OrderCancelledEmailData {
  email: string;
  orderId: string;
  [key: string]: any;
}

export type EmailJobData =
  | WelcomeEmailData
  | PasswordResetEmailData
  | OrderConfirmationEmailData
  | OrderShippingStatusEmailData
  | OrderCancelledEmailData;

export const emailQueue = new Queue("email", {
  connection: redisConnection,
});
