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
