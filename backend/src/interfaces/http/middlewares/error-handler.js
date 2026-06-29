const { isAppError } = require("../../../shared/errors/app-error")

function errorHandler(error, _req, res, _next) {
  if (error?.name === "ZodError") {
    const msg = error.issues?.[0]?.message || "Dados inválidos."
    return res.status(400).json({ message: msg })
  }
  if (error?.code === "P2002") {
    return res.status(409).json({ message: "Registro duplicado." })
  }
  if (isAppError(error)) {
    return res.status(error.status).json({ message: error.message })
  }
  if (error?.status && error?.message) {
    return res.status(error.status).json({ message: error.message })
  }
  console.error(error)
  return res.status(500).json({ message: "Erro interno do servidor." })
}

module.exports = { errorHandler }
