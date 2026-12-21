export interface PublicConfig {
  personaName: string;
  introMessage: string;
  suggestedQuestions: string[];
}

// A runtime check for a response that claims to be the config: the browser
// and the proxy route both use it, so a wrong body is an error, not a crash.
export function isPublicConfig(value: unknown): value is PublicConfig {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.personaName === "string" &&
    typeof v.introMessage === "string" &&
    Array.isArray(v.suggestedQuestions) &&
    v.suggestedQuestions.every((q) => typeof q === "string")
  );
}
