import { reason } from "@/features/config/server";
import { API_URL } from "@/lib/backend";
import type { PublicConfig } from "@/features/config/types";

// The browser's way to get the header text when the page arrived without it
// (the backend was asleep when the page was built). The browser never calls
// Nest directly. Not cached: a cached failure would be the bug again.
const BACKEND_TIMEOUT_MS = 10_000;

function isConfig(value: unknown): value is PublicConfig {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.personaName === "string" &&
    typeof v.introMessage === "string" &&
    Array.isArray(v.suggestedQuestions) &&
    v.suggestedQuestions.every((q) => typeof q === "string")
  );
}

export async function GET(): Promise<Response> {
  try {
    const res = await fetch(`${API_URL}/config`, {
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`backend answered ${res.status}`);
    const body: unknown = await res.json();
    if (!isConfig(body)) throw new Error("backend sent an unexpected shape");
    const { personaName, introMessage, suggestedQuestions } = body;
    return Response.json(
      { personaName, introMessage, suggestedQuestions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error(`[config proxy] ${reason(err)}`);
    return Response.json(
      { message: "Config unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
