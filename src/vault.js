const rsa = { name: 'RSA-OAEP', hash: 'SHA-256' }
const aes = { name: 'AES-GCM', length: 256 }
const { subtle } = crypto
const random = length => crypto.getRandomValues(new Uint8Array(length))
const encode = data => btoa(String.fromCharCode(...new Uint8Array(data)))
const decode = data => Uint8Array.from(atob(data), c => c.charCodeAt(0))
const utf8 = new TextEncoder()

async function passwordKey(password, salt) {
  const base = await subtle.importKey('raw', utf8.encode(password.toLowerCase()), 'PBKDF2', false, ['deriveKey'])
  return subtle.deriveKey({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 1200000, salt
  }, base, aes, false, ['wrapKey', 'unwrapKey'])
}

// The weekly publisher needs only the public key. The password stays out of CI.
export async function createAccess(password) {
  if (!password) throw Error('Missing password')
  const { publicKey, privateKey } = await subtle.generateKey({
    ...rsa, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1])
  }, true, ['wrapKey', 'unwrapKey'])
  const salt = random(16)
  const iv = random(12)
  const wrapped = await subtle.wrapKey('pkcs8', privateKey, await passwordKey(password, salt), { name: aes.name, iv })
  return {
    salt: encode(salt), iv: encode(iv), wrapped: encode(wrapped),
    publicKey: encode(await subtle.exportKey('spki', publicKey))
  }
}

export async function seal(publicKey, report) {
  const recipient = await subtle.importKey('spki', decode(publicKey), rsa, false, ['wrapKey'])
  const key = await subtle.generateKey(aes, true, ['encrypt'])
  const iv = random(12)
  const bytes = utf8.encode(JSON.stringify(report))
  const ciphertext = await subtle.encrypt({ name: aes.name, iv }, key, bytes)
  return {
    iv: encode(iv), key: encode(await subtle.wrapKey('raw', key, recipient, rsa)),
    ciphertext: encode(ciphertext)
  }
}

export async function unlock(password, access) {
  const key = await passwordKey(password, decode(access.salt))
  return subtle.unwrapKey('pkcs8', decode(access.wrapped), key,
    { name: aes.name, iv: decode(access.iv) }, rsa, false, ['unwrapKey'])
}

export async function readReport(privateKey, envelope) {
  const key = await subtle.unwrapKey('raw', decode(envelope.key), privateKey, rsa, aes, false, ['decrypt'])
  const plaintext = await subtle.decrypt({ name: aes.name, iv: decode(envelope.iv) }, key, decode(envelope.ciphertext))
  return JSON.parse(new TextDecoder().decode(plaintext))
}
