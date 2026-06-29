import type { Task, TaskInputField } from "@/lib/domain-data"

export type TaskInputType = "text" | "number" | "currency" | "phone" | "datetime" | "image"

export const TASK_INPUT_TYPE_OPTIONS: Array<{ value: TaskInputType; label: string }> = [
  { value: "text", label: "Texto" },
  { value: "number", label: "Número" },
  { value: "currency", label: "Moeda" },
  { value: "phone", label: "Telefone" },
  { value: "datetime", label: "Data e Hora" },
  { value: "image", label: "IMAGEM" },
]

const TASK_INPUT_TYPES = new Set<TaskInputType>(
  TASK_INPUT_TYPE_OPTIONS.map((option) => option.value)
)

const TASK_INPUT_TYPE_ALIASES: Record<string, TaskInputType> = {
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

function normalizeLookupValue(value: unknown) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
}

function inferTaskInputTypeFromMetadata(...values: Array<unknown>): TaskInputType | null {
  const normalizedValues = values
    .map((value) => normalizeLookupValue(value))
    .filter(Boolean)

  for (const value of normalizedValues) {
    if (value.includes("imagem") || value.includes("foto")) return "image"
  }

  return null
}

export function normalizeTaskInputType(value: unknown): TaskInputType {
  const normalized = normalizeLookupValue(value)
  if (TASK_INPUT_TYPES.has(normalized as TaskInputType)) {
    return normalized as TaskInputType
  }
  return TASK_INPUT_TYPE_ALIASES[normalized] || "text"
}

function resolveTaskInputType(type: unknown, label: unknown, placeholder: unknown): TaskInputType {
  const rawType = String(type || "").trim()
  const normalizedType = normalizeTaskInputType(rawType)
  const inferredType = inferTaskInputTypeFromMetadata(label, placeholder)

  if (inferredType === "image") return inferredType
  if (rawType) return normalizedType
  return inferredType || normalizedType
}

export function getTaskInputFields(task: Task): TaskInputField[] {
  if (Array.isArray(task.inputFields) && task.inputFields.length > 0) {
    return task.inputFields
      .map((field, index) => ({
        key: field.key || `input_${index + 1}`,
        label: field.label || `Input ${index + 1}`,
        type: resolveTaskInputType(field.type, field.label, field.placeholder),
        placeholder: field.placeholder || "",
        required: field.required !== false,
      }))
      .filter((field) => field.label.trim().length > 0)
  }

  if (!task.requiresInput) return []

  return [
    {
      key: "input_1",
      label: task.inputLabel || "Input obrigatorio",
      type: resolveTaskInputType(null, task.inputLabel, task.inputPlaceholder),
      placeholder: task.inputPlaceholder || "",
      required: true,
    },
  ]
}

export function getTaskInputValues(
  task: Task,
  inputFields: TaskInputField[]
): Record<string, string> {
  const source = task.inputValues && typeof task.inputValues === "object" ? task.inputValues : {}
  const output: Record<string, string> = {}

  for (const field of inputFields) {
    const value = String(source[field.key] || "").trim()
    if (value) output[field.key] = value
  }

  if (inputFields.length === 1 && !output[inputFields[0].key]) {
    const legacyValue = String(task.inputValue || "").trim()
    if (legacyValue) output[inputFields[0].key] = legacyValue
  }

  return output
}

export function formatMaskedTaskInputValue(inputType: TaskInputType, rawValue: string) {
  if (inputType === "currency") {
    const digits = rawValue.replace(/\D/g, "")
    if (!digits) return ""
    const amount = Number(digits) / 100
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(amount)
  }

  if (inputType === "phone") {
    const digits = rawValue.replace(/\D/g, "").slice(0, 11)
    if (digits.length <= 2) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
    if (digits.length <= 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
    }
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  }

  if (inputType === "datetime") {
    const digits = rawValue.replace(/\D/g, "").slice(0, 12)
    if (digits.length <= 2) return digits
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
    if (digits.length <= 8) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
    if (digits.length <= 10) {
      return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)} ${digits.slice(8)}`
    }
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)} ${digits.slice(8, 10)}:${digits.slice(10)}`
  }

  if (inputType === "number") {
    return rawValue.replace(/[^\d.,-]/g, "")
  }

  return rawValue
}

export async function fileToDataUrl(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ""))
    reader.onerror = () => reject(new Error("Nao foi possivel ler a imagem selecionada."))
    reader.readAsDataURL(file)
  })
}
