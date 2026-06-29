import { test, expect } from "@playwright/test"

test("auxiliar abre demanda sem quebrar", async ({ page }) => {
  page.on("pageerror", (err) => {
    console.log("PAGEERROR:", err.stack || err.message)
  })
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      console.log("CONSOLE_ERROR:", msg.text())
    }
  })

  await page.goto("/login")
  await page.getByLabel("E-mail").fill("auxiliar@grupotg.com")
  await page.getByLabel("Senha").fill("aux123")
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.goto("/demandas")
  await expect(page.getByRole("heading", { level: 1, name: "Demandas" })).toBeVisible()

  const firstDemandRow = page.locator("tbody tr").first()
  await expect(firstDemandRow).toBeVisible()
  await firstDemandRow.click()

  await expect(page.getByRole("tab", { name: "Tarefas" })).toBeVisible()
  await expect(page.getByRole("tab", { name: "Observações" })).toBeVisible()
  await expect(page.getByRole("tab", { name: "Informações" })).toBeVisible()
})
