import { CompactEncrypt, compactDecrypt, importJWK, base64url, type JWK } from "jose";
import { apiUrl } from "./config";

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
interface PublicKey {
  kid: string;
  jwk: JWK;
  cacheSeconds: number;
}
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** Standard JWE envelopes. Only the public key is cached; request keys never persist. */
export function createEncryptedTransport(fetcher: Fetcher = (url, init) => fetch(url, init)) {
  let cached: { value: PublicKey; expires: number } | undefined;
  let fetching: Promise<PublicKey> | undefined;
  async function publicKey(): Promise<PublicKey> {
    if (cached && cached.expires > Date.now()) return cached.value;
    if (fetching) return fetching;
    fetching = (async () => {
      const response = await fetcher(apiUrl("/transport/key"), {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok)
        throw new Error("Unable to establish encrypted communication. Please try again.");
      const value = (await response.json()) as PublicKey;
      if (!value.kid || value.jwk?.kty !== "RSA" || !value.jwk.n || !value.jwk.e)
        throw new Error("Invalid server encryption key.");
      cached = {
        value,
        expires: Date.now() + Math.min(Math.max(value.cacheSeconds || 0, 0), 300) * 1000,
      };
      return value;
    })();
    try {
      return await fetching;
    } finally {
      fetching = undefined;
    }
  }

  async function send(url: string, init: RequestInit = {}, retryKey = true): Promise<Response> {
    init.signal?.throwIfAborted();
    const published = await publicKey();
    init.signal?.throwIfAborted();
    const serverKey = await importJWK(published.jwk, "RSA-OAEP-256");
    const requestKey = crypto.getRandomValues(new Uint8Array(32));
    const id = crypto.randomUUID();
    const method = (init.method ?? "GET").toUpperCase();
    const original = new URL(url);
    const wire = new URL(url);
    const pathMatch = original.pathname.match(/^(.*\/(?:employees|users))\/([^/]+)$/);
    const route = pathMatch ? `${pathMatch[1]}/{id}` : original.pathname;
    const binding = { rid: id, method, route };
    const encryptPart = async (data: Uint8Array, part: string) =>
      new CompactEncrypt(data)
        .setProtectedHeader({ alg: "dir", enc: "A256GCM", ...binding, part })
        .encrypt(requestKey);
    if (pathMatch) {
      const value = decodeURIComponent(pathMatch[2]!);
      if (!/^[1-9][0-9]{0,18}$/.test(value)) throw new Error("Invalid resource ID.");
      wire.pathname = `${pathMatch[1]}/${await encryptPart(encoder.encode(value), "path:id")}`;
    }
    const hasQuery = original.search.length > 0;
    if (hasQuery) {
      const query: Record<string, string[]> = Object.create(null);
      for (const [name, value] of original.searchParams) (query[name] ??= []).push(value);
      wire.search = new URLSearchParams({
        data: await encryptPart(encoder.encode(JSON.stringify(query)), "query"),
      }).toString();
    }
    const hasBody = init.body !== undefined && init.body !== null;
    if (hasBody && typeof init.body !== "string")
      throw new Error("Encrypted transport currently accepts JSON request bodies only.");
    const context = await new CompactEncrypt(
      encoder.encode(
        JSON.stringify({
          v: 1,
          id,
          iat: Math.floor(Date.now() / 1000),
          method,
          route,
          key: base64url.encode(requestKey),
          body: hasBody,
          query: hasQuery,
        }),
      ),
    )
      .setProtectedHeader({
        alg: "RSA-OAEP-256",
        enc: "A256GCM",
        kid: published.kid,
        typ: "HRM-CTX",
      })
      .encrypt(serverKey);
    const headers = new Headers(init.headers);
    headers.set("X-Transport", context);
    headers.set("Accept", "application/json");
    if (hasBody) headers.set("Content-Type", "application/json");
    const body = hasBody
      ? JSON.stringify({ data: await encryptPart(encoder.encode(init.body as string), "body") })
      : undefined;
    init.signal?.throwIfAborted();
    const response = await fetcher(wire.toString(), {
      ...init,
      method,
      headers,
      body,
      cache: "no-store",
    });
    // A stale key is rejected before processing; only this explicit failure is retried.
    if (
      retryKey &&
      response.status === 400 &&
      response.headers.get("X-Transport-Error") === "key-expired"
    ) {
      cached = undefined;
      return send(url, init, false);
    }
    if ([204, 205, 304].includes(response.status) || method === "HEAD") return response;
    const envelope: unknown = await response.json();
    if (
      !envelope ||
      typeof envelope !== "object" ||
      !("data" in envelope) ||
      typeof envelope.data !== "string"
    ) {
      throw new Error(
        "The API did not return an encrypted response. Check that both projects use the encrypted transport.",
      );
    }
    const { plaintext, protectedHeader } = await compactDecrypt(envelope.data, requestKey, {
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
    });
    if (
      protectedHeader.rid !== id ||
      protectedHeader.part !== "response" ||
      protectedHeader.method !== method ||
      protectedHeader.route !== route ||
      protectedHeader.status !== response.status
    )
      throw new Error("Encrypted response does not match this request.");
    const decoded = JSON.parse(decoder.decode(plaintext)) as { body: string; contentType: string };
    if (typeof decoded.body !== "string" || typeof decoded.contentType !== "string")
      throw new Error("Invalid encrypted response.");
    const decodedHeaders = new Headers(response.headers);
    decodedHeaders.delete("Content-Length");
    decodedHeaders.delete("Content-Encoding");
    decodedHeaders.set("Content-Type", decoded.contentType);
    return new Response(decoded.body, {
      status: response.status,
      statusText: response.statusText,
      headers: decodedHeaders,
    });
  }
  return { send };
}

export const encryptedTransport = createEncryptedTransport();
