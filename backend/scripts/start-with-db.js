/* eslint-disable no-console */
const { spawn } = require("node:child_process")

const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm"
const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx"

function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: false,
      ...options,
    })

    child.on("exit", (code) => resolve(code === 0))
    child.on("error", () => resolve(false))
  })
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function runWithRetries(label, command, args, retries, delayMs) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    console.log(`[bootstrap] ${label} (attempt ${attempt}/${retries})`)
    const ok = await run(command, args)
    if (ok) return true
    if (attempt < retries) {
      console.log(`[bootstrap] Failed, waiting ${delayMs}ms before retry...`)
      await delay(delayMs)
    }
  }
  return false
}

function startBackend() {
  console.log("[bootstrap] Starting backend...")

  const child = spawn("node", ["src/main/server.js"], {
    stdio: "inherit",
    shell: false,
  })

  child.on("exit", (code) => {
    process.exit(code ?? 0)
  })

  const forwardSignal = (signal) => {
    if (!child.killed) child.kill(signal)
  }

  process.on("SIGINT", () => forwardSignal("SIGINT"))
  process.on("SIGTERM", () => forwardSignal("SIGTERM"))
}

async function main() {
  const retries = Number(process.env.PRISMA_BOOTSTRAP_RETRIES || 20)
  const delayMs = Number(process.env.PRISMA_BOOTSTRAP_DELAY_MS || 3000)

  console.log("[bootstrap] Running prisma generate...")
  if (!(await run(npxCmd, ["prisma", "generate"]))) {
    console.error("[bootstrap] prisma generate failed.")
    process.exit(1)
  }

  const migrated = await runWithRetries(
    "Applying migrations (prisma migrate deploy)",
    npxCmd,
    ["prisma", "migrate", "deploy"],
    retries,
    delayMs
  )

  if (!migrated) {
    console.log("[bootstrap] Fallback: syncing schema with prisma db push...")
    const pushed = await runWithRetries(
      "Syncing schema (prisma db push)",
      npxCmd,
      ["prisma", "db", "push"],
      retries,
      delayMs
    )

    if (!pushed) {
      console.error("[bootstrap] Could not connect/apply schema to database.")
      process.exit(1)
    }
  }

  if (process.env.PRISMA_RUN_SEED === "true") {
    console.log("[bootstrap] Running seed (PRISMA_RUN_SEED=true)...")
    if (!(await run(npmCmd, ["run", "prisma:seed"]))) {
      console.error("[bootstrap] Seed failed.")
      process.exit(1)
    }
  }

  startBackend()
}

main()
