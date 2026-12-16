# .

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

### API configuration

The web project's `.env` defines `VITE_API_BASE_URL=http://localhost:8080` and `VITE_API_VERSION=1`. The shared API helper combines them into full URLs, such as `http://localhost:8080/api/v1/auth/login`. Browser requests go directly to the backend; there is no Vite proxy. Set the base URL to the backend origin (or deployment prefix), without `/api/v1`. Copy `.env.example` for new environments. Restart `npm run dev` after changes; production builds embed these public values at build time and must be rebuilt when they change. When frontend and backend origins differ, configure backend CORS to allow the frontend origin, preflight requests, `Content-Type` and `Authorization` headers, and the HTTP methods used by the client.

### Shared HTTP client

Use `http` from `@/api/http` for API requests. It provides `get`, `post`, `put`, `patch`, `delete`, and `request`, with typed responses and JSON request bodies:

```ts
const menus = await http.get<MenuItem[]>('/menus', { signal })
const employee = await http.post<Employee>('/employees', employeeDetails)
```

The shared request interceptor applies the configured API version and current bearer token. The response interceptor handles HTTP errors and, on a protected request's 401, posts `{ refreshToken }` to `/auth/refresh`, updates the in-memory session, and retries the original request once. Concurrent and late 401 responses from the same expired session share one refresh. Failed refresh or another 401 on retry clears the session and returns the user to login. Public calls use `{ authenticated: false }` to skip bearer authorization and refresh; login uses this option. Cancellation of one request does not cancel a shared refresh. The session is kept in memory and mirrored to tab-scoped sessionStorage so refreshes and direct URLs preserve login. It is restored before the first route guard, updated on token refresh, and removed on sign-out or failed authentication. If browser storage is blocked, the app continues with an in-memory session.

Run the mocked HTTP regression checks with `npm run test:http`.

### Encrypted API transport

All API requests (including login, OTP verification, refresh, and logout) now pass through `src/api/encryptedTransport.ts`, called centrally by `http.ts`. Views and API service methods still receive normal objects. Install dependencies with `npm install` after pulling this change; `jose` implements standard compact JWE in the browser.

Wire format:

- `GET /api/v1/transport/key` is the public bootstrap endpoint. It returns only a public RSA JWK, its key ID, and a five-minute client cache duration. Bootstrap failures cannot be encrypted before a usable key exists.
- Each request generates a fresh random AES-256 key and UUID. The `X-Transport` header is an `RSA-OAEP-256` / `A256GCM` JWE containing that key and request metadata (method, route template, timestamp, and body/query presence). Private keys never reach the frontend; browser request keys are never persisted.
- A JSON body is sent as `{ "data": "<compact JWE>" }`. Query names and repeated values are encrypted together into `?data=<URL-safe compact JWE>`.
- Dynamic IDs on the current `/employees/{id}` and `/users/{id}` APIs are JWE path segments. These resource patterns are explicitly registered in the frontend and backend; register additional dynamic routes in both layers when introducing them. Static paths remain readable.
- Data uses `dir` / `A256GCM` JWE. Authenticated protected headers bind each part to the request ID, method, route template, and part name. Responses also bind the status. Every encryption uses a fresh random IV generated by the JOSE library. Responses contain encrypted original body text and its content type; errors are decrypted before normal HTTP error handling.
- API requests without encrypted context, plaintext body/query values, invalid tags, expired contexts, and duplicate request IDs are rejected. Redis atomically claims request IDs for 180 seconds; the request timestamp window is 120 seconds behind / 30 seconds ahead. Keep server clocks synchronized. Redis failures fail closed.
- Normal controller, validation, authentication, and authorization errors are encrypted when a valid request context exists. Requests whose encryption context cannot be established receive a minimal plaintext `TRANSPORT_INVALID` error. An unknown server key adds `X-Transport-Error: key-expired`; only this pre-processing failure is transparently retried once with a freshly fetched key. Network failures do not cause automatic mutation retries.
- `204`, `205`, `304`, and HEAD responses have no body to encrypt. HTTP methods/statuses, static paths, bearer authorization, and other HTTP/CORS headers remain visible. CORS preflight is unencrypted. Current support is synchronous JSON APIs, not multipart uploads, streaming, or SSE. The encrypted request body limit is 1 MiB; encrypted query strings still face browser/server URL-size limits.

Backend deployment:

1. Deploy and restart both projects together. Older plaintext clients and Postman requests are intentionally rejected. Existing application login/OTP/refresh logic is unchanged.
2. Run Redis; it is required for distributed replay prevention as well as existing application features.
3. Configure `TRANSPORT_PRIVATE_KEY_BASE64` with a Base64-encoded PKCS#8 RSA private key of at least 3072 bits, provided through the deployment secret manager. With no value, the backend generates a development-only key on startup. Never share a production key with JWT signing or put it in a `VITE_` variable. For multiple instances, configure the same transport key on every instance.
4. To rotate keys, first deploy the new current key with the old key in `TRANSPORT_PREVIOUS_PRIVATE_KEY_BASE64` across all instances. Keep the previous key available longer than the five-minute public-key cache plus the request validity window, then remove it. Coordinate rolling deployments so requests using either key reach an instance accepting it.
5. Keep HTTPS enabled. The public-key bootstrap is authenticated by HTTPS. Configure the exact frontend CORS origin; `X-Transport` is allowed and `X-Transport-Error` is exposed. If using a gateway, ensure it permits the custom header and expanded URL/header sizes. Do not cache encrypted responses or log decrypted bodies. The application payload logger now omits payload values, and validation errors do not log rejected values.

Encryption hides application data on the wire and in the browser Network payloads, but it cannot hide plaintext from someone debugging the frontend before encryption or after decryption. It does not replace authentication, authorization, input validation, or protection against XSS.

Verification:

- `npm run test:http` exercises normal application flows through an encrypted mock peer, plus wire-format, tamper, substitution, key-refresh, and nonce-freshness checks.
- In the backend: `./mvnw -Dmaven.compiler.proc=full -Dtest=EncryptedTransportTests test`. These tests do not need MySQL/Redis: they exercise the real security/filter/controller chain with a mocked atomic replay store. With the sibling frontend dependencies installed, they also run the real JavaScript transport against a temporary loopback server backed by Spring MockMvc, proving Java/JavaScript compatibility for bodies, Unicode, queries, IDs, security errors, login, and empty responses.
