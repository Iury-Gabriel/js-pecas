const fs = require("fs")
const path = require("path")

const AVATARS_DIR = path.join(__dirname, "../../../uploads/avatars")
const APP_URL = "https://apicore.sistematg.com.br"

/**
 * Saves a base64 data URL to disk and returns the absolute public URL.
 * Deletes the old file if a previous avatar URL is provided.
 *
 * @param {string} userId
 * @param {string} base64DataUrl - e.g. "data:image/png;base64,iVBOR..."
 * @param {string|null} oldAvatarUrl - previous avatar URL to delete (optional)
 * @returns {string} absolute URL like "https://apicore.sistematg.com.br/uploads/avatars/u_abc123.jpg"
 */
function saveAvatarToDisk(userId, base64DataUrl, oldAvatarUrl = null) {
  const match = base64DataUrl.match(/^data:image\/(\w+);base64,(.+)$/)
  if (!match) {
    throw new Error("Formato de avatar invalido. Envie uma imagem em base64.")
  }

  const ext = match[1] === "jpeg" ? "jpg" : match[1]
  const base64Data = match[2]
  const buffer = Buffer.from(base64Data, "base64")

  if (!fs.existsSync(AVATARS_DIR)) {
    fs.mkdirSync(AVATARS_DIR, { recursive: true })
  }

  if (oldAvatarUrl) {
    deleteAvatarFile(oldAvatarUrl)
  }

  const filename = `${userId}.${ext}`
  const filepath = path.join(AVATARS_DIR, filename)
  fs.writeFileSync(filepath, buffer)

  return `${APP_URL}/uploads/avatars/${filename}`
}

/**
 * Deletes an avatar file from disk given its public URL.
 * Silently ignores errors (file not found, etc).
 *
 * @param {string} avatarUrl - e.g. "https://apicore.sistematg.com.br/uploads/avatars/u_abc123.jpg"
 */
function deleteAvatarFile(avatarUrl) {
  if (!avatarUrl) return
  try {
    const filename = path.basename(avatarUrl)
    const filepath = path.join(AVATARS_DIR, filename)
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath)
    }
  } catch (_) {
    // ignore
  }
}

/**
 * Returns true if the string looks like a base64 data URL.
 */
function isBase64DataUrl(str) {
  return typeof str === "string" && str.startsWith("data:image/")
}

module.exports = { saveAvatarToDisk, deleteAvatarFile, isBase64DataUrl }
