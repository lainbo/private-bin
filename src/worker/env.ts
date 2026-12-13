export type AppEnv = {
  DB: D1Database;
  ASSETS: Fetcher;
  AUTH_RATE_LIMITER: RateLimit;
  CREATE_RATE_LIMITER: RateLimit;
  ALLOW_PASSKEY_REGISTRATION: string;
  PUBLIC_ORIGIN: string;
  RP_ID: string;
  SESSION_TTL_DAYS: string;
};
