export interface AuthConfig {
  adminEmail: string;
  databaseUrl: string;
  sessionSecret: string;
  resendApiKey?: string;
  passwordResetFrom: string;
  publicAuthBaseUrl: string;
  port: number;
}

export function getConfig(env = process.env): AuthConfig {
  const required = ["DATABASE_URL", "ADMIN_EMAIL", "SESSION_SECRET", "PUBLIC_AUTH_BASE_URL"] as const;
  for (const key of required) {
    if (!env[key]) throw new Error(`Missing required environment variable ${key}`);
  }
  return {
    adminEmail: env.ADMIN_EMAIL!.toLowerCase(),
    databaseUrl: env.DATABASE_URL!,
    sessionSecret: env.SESSION_SECRET!,
    resendApiKey: env.RESEND_API_KEY,
    passwordResetFrom: env.PASSWORD_RESET_FROM ?? "IP Tracker <security@example.com>",
    publicAuthBaseUrl: env.PUBLIC_AUTH_BASE_URL!,
    port: Number(env.PORT ?? 8080)
  };
}
