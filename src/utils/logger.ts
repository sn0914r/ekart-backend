import { configs } from "#configs/index.js";

const isProd = configs.node_env === "production";

const formatMessage = (level: string, message: string): string => {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [${level.toUpperCase()}] ${message}`;
};

export const logger = {
  info: (message: string): void => {
    console.log(formatMessage("info", message));
  },

  warn: (message: string): void => {
    console.warn(formatMessage("warn", message));
  },

  error: (message: string | Error | unknown, error?: Error | unknown): void => {
    const errObj = message instanceof Error ? message : error;
    const msgText =
      message instanceof Error
        ? message.message || message.name || "Unknown Error"
        : typeof message === "string"
        ? message
        : String(message);

    console.error(formatMessage("error", msgText));

    if (errObj instanceof Error && !isProd) {
      if (errObj.stack) {
        console.error(errObj.stack);
      }
      const errWithErrors = errObj as Error & { errors?: any[] };
      if (errWithErrors.errors && Array.isArray(errWithErrors.errors)) {
        errWithErrors.errors.forEach((innerErr: any, idx: number) => {
          console.error(
            `  [Inner Error ${idx + 1}]:`,
            innerErr?.stack || innerErr?.message || innerErr,
          );
        });
      }
    }
  },
};

