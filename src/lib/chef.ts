/** Something the chef asks the page to do. Only the types this page knows are kept. */
export type ChefAction = { type: "searchMeals"; mealIds: string[] };

/** What `POST /api/chef` answers: what it heard and what to do about it. */
export type ChefReply = {
  heard: string;
  actions: ChefAction[];
  message: string | null;
};

export type ChefResult =
  | { kind: "reply"; reply: ChefReply }
  /** The chef's daily or per-minute limit is used up (429). */
  | { kind: "resting" }
  /** No chef: no key, the provider failed, or no network. */
  | { kind: "off" };

/** The API as the browser reaches it, the first browser-side call to it (spec 0005). */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Longer than the backend's own limits on its calls to the provider; then the chef counts as off. */
const TIMEOUT_MS = 45_000;

/** The backend takes 1–200 characters of text. */
export const MAX_TEXT_LENGTH = 200;

function body(request: string | Blob): BodyInit {
  if (typeof request === "string") {
    return JSON.stringify({ text: request });
  }
  const form = new FormData();
  const extension = request.type.includes("mp4") ? "mp4" : "webm";
  form.append("audio", request, `ask.${extension}`);
  return form;
}

function readAction(action: unknown): ChefAction | null {
  if (typeof action !== "object" || action === null) return null;
  const { type, mealIds } = action as Record<string, unknown>;
  if (type !== "searchMeals" || !Array.isArray(mealIds)) return null;
  return {
    type,
    mealIds: mealIds.filter((id): id is string => typeof id === "string"),
  };
}

function readReply(json: unknown): ChefReply | null {
  if (typeof json !== "object" || json === null) return null;
  const { heard, actions, message } = json as Record<string, unknown>;
  if (typeof heard !== "string" || !Array.isArray(actions)) return null;
  return {
    heard,
    actions: actions.map(readAction).filter((action) => action !== null),
    message: typeof message === "string" ? message : null,
  };
}

/** Sends typed words or a recording to the chef. Never throws. */
export async function askChef(request: string | Blob): Promise<ChefResult> {
  try {
    const response = await fetch(`${API_URL}/api/chef`, {
      method: "POST",
      headers:
        typeof request === "string"
          ? { "Content-Type": "application/json" }
          : undefined,
      body: body(request),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 429) return { kind: "resting" };
    if (!response.ok) return { kind: "off" };
    const reply = readReply(await response.json());
    return reply === null ? { kind: "off" } : { kind: "reply", reply };
  } catch {
    return { kind: "off" };
  }
}
