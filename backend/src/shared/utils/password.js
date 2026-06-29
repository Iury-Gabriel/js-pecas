const crypto = require("crypto")

const ITERATIONS = 210000
const KEY_LENGTH = 32
const DIGEST = "sha256"
const PREFIX = "pbkdf2$"

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex")
  const derived = crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST).toString("hex")
  return `${PREFIX}${DIGEST}$${ITERATIONS}$${salt}$${derived}`
}

function isHashedPassword(value) {
  return typeof value === "string" && value.startsWith(PREFIX)
}

function verifyPassword(password, storedPassword) {
  if (!storedPassword || typeof storedPassword !== "string") return false

  if (!isHashedPassword(storedPassword)) {
    return storedPassword === password
  }

  const parts = storedPassword.split("$")
  if (parts.length !== 5) return false
  const [, digest, iterationsText, salt, expectedHash] = parts
  const iterations = Number(iterationsText)
  if (!Number.isInteger(iterations) || iterations <= 0) return false

  const derived = crypto.pbkdf2Sync(password, salt, iterations, KEY_LENGTH, digest).toString("hex")
  return crypto.timingSafeEqual(Buffer.from(derived), Buffer.from(expectedHash))
}

module.exports = {
  hashPassword,
  verifyPassword,
  isHashedPassword,
}
