import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createMemoryHistory, createRouter } from 'vue-router'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
const { http, HttpError } = await server.ssrLoadModule('/src/api/http.ts')
const { session, createSessionStore } = await server.ssrLoadModule('/src/auth/session.ts')
const { login } = await server.ssrLoadModule('/src/auth/auth.ts')
const { employeesApi } = await server.ssrLoadModule('/src/api/employees.ts')
const { requirePageAccess } = await server.ssrLoadModule('/src/auth/navigation.ts')
const originalFetch = globalThis.fetch
const user = (accessToken = 'old') => ({ userId: 1, username: 'admin', roles: ['HR_ADMIN'], accessToken, refreshToken: 'refresh-token' })
const unauthorized = () => new Response(null, { status: 401 })
after(async () => { globalThis.fetch = originalFetch; session.value = null; await server.close() })

test('shared HTTP client', async (t) => {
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
    globalThis.fetch = async (url, init) => {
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
      ['/api/v1/employees', 'GET'], ['/api/v1/employees/7', 'GET'],
      ['/api/v1/employees', 'POST'], ['/api/v1/employees/7', 'PUT'], ['/api/v1/employees/7', 'DELETE'],
    ])
    assert.deepEqual(JSON.parse(calls[2].init.body), { employeeCode: 'EMP-007', fullName: 'Example Employee' })
    assert.deepEqual(JSON.parse(calls[3].init.body), { employeeCode: 'EMP-007', fullName: 'Example Employee', isActive: false })
    globalThis.fetch = async () => new Response(null, { status: 409 })
    await assert.rejects(employeesApi.create({ employeeCode: 'EMP-007', fullName: 'Example Employee' }), { status: 409 })
    globalThis.fetch = async () => new Response(null, { status: 404 })
    await assert.rejects(employeesApi.get(7), { status: 404 })
  })
  await t.test('concurrent and late 401s share refresh; POST retry preserves body and headers', async () => {
    session.value = user()
    const calls = []
    let releaseLate
    const late = new Promise(resolve => { releaseLate = resolve })
    globalThis.fetch = async (url, init) => {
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
    assert.equal(calls.filter(c => c.url === '/api/v1/auth/refresh').length, 1)
    const posts = calls.filter(c => c.url.endsWith('/employees'))
    assert.equal(posts.length, 2)
    assert.equal(posts[0].init.body, posts[1].init.body)
    assert.equal(posts[1].init.headers.get('X-Test'), 'keep')
    assert.equal(session.value.accessToken, 'new')
  })
  await t.test('refresh failure clears session without a retry loop', async () => {
    session.value = user()
    let count = 0
    globalThis.fetch = async () => { count++; return unauthorized() }
    await assert.rejects(http.get('/menus'), e => e instanceof HttpError && e.status === 401)
    assert.equal(count, 2)
    assert.equal(session.value, null)
  })
  await t.test('a retried 401 clears session and stops after one refresh', async () => {
    session.value = user()
    let count = 0
    globalThis.fetch = async url => { count++; return url.endsWith('/refresh') ? Response.json(user('new')) : unauthorized() }
    await assert.rejects(http.get('/menus'), { status: 401 })
    assert.equal(count, 3)
    assert.equal(session.value, null)
  })
  await t.test('public login never refreshes or attaches authorization', async () => {
    session.value = user()
    let count = 0
    globalThis.fetch = async (url, init) => {
      count++
      assert.equal(url, '/api/v1/auth/login')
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
    globalThis.fetch = async () => { count++; return new Response(null, { status: 403 }) }
    await assert.rejects(http.get('/menus'), { status: 403 })
    assert.equal(count, 1)
    globalThis.fetch = async () => new Response(null, { status: 429, headers: { 'Retry-After': '30' } })
    await assert.rejects(http.get('/menus'), /30 seconds/)
    globalThis.fetch = async () => new Response(null, { status: 204 })
    assert.equal(await http.delete('/employees/1'), undefined)
  })
  await t.test('a refresh completing after sign out cannot restore a session', async () => {
    session.value = user()
    let release
    let started
    const refreshStarted = new Promise(resolve => { started = resolve })
    globalThis.fetch = async url => {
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
    globalThis.fetch = async (url, init) => {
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
