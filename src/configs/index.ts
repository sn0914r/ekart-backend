export interface AppConfigs {
  port: number | string;
  node_env: string;
  clientOrigins: string[];
  mongoURI: string;
  cloudinary: {
    cloud_name?: string;
    api_key?: string;
    api_secret?: string;
  };
  auth_jwt: {
    accessSecret: string;
    refreshSecret: string;
    accessTokenExpireTime?: string;
    refreshTokenExpireTime?: string;
  };
  redisURL: string;
  paymentService: {
    Secret?: string;
    apiUrl?: string;
  };
  frontendOrigin?: string;
}

export const configs: AppConfigs = {
  port: process.env.PORT || 3000,
  node_env: process.env.NODE_ENV || "development",
  clientOrigins: process.env.CLIENT_ORIGINS
    ? process.env.CLIENT_ORIGINS.split(",")
    : ["http://localhost:3000"],

  mongoURI: process.env.MONGO_URI || "",

  cloudinary: {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  },

  auth_jwt: {
    accessSecret:
      process.env.JWT_ACCESS_TOKEN_SECRET || "default_access_secret",
    refreshSecret:
      process.env.JWT_REFRESH_TOKEN_SECRET || "default_refresh_secret",
    accessTokenExpireTime: process.env.JWT_ACCESS_TOKEN_EXPIRES,
    refreshTokenExpireTime: process.env.JWT_REFRESH_TOKEN_EXPIRES,
  },

  redisURL: process.env.REDIS_URL || "redis://localhost:6379",

  paymentService: {
    Secret: process.env.PAYMENT_SERVICE_SECRET,
    apiUrl: process.env.PAYMENT_SERVICE_API_URL,
  },

  frontendOrigin: process.env.FRONTEND_URL,
};
