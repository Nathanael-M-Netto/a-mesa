export interface SerializedEncryptionIdentity { privateKey: JsonWebKey; publicKey: JsonWebKey }
export interface EncryptionIdentity {
  cryptoApi: Crypto;
  privateKey: CryptoKey;
  publicKey: JsonWebKey;
  serialized: SerializedEncryptionIdentity;
}
export interface EncryptedMessage { iv: string; data: string }
export type EncryptedPayload = EncryptedMessage;
export function isEncryptedMessage(value: unknown): value is EncryptedMessage;
export function isPublicKey(value: unknown): value is JsonWebKey;
export function samePublicKey(left?: JsonWebKey | null, right?: JsonWebKey | null): boolean;
export function parseSerializedEncryptionIdentity(value: unknown): SerializedEncryptionIdentity | null;
export function createEncryptionIdentity(cryptoApi?: Crypto): Promise<EncryptionIdentity>;
export function importEncryptionIdentity(value: unknown, cryptoApi?: Crypto): Promise<EncryptionIdentity>;
export function encryptFor(identity: EncryptionIdentity, recipientPublicKey: JsonWebKey, value: unknown): Promise<EncryptedMessage>;
export function decryptFrom<T = unknown>(identity: EncryptionIdentity, senderPublicKey: JsonWebKey, encrypted: EncryptedMessage): Promise<T>;
