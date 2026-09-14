// Client-safe: no import here may reach Nest (lib/backend.ts / get.server.ts).
export const configKeys = {
  all: ["config"] as const,
};
