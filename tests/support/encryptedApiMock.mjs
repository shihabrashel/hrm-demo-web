import { generateKeyPair, exportJWK, CompactEncrypt, compactDecrypt, base64url } from 'jose'

const { publicKey, privateKey } = await generateKeyPair('RSA-OAEP-256', { modulusLength: 3072 })
const jwk = await exportJWK(publicKey)
const encoder = new TextEncoder()
const decoder = new TextDecoder()

/** Test server wire adapter: existing business tests keep asserting controller-level data. */
export function createEncryptedApiMock(handler) {
  const seen = new Set()
  return async (url, init = {}) => {
    if (new URL(url).pathname.endsWith('/transport/key')) return Response.json({ kid: 'test-key', jwk, cacheSeconds: 300 })
    const context = JSON.parse(decoder.decode((await compactDecrypt(new Headers(init.headers).get('X-Transport'), privateKey)).plaintext))
    const key = base64url.decode(context.key)
    const decryptPart = async (value, part) => {
      const decrypted = await compactDecrypt(value, key)
      if (decrypted.protectedHeader.rid !== context.id || decrypted.protectedHeader.part !== part || decrypted.protectedHeader.route !== context.route || decrypted.protectedHeader.method !== context.method) throw new Error('Invalid binding')
      return decoder.decode(decrypted.plaintext)
    }
    if (seen.has(context.id)) throw new Error('Replayed request')
    seen.add(context.id)
    const plainUrl = new URL(url)
    if (context.route.endsWith('/{id}')) {
      const index = plainUrl.pathname.lastIndexOf('/')
      plainUrl.pathname = plainUrl.pathname.slice(0, index + 1) + await decryptPart(plainUrl.pathname.slice(index + 1), 'path:id')
    }
    const query = plainUrl.searchParams.get('data')
    plainUrl.search = ''
    if (query) {
      for (const [name, values] of Object.entries(JSON.parse(await decryptPart(query, 'query')))) {
        for (const value of values) plainUrl.searchParams.append(name, value)
      }
    }
    const body = init.body ? await decryptPart(JSON.parse(init.body).data, 'body') : undefined
    const response = await handler(plainUrl.toString(), { ...init, body })
    if ([204, 205, 304].includes(response.status)) return response
    const encrypted = await new CompactEncrypt(encoder.encode(JSON.stringify({ contentType: response.headers.get('Content-Type') ?? 'application/json', body: await response.text() })))
      .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', rid: context.id, part: 'response', method: context.method, route: context.route, status: response.status }).encrypt(key)
    return Response.json({ data: encrypted }, { status: response.status, headers: response.headers })
  }
}
