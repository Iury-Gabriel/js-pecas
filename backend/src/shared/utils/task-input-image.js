const fs = require("fs")
const path = require("path")
const { normalizeInputFieldType } = require("./task-inputs")

const TASK_INPUT_IMAGES_DIR = path.join(__dirname, "../../../uploads/task-inputs")
const APP_URL = "https://apicore.sistematg.com.br"

function isBase64DataUrl(value) {
  return typeof value === "string" && value.startsWith("data:image/")
}

function normalizeTaskInputImageUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== "string") return imageUrl || null
  if (imageUrl.startsWith("data:image/")) return imageUrl
  if (imageUrl.startsWith(APP_URL)) return imageUrl
  if (imageUrl.startsWith("/uploads/")) return `${APP_URL}${imageUrl}`
  const match = imageUrl.match(/\/uploads\/task-inputs\/.+$/)
  if (match) return `${APP_URL}${match[0]}`
  return imageUrl
}

function deleteTaskInputImageFile(imageUrl) {
  if (!imageUrl) return
  try {
    const filename = path.basename(imageUrl)
    const filepath = path.join(TASK_INPUT_IMAGES_DIR, filename)
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath)
    }
  } catch {
    // ignore
  }
}

function saveTaskInputImageToDisk({ taskId, fieldKey, base64DataUrl, oldImageUrl = null }) {
  const match = String(base64DataUrl || "").match(/^data:image\/(\w+);base64,(.+)$/)
  if (!match) {
    throw new Error("Formato de imagem invalido. Envie uma imagem em base64.")
  }

  const ext = match[1] === "jpeg" ? "jpg" : match[1]
  const base64Data = match[2]
  const buffer = Buffer.from(base64Data, "base64")

  if (!fs.existsSync(TASK_INPUT_IMAGES_DIR)) {
    fs.mkdirSync(TASK_INPUT_IMAGES_DIR, { recursive: true })
  }

  if (oldImageUrl) {
    deleteTaskInputImageFile(oldImageUrl)
  }

  const filename = `${taskId}_${fieldKey}.${ext}`
  const filepath = path.join(TASK_INPUT_IMAGES_DIR, filename)
  fs.writeFileSync(filepath, buffer)

  return normalizeTaskInputImageUrl(`/uploads/task-inputs/${filename}`)
}

function removeTaskInputImages({ inputFields, inputValues }) {
  const nextInputValues =
    inputValues && typeof inputValues === "object" && !Array.isArray(inputValues)
      ? { ...inputValues }
      : {}

  let changed = false

  for (const field of Array.isArray(inputFields) ? inputFields : []) {
    if (normalizeInputFieldType(field?.type) !== "image") continue

    const currentValue = String(nextInputValues[field.key] || "").trim()
    if (!currentValue) continue

    if (!isBase64DataUrl(currentValue)) {
      deleteTaskInputImageFile(currentValue)
    }

    delete nextInputValues[field.key]
    changed = true
  }

  return {
    inputValues: nextInputValues,
    changed,
  }
}

module.exports = {
  isBase64DataUrl,
  normalizeTaskInputImageUrl,
  saveTaskInputImageToDisk,
  deleteTaskInputImageFile,
  removeTaskInputImages,
}
