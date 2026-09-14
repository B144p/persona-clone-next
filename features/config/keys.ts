// Client-safe: no import here may reach Nest (lib/backend.ts / ./server).
export const configKeys = {
  all: ["config"] as const,
};
