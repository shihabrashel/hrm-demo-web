// Executed by the backend transport test against its real Spring Security chain.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const base = process.argv[2]
if (!base) throw new Error('Run through EncryptedTransportTests to provide the test server URL.')
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { createEncryptedTransport } = await vite.ssrLoadModule('/src/api/encryptedTransport.ts')
  const calls = []
  const transport = createEncryptedTransport(async (url, init) => {
    const routed = new URL(url)
    const endpoint = new URL(base)
    routed.host = endpoint.host
    routed.protocol = endpoint.protocol
    calls.push({ url: routed.toString(), init })
    return fetch(routed, init)
  })
  const headers = { Authorization: 'Bearer admin', 'Content-Type': 'application/json' }
  const created = await transport.send(`${base}/api/v1/employees`, { method: 'POST', headers, body: JSON.stringify({ fullName: 'Alex বাংলা' }) })
  assert.equal(created.status, 200)
  assert.equal((await created.json()).fullName, 'Alex বাংলা')
  assert.equal(calls.some(call => call.init.body?.includes('Alex')), false)
  const fetched = await transport.send(`${base}/api/v1/employees/7`, { headers })
  assert.equal((await fetched.json()).id, 7)
  assert.equal(calls.at(-1).url.endsWith('/7'), false)
  const filtered = await transport.send(`${base}/api/v1/logs/audit?size=20&entityType=EMPLOYEE`, { headers })
  assert.deepEqual(await filtered.json(), { size: 20, entityType: 'EMPLOYEE' })
  assert.equal(calls.at(-1).url.includes('entityType'), false)
  assert.equal(calls.at(-1).url.includes('size='), false)
  const unauthorized = await transport.send(`${base}/api/v1/employees/7`)
  assert.equal(unauthorized.status, 401)
  const forbidden = await transport.send(`${base}/api/v1/employees`, { method: 'POST', headers: { Authorization: 'Bearer employee' }, body: JSON.stringify({ fullName: 'Alex' }) })
  assert.equal(forbidden.status, 403)
  const deleted = await transport.send(`${base}/api/v1/users/7`, { method: 'DELETE', headers })
  assert.equal(deleted.status, 204)
  const login = await transport.send(`${base}/api/v1/auth/login`, { method: 'POST', body: JSON.stringify({ password: 'secret' }) })
  assert.equal((await login.json()).challengeId, 'challenge')
  console.log('PASS: real Vue JOSE -> Spring security/controllers -> encrypted Java responses -> frontend decryption; bodies, queries, IDs, 401, 403, login, 204.')
} finally { await vite.close() }
