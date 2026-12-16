import { apiUrl } from "./config";
import { session, type LoginResponse } from "@/auth/session";
import { encryptedTransport } from "./encryptedTransport";

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly headers: Headers,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

type HttpOptions = Omit<RequestInit, "body"> & {
  json?: unknown;
  /** Public endpoints such as login must not attach tokens or trigger refresh. */
  authenticated?: boolean;
};

const refreshes = new WeakMap<LoginResponse, Promise<LoginResponse>>();
const expiredMessage = "Your session has expired. Please sign in again.";

function expire(expected: LoginResponse | null) {
  // A response from an old session must never sign out a newer login.
  if (session.value === expected) session.value = null;
}

async function checkResponse(response: Response): Promise<Response> {
  if (response.ok) return response;
  let message = `Request failed (${response.status}). Please try again.`;
  if (response.status === 401) message = expiredMessage;
  if (response.status === 403) message = "You do not have permission to perform this action.";
  if ([400, 404, 409].includes(response.status)) {
    try {
      const problem: unknown = await response.clone().json();
      if (
        problem &&
        typeof problem === "object" &&
        "detail" in problem &&
        typeof problem.detail === "string"
      ) {
        message = problem.detail.slice(0, 500);
      }
    } catch {
      /* Keep the fallback for non-JSON error responses. */
    }
  }
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    message = retryAfter
      ? `Too many attempts. Try again in ${retryAfter} seconds.`
      : "Too many attempts. Try again shortly.";
  }
  throw new HttpError(message, response.status, response.headers);
}

async function decode<T>(response: Response): Promise<T> {
  if (response.status === 204 || response.status === 205) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return (response.headers.get("Content-Type")?.includes("json") ? JSON.parse(text) : text) as T;
}

function refreshSession(original: LoginResponse): Promise<LoginResponse> {
  const pending = refreshes.get(original);
  if (pending) return pending;
  const promise = (async () => {
    try {
      if (session.value !== original || !original.refreshToken) throw new Error(expiredMessage);
      // This public request bypasses the authorization/refresh interceptor to prevent loops.
      const updated = await request<LoginResponse>("/auth/refresh", {
        method: "POST",
        json: { refreshToken: original.refreshToken },
        authenticated: false,
      });
      if (
        !updated.accessToken ||
        !updated.refreshToken ||
        !Array.isArray(updated.roles) ||
        updated.userId !== original.userId
      ) {
        throw new Error(expiredMessage);
      }
      if (session.value !== original) throw new Error(expiredMessage);
      session.value = updated;
      return updated;
    } catch {
      expire(original);
      throw new HttpError(expiredMessage, 401, new Headers());
    }
  })();
  // Retain the resolved promise for late 401s using the same expired token.
  refreshes.set(original, promise);
  return promise;
}

async function request<T>(path: string, options: HttpOptions = {}): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//"))
    throw new Error("Use an API-relative path beginning with /.");
  const { json, authenticated = true, ...init } = options;
  const original = authenticated ? session.value : null;
  const body = json === undefined ? undefined : JSON.stringify(json);
  const send = (user: LoginResponse | null) => {
    init.signal?.throwIfAborted();
    const headers = new Headers(init.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (user) headers.set("Authorization", `Bearer ${user.accessToken}`);
    return encryptedTransport.send(apiUrl(path), { ...init, headers, body });
  };
  let response = await send(original);
  if (authenticated && response.status === 401) {
    init.signal?.throwIfAborted();
    if (!original) throw new HttpError(expiredMessage, 401, response.headers);
    const updated = await refreshSession(original);
    init.signal?.throwIfAborted();
    if (session.value !== updated) throw new HttpError(expiredMessage, 401, response.headers);
    response = await send(updated);
    if (response.status === 401) expire(updated);
  }
  return decode<T>(await checkResponse(response));
}

/** Shared request/response pipeline: versioned URLs, bearer auth, refresh, retry and errors. */
export const http = {
  request,
  get: <T>(path: string, options?: HttpOptions) => request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, json?: unknown, options?: HttpOptions) =>
    request<T>(path, { ...options, method: "POST", json }),
  put: <T>(path: string, json?: unknown, options?: HttpOptions) =>
    request<T>(path, { ...options, method: "PUT", json }),
  patch: <T>(path: string, json?: unknown, options?: HttpOptions) =>
    request<T>(path, { ...options, method: "PATCH", json }),
  delete: <T>(path: string, options?: HttpOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),
};
