import assert from 'node:assert/strict'
import { createEncryptedApiMock } from './support/encryptedApiMock.mjs'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createSSRApp, effectScope } from 'vue'
import { renderToString } from '@vue/server-renderer'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
const { http, HttpError } = await server.ssrLoadModule('/src/api/http.ts')
const { createEncryptedTransport } = await server.ssrLoadModule('/src/api/encryptedTransport.ts')
const { session, createSessionStore } = await server.ssrLoadModule('/src/auth/session.ts')
const { login, verifyOtp, logout } = await server.ssrLoadModule('/src/auth/auth.ts')
const { employeesApi } = await server.ssrLoadModule('/src/api/employees.ts')
const { usersApi, validateUserPassword } = await server.ssrLoadModule('/src/api/users.ts')
const { logsApi } = await server.ssrLoadModule('/src/api/logs.ts')
const { useCursorLogs } = await server.ssrLoadModule('/src/composables/useCursorLogs.ts')
const { useUserIdentity } = await server.ssrLoadModule('/src/composables/useUserIdentity.ts')
const { requirePageAccess, requireOtpChallenge } = await server.ssrLoadModule('/src/auth/navigation.ts')
const { pendingLogin, createPendingLoginStore } = await server.ssrLoadModule('/src/auth/pendingLogin.ts')
const originalFetch = globalThis.fetch
let apiMock
globalThis.fetch = createEncryptedApiMock((url, init) => apiMock(url, init))
const user = (accessToken = 'old') => ({ userId: 1, username: 'admin', roles: ['HR_ADMIN'], accessToken, refreshToken: 'refresh-token' })
const unauthorized = () => new Response(null, { status: 401 })
after(async () => { globalThis.fetch = originalFetch; session.value = null; await server.close() })

