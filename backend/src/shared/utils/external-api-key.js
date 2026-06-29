const crypto = require("crypto")

function toBase64Url(value) {
  return Buffer.from(value)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/")
  const paddingLength = (4 - (normalized.length % 4)) % 4
  const padded = normalized + "=".repeat(paddingLength)
  return Buffer.from(padded, "base64")
}

function signJwt(payload, secret) {
  const header = {
    alg: "HS256",
    typ: "JWT",
  }

  const encodedHeader = toBase64Url(JSON.stringify(header))
  const encodedPayload = toBase64Url(JSON.stringify(payload))
  const unsignedToken = `${encodedHeader}.${encodedPayload}`
  const signature = crypto
    .createHmac("sha256", secret)
    .update(unsignedToken)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")

  return `${unsignedToken}.${signature}`
}

function safeEquals(left, right) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  if (leftBuffer.length !== rightBuffer.length) return false
  return crypto.timingSafeEqual(leftBuffer, rightBuffer)
}

function verifyJwt(token, secret) {
  const parts = token.split(".")
  if (parts.length !== 3) {
    throw new Error("Formato de token invalido.")
  }

  const [encodedHeader, encodedPayload, signature] = parts
  const unsignedToken = `${encodedHeader}.${encodedPayload}`
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(unsignedToken)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")

  if (!safeEquals(signature, expectedSignature)) {
    throw new Error("Assinatura de token invalida.")
  }

  let payload
  try {
    payload = JSON.parse(fromBase64Url(encodedPayload).toString("utf8"))
  } catch {
    throw new Error("Payload de token invalido.")
  }

  if (typeof payload !== "object" || payload === null) {
    throw new Error("Payload de token invalido.")
  }

  return payload
}

function createExternalApiKeyToken({
  userId,
  secret,
  expiresInDays = 365,
  label = null,
}) {
  const nowSeconds = Math.floor(Date.now() / 1000)
  const expirationSeconds = nowSeconds + expiresInDays * 24 * 60 * 60

  const payload = {
    sub: userId,
    keyType: "external_api",
    scope: "full_access",
    label: label || null,
    iat: nowSeconds,
    exp: expirationSeconds,
    iss: "js-pecas",
  }

  const token = signJwt(payload, secret)

  return {
    token,
    payload,
    expiresAt: new Date(expirationSeconds * 1000).toISOString(),
    generatedAt: new Date(nowSeconds * 1000).toISOString(),
  }
}

function verifyExternalApiKeyToken(token, secret) {
  const payload = verifyJwt(token, secret)

  if (payload.keyType !== "external_api" || payload.scope !== "full_access") {
    throw new Error("Token nao corresponde a uma chave de API externa.")
  }

  if (!payload.sub || typeof payload.sub !== "string") {
    throw new Error("Token sem identificacao de usuario.")
  }

  if (!payload.exp || typeof payload.exp !== "number") {
    throw new Error("Token sem data de expiracao.")
  }

  const nowSeconds = Math.floor(Date.now() / 1000)
  if (payload.exp <= nowSeconds) {
    throw new Error("Token expirado.")
  }

  return payload
}

function createAppAuthToken({
  userId,
  secret,
  expiresInDays = 7,
}) {
  const nowSeconds = Math.floor(Date.now() / 1000)
  const expirationSeconds = nowSeconds + expiresInDays * 24 * 60 * 60

  const payload = {
    sub: userId,
    keyType: "app_auth",
    iat: nowSeconds,
    exp: expirationSeconds,
    iss: "js-pecas",
  }

  const token = signJwt(payload, secret)

  return {
    token,
    payload,
    expiresAt: new Date(expirationSeconds * 1000).toISOString(),
    generatedAt: new Date(nowSeconds * 1000).toISOString(),
  }
}

function verifyAppAuthToken(token, secret) {
  const payload = verifyJwt(token, secret)

  if (payload.keyType !== "app_auth") {
    throw new Error("Token nao corresponde a uma autenticacao do sistema.")
  }

  if (!payload.sub || typeof payload.sub !== "string") {
    throw new Error("Token sem identificacao de usuario.")
  }

  if (!payload.exp || typeof payload.exp !== "number") {
    throw new Error("Token sem data de expiracao.")
  }

  const nowSeconds = Math.floor(Date.now() / 1000)
  if (payload.exp <= nowSeconds) {
    throw new Error("Token expirado.")
  }

  return payload
}

module.exports = {
  createExternalApiKeyToken,
  verifyExternalApiKeyToken,
  createAppAuthToken,
  verifyAppAuthToken,
}
