function safeParseJSON(value) {
  if (!value || typeof value !== "string") return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

const TASK_INPUT_TYPES = new Set([
  "text",
  "number",
  "currency",
  "phone",
  "datetime",
  "image",
])

const TASK_INPUT_TYPE_ALIASES = {
  texto: "text",
  numero: "number",
  "número": "number",
  moeda: "currency",
  telefone: "phone",
  celular: "phone",
  data_hora: "datetime",
  "data e hora": "datetime",
  datahora: "datetime",
  imagem: "image",
  foto: "image",
}

function normalizeLookupValue(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function inferInputFieldTypeFromMetadata(...values) {
  const normalizedValues = values.map((value) => normalizeLookupValue(value)).filter(Boolean)

  for (const value of normalizedValues) {
    if (value.includes("imagem") || value.includes("foto")) return "image"
  }

  return null
}

function normalizeInputFieldType(value) {
  const normalized = normalizeLookupValue(value)
  if (TASK_INPUT_TYPES.has(normalized)) return normalized
  return TASK_INPUT_TYPE_ALIASES[normalized] || "text"
}

function resolveInputFieldType(type, label, placeholder) {
  const rawType = String(type || "").trim()
  const normalizedType = normalizeInputFieldType(rawType)
  const inferredType = inferInputFieldTypeFromMetadata(label, placeholder)

  if (inferredType === "image") return inferredType
  if (rawType) return normalizedType
  return inferredType || normalizedType
}

function toSafeKey(value, index, usedKeys) {
  const raw = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")

  let key = raw || `input_${index + 1}`
  let suffix = 1
  while (usedKeys.has(key)) {
    key = `${raw || `input_${index + 1}`}_${suffix}`
    suffix += 1
  }
  usedKeys.add(key)
  return key
}

function normalizeInputFields(
  rawInputFields,
  { fallbackLabel = null, fallbackPlaceholder = null, forceRequired = false } = {}
) {
  const source = Array.isArray(rawInputFields) ? rawInputFields : []
  const usedKeys = new Set()

  const normalized = source
    .map((item, index) => {
      const label = String(item?.label || "").trim()
      if (!label) return null
      const key = toSafeKey(item?.key, index, usedKeys)
      const placeholder = String(item?.placeholder || "").trim()
      return {
        key,
        label,
        type: resolveInputFieldType(item?.type, label, placeholder),
        placeholder: placeholder || null,
        required: item?.required !== false,
      }
    })
    .filter(Boolean)

  if (normalized.length > 0) return normalized

  const legacyLabel = String(fallbackLabel || "").trim()
  const legacyPlaceholder = String(fallbackPlaceholder || "").trim()

  if (legacyLabel) {
    usedKeys.add("input_1")
    return [
      {
        key: "input_1",
        label: legacyLabel,
        type: resolveInputFieldType(null, legacyLabel, legacyPlaceholder),
        placeholder: legacyPlaceholder || null,
        required: true,
      },
    ]
  }

  if (forceRequired) {
    return [
      {
        key: "input_1",
        label: "Input obrigatorio",
        type: resolveInputFieldType(null, "Input obrigatorio", null),
        placeholder: null,
        required: true,
      },
    ]
  }

  return []
}

function parseInputFields(serializedFields, options = {}) {
  const parsed = safeParseJSON(serializedFields)
  return normalizeInputFields(Array.isArray(parsed) ? parsed : [], options)
}

function serializeInputFields(inputFields) {
  return Array.isArray(inputFields) && inputFields.length > 0
    ? JSON.stringify(inputFields)
    : null
}

function normalizeInputValues(rawInputValues, inputFields, fallbackInputValue = null) {
  const output = {}
  const source =
    rawInputValues && typeof rawInputValues === "object" && !Array.isArray(rawInputValues)
      ? rawInputValues
      : null

  for (const field of inputFields) {
    const rawValue = source ? source[field.key] : undefined
    const textValue = String(rawValue ?? "").trim()
    if (textValue) output[field.key] = textValue
  }

  if (inputFields.length === 1 && !output[inputFields[0].key]) {
    const first = inputFields[0]
    const textValue = String(fallbackInputValue || "").trim()
    if (textValue) output[first.key] = textValue
  }

  return output
}

function parseInputValues(serializedValues, inputFields, fallbackInputValue = null) {
  const parsed = safeParseJSON(serializedValues)
  const source =
    parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null
  return normalizeInputValues(source, inputFields, fallbackInputValue)
}

function serializeInputValues(inputValues) {
  const payload =
    inputValues && typeof inputValues === "object" && !Array.isArray(inputValues)
      ? Object.fromEntries(
          Object.entries(inputValues).filter(
            ([key, value]) => key && String(value ?? "").trim()
          )
        )
      : {}

  return Object.keys(payload).length > 0 ? JSON.stringify(payload) : null
}

function getMissingRequiredFields(inputFields, inputValues) {
  const values = inputValues || {}
  return inputFields
    .filter((field) => field.required !== false)
    .filter((field) => !String(values[field.key] || "").trim())
}

function getFirstInputField(inputFields) {
  return Array.isArray(inputFields) && inputFields.length > 0 ? inputFields[0] : null
}

module.exports = {
  normalizeInputFieldType,
  normalizeInputFields,
  parseInputFields,
  serializeInputFields,
  normalizeInputValues,
  parseInputValues,
  serializeInputValues,
  getMissingRequiredFields,
  getFirstInputField,
}
