const encoder = new TextEncoder();
const decoder = new TextDecoder();

const bytesToBase64 = (bytes) => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const base64ToBytes = (value) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
};

export function isEncryptedMessage(value) {
  return Boolean(
    value && typeof value === 'object' && !Array.isArray(value)
    && typeof value.iv === 'string' && value.iv.length >= 16 && value.iv.length <= 64
    && typeof value.data === 'string' && value.data.length > 0 && value.data.length <= 1_000_000,
  );
}

export function isPublicKey(value) {
  return Boolean(
    value && typeof value === 'object' && !Array.isArray(value)
    && value.kty === 'EC' && value.crv === 'P-256'
    && typeof value.x === 'string' && typeof value.y === 'string',
  );
}

function isPrivateKey(value) {
  return isPublicKey(value) && typeof value.d === 'string' && value.d.length >= 32 && value.d.length <= 128;
}

export function samePublicKey(left, right) {
  return Boolean(left && right && left.kty === right.kty && left.crv === right.crv && left.x === right.x && left.y === right.y);
}

export function parseSerializedEncryptionIdentity(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!isPrivateKey(value.privateKey) || !isPublicKey(value.publicKey)) return null;
  if (!samePublicKey(value.privateKey, value.publicKey)) return null;
  return { privateKey: value.privateKey, publicKey: value.publicKey };
}

export async function createEncryptionIdentity(cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.subtle) throw new Error('Criptografia segura indisponível.');
  const keyPair = await cryptoApi.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey'],
  );
  const publicKey = await cryptoApi.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKey = await cryptoApi.subtle.exportKey('jwk', keyPair.privateKey);
  return {
    cryptoApi,
    privateKey: keyPair.privateKey,
    publicKey,
    serialized: { privateKey, publicKey },
  };
}

export async function importEncryptionIdentity(value, cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.subtle) throw new Error('Criptografia segura indisponível.');
  const serialized = parseSerializedEncryptionIdentity(value);
  if (!serialized) throw new Error('Identidade cifrada inválida.');
  const privateKey = await cryptoApi.subtle.importKey(
    'jwk', serialized.privateKey, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey'],
  );
  return { cryptoApi, privateKey, publicKey: serialized.publicKey, serialized };
}

async function sharedKey(identity, publicKey, usage) {
  if (!isPublicKey(publicKey)) throw new Error('Chave pública inválida.');
  const imported = await identity.cryptoApi.subtle.importKey(
    'jwk', publicKey, { name: 'ECDH', namedCurve: 'P-256' }, false, [],
  );
  return identity.cryptoApi.subtle.deriveKey(
    { name: 'ECDH', public: imported }, identity.privateKey,
    { name: 'AES-GCM', length: 256 }, false, [usage],
  );
}

export async function encryptFor(identity, recipientPublicKey, value) {
  const iv = identity.cryptoApi.getRandomValues(new Uint8Array(12));
  const key = await sharedKey(identity, recipientPublicKey, 'encrypt');
  const encrypted = await identity.cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(value)),
  );
  return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(encrypted)) };
}

export async function decryptFrom(identity, senderPublicKey, encrypted) {
  if (!isEncryptedMessage(encrypted)) throw new Error('Mensagem cifrada inválida.');
  const key = await sharedKey(identity, senderPublicKey, 'decrypt');
  const iv = base64ToBytes(encrypted.iv);
  const data = base64ToBytes(encrypted.data);
  const decrypted = await identity.cryptoApi.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer }, key, data.buffer,
  );
  return JSON.parse(decoder.decode(decrypted));
}
