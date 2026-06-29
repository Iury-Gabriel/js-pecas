const path = require("path")
const express = require("express")
const cors = require("cors")
const morgan = require("morgan")
const { resolveRequester } = require("../interfaces/http/middlewares/requester")
const { errorHandler } = require("../interfaces/http/middlewares/error-handler")
const { registerRoutes } = require("./routes")

const app = express()

const origins = (process.env.CORS_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean)
app.use(
  cors({
    origin(origin, cb) {
      if (origins.length === 0) return cb(null, true)
      if (!origin || origins.includes(origin)) return cb(null, true)
      return cb(new Error("Origin not allowed by CORS"))
    },
  })
)
app.use(express.json({ limit: "50mb" }))
app.use(express.urlencoded({ limit: "50mb", extended: true }))
app.use(morgan("dev"))
app.use(resolveRequester)
app.use("/uploads", express.static(path.join(__dirname, "../../uploads")))
app.get("/health", (_req, res) => res.json({ ok: true }))

registerRoutes(app)
app.use(errorHandler)

module.exports = { app }
