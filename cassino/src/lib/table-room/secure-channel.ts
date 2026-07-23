// Adaptador temporário: a implementação vive uma vez no monorepo.
export {
  createEncryptionIdentity,
  decryptFrom,
  encryptFor,
  importEncryptionIdentity,
  isEncryptedMessage,
  isPublicKey,
  parseSerializedEncryptionIdentity,
  samePublicKey,
} from "@a-mesa/tabletop-core/secure-channel";
export type {
  EncryptedMessage,
  EncryptedPayload,
  EncryptionIdentity,
  SerializedEncryptionIdentity,
} from "@a-mesa/tabletop-core/secure-channel";