test('shared HTTP client', async (t) => {
  await t.test('wire data encrypts whole bodies, query parameters and resource IDs with fresh envelopes', async () => {
    const wireCalls = []
    const peer = createEncryptedApiMock(async (url, init) => Response.json({ url, body: init.body ? JSON.parse(init.body) : null }))
    const transport = createEncryptedTransport(async (url, init) => { wireCalls.push({ url, init }); return peer(url, init) })
    const url = 'http://localhost:8080/api/v1/employees/7?size=20&sort=name&sort=id'
    const data = { fullName: 'Alex বাংলা', nested: { values: [1, true, null] } }
    const response = await transport.send(url, { method: 'PUT', body: JSON.stringify(data) })
    const decoded = await response.json()
    assert.equal(decoded.url, url)
    assert.deepEqual(decoded.body, data)
    const wire = wireCalls.at(-1)
    assert.notEqual(new URL(wire.url).pathname, new URL(url).pathname)
    assert.deepEqual([...new URL(wire.url).searchParams.keys()], ['data'])
    assert.equal(wire.url.includes('size='), false)
    assert.equal(wire.url.includes('sort='), false)
    assert.equal(wire.init.body.includes('Alex'), false)
    assert.deepEqual(Object.keys(JSON.parse(wire.init.body)), ['data'])
    assert.equal(new Headers(wire.init.headers).has('X-Transport'), true)
    await transport.send(url, { method: 'PUT', body: JSON.stringify(data) })
    assert.notEqual(wireCalls.at(-1).init.body, wire.init.body)
    assert.notEqual(wireCalls.at(-1).url, wire.url)
    assert.equal(wireCalls.filter(call => call.url.endsWith('/transport/key')).length, 1)
  })
  await t.test('plaintext, tampered and substituted responses are rejected', async () => {
    const peer = createEncryptedApiMock(async () => Response.json({ private: 'value' }))
    let mode = 'valid'
    let oldResponse
    const transport = createEncryptedTransport(async (url, init) => {
      if (url.endsWith('/transport/key')) return peer(url, init)
      const response = await peer(url, init)
      if (mode === 'plaintext') return Response.json({ private: 'value' })
      if (mode === 'substitute') return oldResponse.clone()
      if (mode === 'tamper') {
        const envelope = await response.json()
        const parts = envelope.data.split('.')
        parts[3] = (parts[3][0] === 'A' ? 'B' : 'A') + parts[3].slice(1)
        return Response.json({ data: parts.join('.') })
      }
      oldResponse = response.clone()
      return response
    })
    const url = 'http://localhost:8080/api/v1/menus'
    assert.deepEqual(await (await transport.send(url)).json(), { private: 'value' })
    mode = 'plaintext'
    await assert.rejects(transport.send(url), /did not return an encrypted response/)
    mode = 'tamper'
    await assert.rejects(transport.send(url))
    mode = 'substitute'
    await assert.rejects(transport.send(url))
  })
  await t.test('stale server keys retry once before processing, with fresh encryption', async () => {
    let bootstrap = 0
    let processed = 0
    const wire = []
    const peer = createEncryptedApiMock(async () => { processed++; return Response.json({ ok: true }) })
    const transport = createEncryptedTransport(async (url, init) => {
      if (url.endsWith('/transport/key')) { bootstrap++; return peer(url, init) }
      wire.push(init)
      if (wire.length === 1) return Response.json({ code: 'TRANSPORT_INVALID' }, { status: 400, headers: { 'X-Transport-Error': 'key-expired' } })
      return peer(url, init)
    })
    assert.deepEqual(await (await transport.send('http://localhost:8080/api/v1/employees', { method: 'POST', body: '{"fullName":"Alex"}' })).json(), { ok: true })
    assert.equal(bootstrap, 2)
    assert.equal(processed, 1)
    assert.notEqual(wire[0].body, wire[1].body)
  })
  await t.test('OTP challenge survives reload with original expiry and is never an authenticated session', async () => {
    const values = new Map()
    const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
    let now = 1000
    const first = createPendingLoginStore(storage, () => now)
    first.begin({ challengeId: 'A'.repeat(43), expiresInSeconds: 300 }, 'employee')
    const saved = JSON.parse(values.get('hrm.pending-login'))
    assert.deepEqual(Object.keys(saved).sort(), ['challengeId', 'expiresAt', 'username'])
    now = 31000
    const reloaded = createPendingLoginStore(storage, () => now)
    assert.equal(reloaded.active().expiresAt, 301000)
    assert.equal(reloaded.active().username, 'employee')
    session.value = null
    pendingLogin.begin({ challengeId: 'A'.repeat(43), expiresInSeconds: 300 }, 'employee')
    const component = { template: '<div />' }
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/login', component }, { path: '/verify-otp', component, beforeEnter: requireOtpChallenge },
      { path: '/employee', component, meta: { role: 'EMPLOYEE' } },
    ] })
    router.beforeEach(requirePageAccess)
    await router.push('/verify-otp')
    assert.equal(router.currentRoute.value.path, '/verify-otp')
    assert.equal(session.value, null)
    await router.push('/employee')
    assert.equal(router.currentRoute.value.path, '/login')
    pendingLogin.clear()
    await router.push('/verify-otp')
    assert.equal(router.currentRoute.value.path, '/login')
    now = 301001
    assert.equal(createPendingLoginStore(storage, () => now).active(), null)
    assert.equal(values.size, 0)
    values.set('hrm.pending-login', 'broken-json')
    assert.equal(createPendingLoginStore(storage).active(), null)
    assert.equal(values.size, 0)
  })
  await t.test('separate application and audit components render their own data safely', async () => {
    const { default: ApplicationLogTable } = await server.ssrLoadModule('/src/components/log-viewers/ApplicationLogTable.vue')
    const { default: AuditLogTable } = await server.ssrLoadModule('/src/components/log-viewers/AuditLogTable.vue')
    const { default: AuditLogDetails } = await server.ssrLoadModule('/src/components/log-viewers/AuditLogDetails.vue')
    const appHtml = await renderToString(createSSRApp(ApplicationLogTable, { items: [{ id: 1, loggedAt: '2026-12-14T00:00:00Z', level: 'ERROR', eventCode: 'TEST_EVENT', message: '<script>bad()</script>', userId: null }] }))
    assert.match(appHtml, /TEST_EVENT/)
    assert.match(appHtml, /&lt;script&gt;/)
    assert.doesNotMatch(appHtml, /<script>/)
    const audit = { id: 2, entityType: 'EMPLOYEE', entityId: 7, action: 'UPDATED', changes: { fullName: { old: 'Old', new: 'New' } }, changedBy: 1, changedByUsername: 'admin', changeSource: 'APPLICATION', changedAt: '2026-12-14T00:00:00Z' }
    const auditHtml = await renderToString(createSSRApp(AuditLogTable, { items: [audit], entityType: 'EMPLOYEE' }))
    assert.match(auditHtml, /admin/)
    assert.match(auditHtml, /fullName/)
    const details = await renderToString(createSSRApp(AuditLogDetails, { record: audit }))
    assert.match(details, /Captured changes/)
    assert.match(details, /Old/)
    assert.match(details, /New/)
  })
  await t.test('email defaults username while preserving an explicit username override', () => {
    const identity = useUserIdentity()
    assert.equal(identity.username.value, '')
    identity.email.value = 'alex@example.com'
    assert.equal(identity.username.value, 'alex@example.com')
    identity.email.value = 'alex.smith@example.com'
    assert.equal(identity.username.value, 'alex.smith@example.com')
    identity.username.value = 'alex.smith'
    identity.email.value = 'new-address@example.com'
    assert.equal(identity.username.value, 'alex.smith')
    identity.username.value = ''
    identity.email.value = 'other@example.com'
    assert.equal(identity.username.value, '')
    identity.username.value = 'other@example.com'
    identity.email.value = '  trimmed@example.com  '
    assert.equal(identity.username.value, 'trimmed@example.com')
    assert.equal(useUserIdentity('existing-user').username.value, 'existing-user')
  })
  await t.test('password login returns only a challenge; tokens and role routing require OTP verification', async () => {
    const challenge = { challengeId: 'A'.repeat(43), expiresInSeconds: 300 }
    for (const [role, home] of [['HR_ADMIN', '/hr-admin'], ['EMPLOYEE', '/employee']]) {
      session.value = null
      const calls = []
      apiMock = async (url, init) => {
        calls.push(url)
        assert.equal(init.headers.has('Authorization'), false)
        if (url.endsWith('/auth/login')) {
          assert.deepEqual(JSON.parse(init.body), { userName: 'admin', password: 'password' })
          return Response.json(challenge)
        }
        assert.equal(url, 'http://localhost:8080/api/v1/auth/verify-otp')
        assert.deepEqual(JSON.parse(init.body), { challengeId: challenge.challengeId, code: '000123' })
        assert.equal(session.value, null)
        return Response.json({ ...user(), roles: [role] })
      }
      assert.deepEqual(await login('admin', 'password'), challenge)
      assert.equal(pendingLogin.active().challengeId, challenge.challengeId)
      assert.equal(session.value, null)
      assert.equal(calls.length, 1)
      assert.equal(await verifyOtp(challenge.challengeId, '000123'), home)
      assert.equal(pendingLogin.active(), null)
      assert.equal(session.value.accessToken, 'old')
      assert.equal(session.value.roles[0], role)
      assert.equal(calls.length, 2)
    }
  })
  await t.test('OTP errors never authenticate or refresh; cancelled verification cannot save tokens', async () => {
    session.value = null
    let calls = 0
    apiMock = async () => { calls++; return unauthorized() }
    const challengeId = 'A'.repeat(43)
    await assert.rejects(verifyOtp(challengeId, '12345'), /six-digit/)
    assert.equal(calls, 0)
    await assert.rejects(verifyOtp(challengeId, '123456'), /Invalid or expired code/)
    assert.equal(calls, 1)
    assert.equal(session.value, null)
    apiMock = async () => new Response(null, { status: 429, headers: { 'Retry-After': '60' } })
    await assert.rejects(verifyOtp(challengeId, '123456'), /60 seconds/)
    assert.equal(session.value, null)
    const controller = new AbortController()
    apiMock = async () => { controller.abort(); return Response.json(user()) }
    await assert.rejects(verifyOtp(challengeId, '123456', controller.signal), { name: 'AbortError' })
    assert.equal(session.value, null)
    apiMock = async () => Response.json({ ...user(), roles: ['UNKNOWN'] })
    await assert.rejects(verifyOtp(challengeId, '123456'), /does not have access/)
    assert.equal(session.value, null)
    apiMock = async () => Response.json({ roles: ['HR_ADMIN'] })
    await assert.rejects(verifyOtp(challengeId, '123456'), /Unable to complete/)
    assert.equal(session.value, null)
    apiMock = async () => Response.json({ challengeId, expiresInSeconds: 0 })
    await assert.rejects(login('admin', 'password'), /Unable to start/)
  })
  await t.test('application and audit logs send exact cursor, severity, entity and size filters', async () => {
    session.value = user()
    const calls = []
    apiMock = async (url, init) => {
      assert.equal(init.method, 'GET')
      assert.equal(init.headers.get('Authorization'), 'Bearer old')
      calls.push(new URL(url))
      return Response.json({ items: [], nextBeforeId: null })
    }
    assert.deepEqual(await logsApi.application({ size: 20 }), { items: [], nextBeforeId: null })
    await logsApi.application({ size: 100, beforeId: 60, level: 'CRITICAL' })
    await logsApi.audit('EMPLOYEE', { size: 10, entityId: 7, beforeId: 40 })
    await logsApi.audit('USER', { size: 50 })
    assert.deepEqual(calls.map(url => url.pathname), ['/api/v1/logs/application', '/api/v1/logs/application', '/api/v1/logs/audit', '/api/v1/logs/audit'])
    assert.deepEqual(Object.fromEntries(calls[0].searchParams), { size: '20' })
    assert.deepEqual(Object.fromEntries(calls[1].searchParams), { size: '100', beforeId: '60', level: 'CRITICAL' })
    assert.deepEqual(Object.fromEntries(calls[2].searchParams), { size: '10', beforeId: '40', entityType: 'EMPLOYEE', entityId: '7' })
    assert.deepEqual(Object.fromEntries(calls[3].searchParams), { size: '50', entityType: 'USER' })
  })
  await t.test('cursor navigation returns to visited pages and resets history for filters and refresh', async () => {
    const scope = effectScope()
    const calls = []
    const pages = new Map([
      [undefined, { items: [{ id: 30 }, { id: 29 }], nextBeforeId: 29 }],
      [29, { items: [{ id: 28 }, { id: 27 }], nextBeforeId: 27 }],
      [27, { items: [{ id: 26 }], nextBeforeId: null }],
    ])
    const pager = scope.run(() => useCursorLogs(async (query, cursor) => {
      calls.push({ query, cursor })
      return pages.get(cursor)
    }, { size: 2 }))
    try {
      await pager.reset()
      assert.equal(pager.hasPrevious.value, false)
      await pager.next()
      assert.equal(pager.pageIndex.value, 1)
      assert.deepEqual(pager.items.value.map(row => row.id), [28, 27])
      await pager.next()
      assert.equal(pager.hasNext.value, false)
      const count = calls.length
      await pager.next()
      assert.equal(calls.length, count)
      await pager.previous()
      assert.deepEqual(pager.items.value.map(row => row.id), [28, 27])
      assert.equal(calls.at(-1).cursor, 29)
      await pager.reset({ size: 10, level: 'ERROR' })
      assert.equal(pager.pageIndex.value, 0)
      assert.equal(pager.hasPrevious.value, false)
      assert.deepEqual(calls.at(-1), { query: { size: 10, level: 'ERROR' }, cursor: undefined })
      await pager.next()
      await pager.reset()
      assert.equal(pager.pageIndex.value, 0)
      assert.deepEqual(calls.at(-1).query, { size: 10, level: 'ERROR' })
    } finally { scope.stop() }
  })
  await t.test('cursor requests ignore stale responses, retry errors and abort on view disposal', async () => {
    const scope = effectScope()
    const pending = []
    const pager = scope.run(() => useCursorLogs((query, cursor, signal) => new Promise((resolve, reject) => {
      pending.push({ query, cursor, signal, resolve, reject })
    }), { size: 20 }))
    const first = pager.reset()
    const second = pager.reset({ size: 10, entityId: 7 })
    assert.equal(pending[0].signal.aborted, true)
    pending[1].resolve({ items: [{ id: 9 }], nextBeforeId: null })
    await second
    pending[0].resolve({ items: [{ id: 99 }], nextBeforeId: 99 })
    await first
    assert.deepEqual(pager.items.value, [{ id: 9 }])
    assert.equal(pager.hasNext.value, false)
    const failure = pager.reset()
    pending[2].reject(new Error('Unable to load logs'))
    await failure
    assert.equal(pager.error.value, 'Unable to load logs')
    assert.equal(pager.loading.value, false)
    const retry = pager.load()
    pending[3].resolve({ items: [], nextBeforeId: null })
    await retry
    assert.equal(pager.error.value, '')
    const final = pager.load()
    scope.stop()
    assert.equal(pending[4].signal.aborted, true)
    pending[4].resolve({ items: [{ id: 77 }], nextBeforeId: 77 })
    await final
    assert.deepEqual(pager.items.value, [])
  })
  await t.test('logout posts refresh token before clearing session without triggering refresh', async () => {
    session.value = user()
    const original = session.value
    let calls = 0
    apiMock = async (url, init) => {
      calls++
      assert.equal(url, 'http://localhost:8080/api/v1/auth/logout')
      assert.equal(init.method, 'POST')
      assert.equal(init.headers.has('Authorization'), false)
      assert.deepEqual(JSON.parse(init.body), { refreshToken: 'refresh-token' })
      assert.equal(session.value, original)
      return new Response(null, { status: 204 })
    }
    await logout()
    assert.equal(session.value, null)
    assert.equal(calls, 1)
    await logout()
    assert.equal(calls, 1)
    session.value = user()
    apiMock = async () => new Response(null, { status: 503 })
    await assert.rejects(logout(), { status: 503 })
    assert.notEqual(session.value, null)
    apiMock = async () => { session.value = { ...user(), userId: 2 }; return new Response(null, { status: 204 }) }
    await logout()
    assert.equal(session.value.userId, 2)
  })
  await t.test('user creation matches employee-linked API contract and surfaces account conflicts', async () => {
    session.value = user()
    const input = { employeeId: 7, email: 'alex@example.com', username: 'alex.smith', password: '  strong password  ' }
    const account = { id: 12, employeeId: 7, username: 'alex.smith', active: true }
    apiMock = async (url, init) => {
      assert.equal(url, 'http://localhost:8080/api/v1/users')
      assert.equal(init.method, 'POST')
      assert.equal(init.headers.get('Authorization'), 'Bearer old')
      assert.deepEqual(JSON.parse(init.body), input)
      return Response.json(account, { status: 201 })
    }
    assert.deepEqual(await usersApi.create(input), account)
    for (const detail of ['Username already exists.', 'Employee already has a user account.', 'Employee is inactive.']) {
      apiMock = async () => Response.json({ detail }, { status: 409 })
      await assert.rejects(usersApi.create(input), { status: 409, message: detail })
    }
    apiMock = async () => Response.json({ detail: 'Employee not found.' }, { status: 404 })
    await assert.rejects(usersApi.create(input), { status: 404, message: 'Employee not found.' })
    assert.equal(validateUserPassword('a'.repeat(72)), '')
    assert.match(validateUserPassword('a'.repeat(73)), /72 bytes/)
    assert.equal(validateUserPassword('é'.repeat(36)), '')
    assert.match(validateUserPassword('é'.repeat(37)), /72 bytes/)
    assert.match(validateUserPassword('short'), /8 characters/)
    assert.match(validateUserPassword('        '), /required/)
    assert.equal(validateUserPassword('', true), '')
  })
  await t.test('user directory, details, status/password updates and deletion match backend contracts', async () => {
    session.value = user()
    const account = { id: 12, employeeId: 7, username: 'alex.smith', active: true }
    const calls = []
    apiMock = async (url, init) => {
      calls.push({ url, method: init.method, body: init.body })
      assert.equal(init.headers.get('Authorization'), 'Bearer old')
      if (init.method === 'DELETE') return new Response(null, { status: 204 })
      if (init.method === 'GET' && url.endsWith('/users')) return Response.json([account])
      if (init.method === 'PUT') return Response.json({ ...account, active: JSON.parse(init.body).isActive })
      return Response.json(account)
    }
    assert.deepEqual(await usersApi.list(), [account])
    assert.deepEqual(await usersApi.get(12), account)
    assert.equal((await usersApi.update(12, { isActive: false })).active, false)
    await usersApi.update(12, { isActive: true, password: ' new-password ' })
    assert.equal(await usersApi.delete(12), undefined)
    assert.deepEqual(calls.map(({ url, method }) => [url, method]), [
      ['http://localhost:8080/api/v1/users', 'GET'], ['http://localhost:8080/api/v1/users/12', 'GET'],
      ['http://localhost:8080/api/v1/users/12', 'PUT'], ['http://localhost:8080/api/v1/users/12', 'PUT'], ['http://localhost:8080/api/v1/users/12', 'DELETE'],
    ])
    assert.deepEqual(JSON.parse(calls[2].body), { isActive: false })
    assert.deepEqual(JSON.parse(calls[3].body), { isActive: true, password: ' new-password ' })
    apiMock = async () => new Response(null, { status: 403 })
    await assert.rejects(usersApi.update(12, { isActive: true }), { status: 403 })
  })
  await t.test('employee session survives reload and direct /users navigation is denied', async () => {
    const saved = new Map()
    const storage = {
      getItem: key => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
      removeItem: key => saved.delete(key),
    }
    const firstLoad = createSessionStore(storage)
    firstLoad.value = { ...user(), username: 'employee', roles: ['EMPLOYEE'] }
    const reloaded = createSessionStore(storage)
    assert.deepEqual(reloaded.value, firstLoad.value)
    session.value = reloaded.value
    const component = { template: '<div />' }
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/login', component }, { path: '/access-denied', component },
      { path: '/', component, meta: { role: 'HR_ADMIN' }, children: [{ path: 'users', component }] },
    ] })
    router.beforeEach(requirePageAccess)
    await router.push('/users')
    assert.equal(router.currentRoute.value.path, '/access-denied')
    assert.equal(session.value.username, 'employee')
    reloaded.value = { ...reloaded.value, accessToken: 'refreshed-token' }
    assert.equal(createSessionStore(storage).value.accessToken, 'refreshed-token')
    reloaded.value = null
    assert.equal(saved.size, 0)
    assert.equal(createSessionStore(storage).value, null)
    saved.set('hrm.session', '{broken-json')
    assert.equal(createSessionStore(storage).value, null)
    assert.equal(saved.size, 0)
    saved.set('hrm.session', JSON.stringify({ roles: ['HR_ADMIN'] }))
    assert.equal(createSessionStore(storage).value, null)
    const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') }, removeItem() { throw new Error('blocked') } }
    const inMemory = createSessionStore(blocked)
    inMemory.value = user()
    assert.equal(inMemory.value.username, 'admin')
    inMemory.value = null
  })
  await t.test('page access keeps authentication and role denial separate', async () => {
    const component = { template: '<div />' }
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/login', component },
      { path: '/access-denied', component },
      { path: '/employee', component, meta: { role: 'EMPLOYEE' } },
      { path: '/hrm', component, meta: { role: 'HR_ADMIN' }, children: [
        { path: 'employees', component },
      ] },
    ] })
    router.beforeEach(requirePageAccess)
    session.value = null
    await router.push('/hrm/employees')
    assert.equal(router.currentRoute.value.path, '/login')
    session.value = { ...user(), roles: ['EMPLOYEE'] }
    const employeeSession = session.value
    await router.push('/hrm/employees')
    assert.equal(router.currentRoute.value.path, '/access-denied')
    assert.equal(session.value, employeeSession)
    await router.push('/employee')
    assert.equal(router.currentRoute.value.path, '/employee')
    session.value = user()
    await router.push('/access-denied')
    await router.push('/employee')
    assert.equal(router.currentRoute.value.path, '/access-denied')
    await router.push('/hrm/employees')
    assert.equal(router.currentRoute.value.path, '/hrm/employees')
  })
  await t.test('employee CRUD matches backend methods, payloads and response fields', async () => {
    session.value = user()
    const calls = []
    const employee = { id: 7, employeeCode: 'EMP-007', fullName: 'Example Employee', active: true }
    apiMock = async (url, init) => {
      calls.push({ url, init })
      assert.equal(init.headers.get('Authorization'), 'Bearer old')
      if (init.method === 'DELETE') return new Response(null, { status: 204 })
      if (init.method === 'GET' && url.endsWith('/employees')) return Response.json([employee])
      if (init.method === 'PUT') return Response.json({ ...employee, active: false })
      return Response.json(employee, { status: init.method === 'POST' ? 201 : 200 })
    }
    assert.deepEqual(await employeesApi.list(), [employee])
    assert.deepEqual(await employeesApi.get(7), employee)
    assert.deepEqual(await employeesApi.create({ employeeCode: employee.employeeCode, fullName: employee.fullName }), employee)
    assert.equal((await employeesApi.update(7, { employeeCode: employee.employeeCode, fullName: employee.fullName, isActive: false })).active, false)
    assert.equal(await employeesApi.delete(7), undefined)
    assert.deepEqual(calls.map(({ url, init }) => [url, init.method]), [
      ['http://localhost:8080/api/v1/employees', 'GET'], ['http://localhost:8080/api/v1/employees/7', 'GET'],
      ['http://localhost:8080/api/v1/employees', 'POST'], ['http://localhost:8080/api/v1/employees/7', 'PUT'], ['http://localhost:8080/api/v1/employees/7', 'DELETE'],
    ])
    assert.deepEqual(JSON.parse(calls[2].init.body), { employeeCode: 'EMP-007', fullName: 'Example Employee' })
    assert.deepEqual(JSON.parse(calls[3].init.body), { employeeCode: 'EMP-007', fullName: 'Example Employee', isActive: false })
    apiMock = async () => new Response(null, { status: 409 })
    await assert.rejects(employeesApi.create({ employeeCode: 'EMP-007', fullName: 'Example Employee' }), { status: 409 })
    apiMock = async () => new Response(null, { status: 404 })
    await assert.rejects(employeesApi.get(7), { status: 404 })
  })
  await t.test('concurrent and late 401s share refresh; POST retry preserves body and headers', async () => {
    session.value = user()
    const calls = []
    let releaseLate
    const late = new Promise(resolve => { releaseLate = resolve })
    apiMock = async (url, init) => {
      calls.push({ url, init })
      if (url.endsWith('/auth/refresh')) {
        assert.equal(init.headers.has('Authorization'), false)
        assert.deepEqual(JSON.parse(init.body), { refreshToken: 'refresh-token' })
        return Response.json(user('new'))
      }
      if (init.headers.get('Authorization') === 'Bearer old') {
        if (url.endsWith('/late')) await late
        return unauthorized()
      }
      assert.equal(init.headers.get('Authorization'), 'Bearer new')
      return Response.json({ ok: true })
    }
    const lateRequest = http.get('/late')
    await Promise.all([http.post('/employees', { name: 'Example' }, { headers: { 'X-Test': 'keep' } }), http.get('/menus')])
    releaseLate()
    assert.deepEqual(await lateRequest, { ok: true })
    assert.equal(calls.filter(c => c.url === 'http://localhost:8080/api/v1/auth/refresh').length, 1)
    const posts = calls.filter(c => c.url.endsWith('/employees'))
    assert.equal(posts.length, 2)
    assert.equal(posts[0].init.body, posts[1].init.body)
    assert.equal(posts[1].init.headers.get('X-Test'), 'keep')
    assert.equal(session.value.accessToken, 'new')
  })
  await t.test('refresh failure clears session without a retry loop', async () => {
    session.value = user()
    let count = 0
    apiMock = async () => { count++; return unauthorized() }
    await assert.rejects(http.get('/menus'), e => e instanceof HttpError && e.status === 401)
    assert.equal(count, 2)
    assert.equal(session.value, null)
  })
  await t.test('a retried 401 clears session and stops after one refresh', async () => {
    session.value = user()
    let count = 0
    apiMock = async url => { count++; return url.endsWith('/refresh') ? Response.json(user('new')) : unauthorized() }
    await assert.rejects(http.get('/menus'), { status: 401 })
    assert.equal(count, 3)
    assert.equal(session.value, null)
  })
  await t.test('public login never refreshes or attaches authorization', async () => {
    session.value = user()
    let count = 0
    apiMock = async (url, init) => {
      count++
      assert.equal(url, 'http://localhost:8080/api/v1/auth/login')
      assert.equal(init.headers.has('Authorization'), false)
      assert.deepEqual(JSON.parse(init.body), { userName: 'admin', password: 'wrong' })
      return unauthorized()
    }
    await assert.rejects(login('admin', 'wrong'), /Invalid username or password/)
    assert.equal(count, 1)
  })
  await t.test('403 and 429 do not refresh; empty DELETE responses work', async () => {
    session.value = user()
    let count = 0
    apiMock = async () => { count++; return new Response(null, { status: 403 }) }
    await assert.rejects(http.get('/menus'), { status: 403 })
    assert.equal(count, 1)
    apiMock = async () => new Response(null, { status: 429, headers: { 'Retry-After': '30' } })
    await assert.rejects(http.get('/menus'), /30 seconds/)
    apiMock = async () => new Response(null, { status: 204 })
    assert.equal(await http.delete('/employees/1'), undefined)
  })
  await t.test('a refresh completing after sign out cannot restore a session', async () => {
    session.value = user()
    let release
    let started
    const refreshStarted = new Promise(resolve => { started = resolve })
    apiMock = async url => {
      if (!url.endsWith('/refresh')) return unauthorized()
      started()
      return new Promise(resolve => { release = () => resolve(Response.json(user('new'))) })
    }
    const pending = http.get('/menus')
    await refreshStarted
    session.value = null
    release()
    await assert.rejects(pending, { status: 401 })
    assert.equal(session.value, null)
  })
  await t.test('aborting one request does not cancel refresh for another', async () => {
    session.value = user()
    const controller = new AbortController()
    let release
    let started
    const refreshStarted = new Promise(resolve => { started = resolve })
    apiMock = async (url, init) => {
      if (url.endsWith('/refresh')) {
        started()
        return new Promise(resolve => { release = () => resolve(Response.json(user('new'))) })
      }
      return init.headers.get('Authorization') === 'Bearer old' ? unauthorized() : Response.json({ ok: true })
    }
    const aborted = http.get('/menus', { signal: controller.signal })
    const active = http.get('/employees')
    await refreshStarted
    controller.abort()
    release()
    await assert.rejects(aborted, { name: 'AbortError' })
    assert.deepEqual(await active, { ok: true })
  })
})
