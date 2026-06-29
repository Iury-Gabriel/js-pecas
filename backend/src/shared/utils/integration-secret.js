const crypto = require("crypto")
const { env } = require("../../infrastructure/config/env")

const ENCRYPTED_SECRET_PREFIX = "enc:v1"
const ALGORITHM = "aes-256-gcm"
const IV_LENGTH_BYTES = 12

function buildCipherKey() {
  return crypto
    .createHash("sha256")
    .update(String(env.integrationConfigSecret || ""))
    .digest()
}

function isEncryptedIntegrationSecret(value) {
  return String(value || "").startsWith(`${ENCRYPTED_SECRET_PREFIX}:`)
}

function encryptIntegrationSecret(value) {
  const normalizedValue = String(value || "").trim()
  if (!normalizedValue) return ""

  const iv = crypto.randomBytes(IV_LENGTH_BYTES)
  const cipher = crypto.createCipheriv(ALGORITHM, buildCipherKey(), iv)
  const encrypted = Buffer.concat([cipher.update(normalizedValue, "utf8"), cipher.final()])
  const authTag = cipher.getAuthTag()

  return [
    ENCRYPTED_SECRET_PREFIX,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":")
}

function decryptIntegrationSecret(value) {
  const normalizedValue = String(value || "").trim()
  if (!normalizedValue) return ""
  if (!isEncryptedIntegrationSecret(normalizedValue)) return normalizedValue

  const [, ivBase64, authTagBase64, encryptedBase64] = normalizedValue.split(":")
  if (!ivBase64 || !authTagBase64 || !encryptedBase64) {
    throw new Error("Formato de segredo criptografado invalido.")
  }

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    buildCipherKey(),
    Buffer.from(ivBase64, "base64")
  )
  decipher.setAuthTag(Buffer.from(authTagBase64, "base64"))

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedBase64, "base64")),
    decipher.final(),
  ])

  return decrypted.toString("utf8").trim()
}

function tryDecryptIntegrationSecret(value) {
  const normalizedValue = String(value || "").trim()
  if (!normalizedValue) {
    return {
      ok: true,
      value: "",
      hasStoredValue: false,
      isEncrypted: false,
    }
  }

  if (!isEncryptedIntegrationSecret(normalizedValue)) {
    return {
      ok: true,
      value: normalizedValue,
      hasStoredValue: true,
      isEncrypted: false,
    }
  }

  try {
    return {
      ok: true,
      value: decryptIntegrationSecret(normalizedValue),
      hasStoredValue: true,
      isEncrypted: true,
    }
  } catch {
    return {
      ok: false,
      value: "",
      hasStoredValue: true,
      isEncrypted: true,
    }
  }
}

function maskIntegrationSecret(value) {
  const normalizedValue = String(value || "").trim()
  if (!normalizedValue) return ""
  if (normalizedValue.length <= 4) return "********"
  return `********${normalizedValue.slice(-4)}`
}

module.exports = {
  encryptIntegrationSecret,
  decryptIntegrationSecret,
  tryDecryptIntegrationSecret,
  maskIntegrationSecret,
  isEncryptedIntegrationSecret,
}
