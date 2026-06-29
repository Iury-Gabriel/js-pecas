const crypto = require("crypto")

const IV_LENGTH = 12
const AUTH_TAG_LENGTH = 16
const KEY_LENGTH = 32
const SCRYPT_N = 16384
const SCRYPT_R = 8
const SCRYPT_P = 1

let derivedKey = null

function getConfig() {
  const secret = process.env.CLIENT_SYNC_SECRET || ""
  const salt = process.env.CLIENT_SYNC_SALT || ""
  const token = process.env.TGADMIN_SYNC_TOKEN || ""
  return { secret, salt, token }
}

function isConfigured() {
  const { secret, salt, token } = getConfig()
  return secret.length >= 32 && salt.length >= 16 && token.length >= 32
}

function deriveKey() {
  if (derivedKey) return derivedKey
  const { secret, salt } = getConfig()
  if (!secret || !salt) return null
  derivedKey = crypto.scryptSync(secret, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  })
  return derivedKey
}

function encrypt(plainObject) {
  const key = deriveKey()
  if (!key) throw new Error("Sync cipher not configured")
  const iv = crypto.randomBytes(IV_LENGTH)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const json = JSON.stringify(plainObject)
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()])
  const authTag = cipher.getAuthTag()
  const combined = Buffer.concat([iv, authTag, encrypted])
  return combined.toString("base64")
}

function decrypt(base64Payload) {
  const key = deriveKey()
  if (!key) throw new Error("Sync cipher not configured")
  const buffer = Buffer.from(base64Payload, "base64")
  if (buffer.length < IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error("Invalid cipher payload: too short")
  }
  const iv = buffer.subarray(0, IV_LENGTH)
  const authTag = buffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH)
  const ciphertext = buffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH)
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return JSON.parse(decrypted.toString("utf8"))
}

function verifySyncToken(headerValue) {
  const { token } = getConfig()
  if (!token || !headerValue) return false
  const tokenBuf = Buffer.from(token)
  const headerBuf = Buffer.from(headerValue)
  if (tokenBuf.length !== headerBuf.length) return false
  return crypto.timingSafeEqual(tokenBuf, headerBuf)
}

module.exports = {
  encrypt,
  decrypt,
  verifySyncToken,
  isConfigured,
}
