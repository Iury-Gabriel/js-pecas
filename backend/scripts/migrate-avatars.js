/**
 * migrate-avatars.js
 *
 * Reads all users with base64 avatar data URLs from the database,
 * saves each one as a file in uploads/avatars/, and updates the
 * avatar column to the public URL path.
 *
 * Run once:
 *   node backend/scripts/migrate-avatars.js
 *
 * Safe to re-run: skips users whose avatar is already a URL.
 */

const fs = require("fs")
const path = require("path")

// Bootstrap env
require("dotenv").config({ path: path.join(__dirname, "../.env") })

const { PrismaClient } = require("@prisma/client")

const prisma = new PrismaClient()
const AVATARS_DIR = path.join(__dirname, "../uploads/avatars")
const APP_URL = "https://apicore.sistematg.com.br"

async function main() {
  console.log("Starting avatar migration...")

  if (!fs.existsSync(AVATARS_DIR)) {
    fs.mkdirSync(AVATARS_DIR, { recursive: true })
    console.log(`Created directory: ${AVATARS_DIR}`)
  }

  const users = await prisma.user.findMany({
    where: { avatar: { not: null } },
    select: { id: true, avatar: true },
  })

  console.log(`Found ${users.length} users with avatar set.`)

  let migrated = 0
  let skipped = 0
  let errors = 0

  for (const user of users) {
    const { id, avatar } = user

    // Skip if already the correct absolute URL
    if (avatar.startsWith(APP_URL)) {
      skipped++
      continue
    }

    try {
      // Case 1: already a relative path like /uploads/avatars/u_xxx.jpg — just fix the URL
      if (avatar.startsWith("/uploads/avatars/")) {
        const filename = path.basename(avatar)
        const newUrl = `${APP_URL}/uploads/avatars/${filename}`
        await prisma.user.update({ where: { id }, data: { avatar: newUrl } })
        console.log(`  [FIX] User ${id} -> ${newUrl}`)
        migrated++
        continue
      }

      // Case 2: base64 data URL — save to disk and store absolute URL
      const match = avatar.match(/^data:image\/(\w+);base64,(.+)$/)
      if (!match) {
        console.warn(`  [SKIP] User ${id}: unrecognized base64 format`)
        skipped++
        continue
      }

      const ext = match[1] === "jpeg" ? "jpg" : match[1]
      const base64Data = match[2]
      const buffer = Buffer.from(base64Data, "base64")

      const filename = `${id}.${ext}`
      const filepath = path.join(AVATARS_DIR, filename)
      fs.writeFileSync(filepath, buffer)

      const newUrl = `${APP_URL}/uploads/avatars/${filename}`
      await prisma.user.update({
        where: { id },
        data: { avatar: newUrl },
      })

      console.log(`  [OK] User ${id} -> ${newUrl} (${(buffer.length / 1024).toFixed(1)} KB)`)
      migrated++
    } catch (err) {
      console.error(`  [ERROR] User ${id}: ${err.message}`)
      errors++
    }
  }

  console.log("\n--- Migration complete ---")
  console.log(`  Migrated : ${migrated}`)
  console.log(`  Skipped  : ${skipped} (already URL or unrecognized)`)
  console.log(`  Errors   : ${errors}`)
}

main()
  .catch((err) => {
    console.error("Fatal error:", err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
