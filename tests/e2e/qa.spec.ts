import { expect, test, type Page } from "@playwright/test"

const BACKEND_URL = "http://localhost:4000"

const credentials = {
  gestor: { email: "gestor@grupotg.com", password: "gestor123" },
  coordenador: { email: "coordenador@grupotg.com", password: "coord123" },
  auxiliar: { email: "auxiliar@grupotg.com", password: "aux123" },
}

function makeSuffix() {
  return `${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login")
  await page.getByLabel("E-mail").fill(email)
  await page.getByLabel("Senha").fill(password)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible()
}

async function openSelectByLabel(page: Page, label: string) {
  const block = page.locator(`div:has(> label:has-text("${label}"))`).first()
  await block.getByRole("combobox").click()
}

test.describe.serial("QA End-to-End", () => {
  test("API smoke + CRUD rotas principais", async ({ request }) => {
    const health = await request.get(`${BACKEND_URL}/health`)
    expect(health.ok()).toBeTruthy()

    const auth = await request.post(`${BACKEND_URL}/api/auth/login`, {
      data: credentials.gestor,
    })
    expect(auth.ok()).toBeTruthy()
    const authBody = (await auth.json()) as { accessToken?: string }
    expect(authBody.accessToken).toBeTruthy()

    const headers = { Authorization: `Bearer ${authBody.accessToken}` }
    const endpoints = [
      "/api/users",
      "/api/squads",
      "/api/clients",
      "/api/demands",
      "/api/demand-templates",
      "/api/tasks",
      "/api/dashboard/stats",
    ]

    for (const endpoint of endpoints) {
      const response = await request.get(`${BACKEND_URL}${endpoint}`, { headers })
      expect(response.ok(), `Falha em GET ${endpoint}`).toBeTruthy()
    }

    const suffix = makeSuffix()

    const createdUserResponse = await request.post(`${BACKEND_URL}/api/users`, {
      headers,
      data: {
        name: `QA Assistente ${suffix}`,
        email: `qa.assistente.${suffix}@grupotg.com`,
        password: "123456",
        role: "assistente",
      },
    })
    expect(createdUserResponse.ok()).toBeTruthy()
    const createdUser = (await createdUserResponse.json()) as { id: string }

    const createdSquadResponse = await request.post(`${BACKEND_URL}/api/squads`, {
      headers,
      data: {
        name: `Squad QA ${suffix}`,
        coordinatorId: "u3",
      },
    })
    expect(createdSquadResponse.ok()).toBeTruthy()
    const createdSquad = (await createdSquadResponse.json()) as { id: string }

    const addMemberResponse = await request.post(
      `${BACKEND_URL}/api/squads/${createdSquad.id}/members`,
      {
        headers,
        data: { userId: createdUser.id },
      }
    )
    expect(addMemberResponse.ok()).toBeTruthy()

    const removeMemberResponse = await request.delete(
      `${BACKEND_URL}/api/squads/${createdSquad.id}/members/${createdUser.id}`,
      { headers }
    )
    expect(removeMemberResponse.status()).toBe(204)

    const createdClientResponse = await request.post(`${BACKEND_URL}/api/clients`, {
      headers,
      data: {
        name: `Cliente QA ${suffix}`,
        cnpj: `99.999.${suffix.slice(-3)}/0001-99`,
        type: "fabricante",
        faturamento: 10000,
        nicho: "QA",
        status: "venda",
        coordinatorId: "u2",
      },
    })
    expect(createdClientResponse.ok()).toBeTruthy()
    const createdClient = (await createdClientResponse.json()) as { id: string }

    const createdTemplateResponse = await request.post(
      `${BACKEND_URL}/api/demand-templates`,
      {
        headers,
        data: {
          name: `Template QA ${suffix}`,
          description: "Template criado em teste automatizado.",
          category: "QA",
          defaultPriority: "media",
          defaultSla: 24,
          tasks: [
            {
              title: "Tarefa QA 1",
              type: "qa_tarefa",
              weight: 1.5,
              estimatedTime: 30,
              requiresInput: true,
              inputLabel: "Link de validação",
              inputPlaceholder: "Informe o link",
            },
          ],
        },
      }
    )
    expect(createdTemplateResponse.ok()).toBeTruthy()
    const createdTemplate = (await createdTemplateResponse.json()) as { id: string }

    const updatedTemplateResponse = await request.patch(
      `${BACKEND_URL}/api/demand-templates/${createdTemplate.id}`,
      {
        headers,
        data: {
          description: "Template atualizado pelo teste.",
        },
      }
    )
    expect(updatedTemplateResponse.ok()).toBeTruthy()

    const createdDemandResponse = await request.post(`${BACKEND_URL}/api/demands`, {
      headers,
      data: {
        clientId: createdClient.id,
        templateId: createdTemplate.id,
        executorId: "u4",
        origin: "QA",
      },
    })
    expect(createdDemandResponse.ok()).toBeTruthy()
    const createdDemand = (await createdDemandResponse.json()) as { id: string }

    const updatedDemandResponse = await request.patch(
      `${BACKEND_URL}/api/demands/${createdDemand.id}`,
      {
        headers,
        data: {
          status: "em_execucao",
        },
      }
    )
    expect(updatedDemandResponse.ok()).toBeTruthy()

    const createdTaskResponse = await request.post(`${BACKEND_URL}/api/tasks`, {
      headers,
      data: {
        demandId: createdDemand.id,
        title: "Task QA Manual",
        type: "qa_manual",
        executorId: "u4",
        weight: 1,
        estimatedTime: 15,
      },
    })
    expect(createdTaskResponse.ok()).toBeTruthy()
    const createdTask = (await createdTaskResponse.json()) as { id: string }

    const updatedTaskResponse = await request.patch(`${BACKEND_URL}/api/tasks/${createdTask.id}`, {
      headers,
      data: {
        status: "aguardando_validacao",
      },
    })
    expect(updatedTaskResponse.ok()).toBeTruthy()

    const deletedTaskResponse = await request.delete(`${BACKEND_URL}/api/tasks/${createdTask.id}`, {
      headers,
    })
    expect(deletedTaskResponse.status()).toBe(204)

    const deletedDemandResponse = await request.delete(
      `${BACKEND_URL}/api/demands/${createdDemand.id}`,
      { headers }
    )
    expect(deletedDemandResponse.status()).toBe(204)

    const deletedClientResponse = await request.delete(
      `${BACKEND_URL}/api/clients/${createdClient.id}`,
      { headers }
    )
    expect(deletedClientResponse.status()).toBe(204)
  })

  test("Gestor: botões e funcionalidades principais das telas", async ({ page }) => {
    const apiFailures: string[] = []
    page.on("response", (response) => {
      if (response.url().includes("/api/") && response.status() >= 400) {
        apiFailures.push(`${response.status()} ${response.url()}`)
      }
    })

    await loginAs(page, credentials.gestor.email, credentials.gestor.password)

    await page.getByRole("link", { name: "Clientes" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Clientes" })).toBeVisible()
    await page.getByRole("button", { name: "Exportar" }).click()
    await page.getByRole("button", { name: "Novo cliente" }).first().click()
    await expect(page.getByRole("heading", { name: "Novo cliente" })).toBeVisible()
    await page.getByRole("button", { name: "Cancelar" }).click()

    await page.getByRole("link", { name: "Demandas" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Demandas" })).toBeVisible()
    const demandasKanbanButton = page.locator('button:has-text("Kanban")').first()
    const demandasListaButton = page.locator('button:has-text("Lista")').first()
    await expect(demandasKanbanButton).toBeVisible()
    await expect(demandasListaButton).toBeVisible()
    await demandasKanbanButton.click({ force: true })
    await demandasListaButton.click({ force: true })

    const suffix = makeSuffix()
    await page.getByRole("button", { name: "Novo template" }).click()
    await expect(page.getByRole("heading", { name: "Novo template de demanda" })).toBeVisible()
    await page.getByLabel("Nome do template").fill(`Template Front QA ${suffix}`)
    await page.getByLabel("Categoria").fill("QA Front")
    const firstTemplateTaskCard = page
      .locator('p:has-text("Tarefa #1")')
      .first()
      .locator('xpath=ancestor::div[contains(@class,"rounded-md")][1]')
    await firstTemplateTaskCard
      .locator('div:has(> label:text-matches("T[ií]tulo", "i")) input')
      .first()
      .fill("Tarefa Front QA")
    await firstTemplateTaskCard
      .locator('div:has(> label:has-text("Tipo")) input')
      .first()
      .fill("qa_front")
    await page.getByRole("button", { name: "Criar template" }).click()
    await expect(page.getByRole("heading", { name: "Novo template de demanda" })).not.toBeVisible()

    await page.getByRole("button", { name: "Nova demanda" }).first().click()
    await expect(page.getByRole("heading", { name: "Nova demanda" })).toBeVisible()
    await page.getByLabel(/T[ií]tulo/i).first().fill(`Demanda Front QA ${suffix}`)
    await page.getByLabel("Descrição").fill("Demanda criada automaticamente no QA.")

    await openSelectByLabel(page, "Cliente")
    await page.getByRole("option").first().click()

    await openSelectByLabel(page, "Executor (opcional)")
    await page.getByRole("option", { name: /Maria Oliveira|Maria/ }).first().click()

    await page.getByRole("button", { name: "Criar demanda" }).click()
    await expect(page.getByRole("heading", { name: "Nova demanda" })).not.toBeVisible()

    await demandasKanbanButton.click({ force: true })
    await expect(page.locator('div[draggable="true"]').first()).toBeVisible()

    await page.getByRole("link", { name: "Tarefas" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Tarefas" })).toBeVisible()
    const tarefasListaButton = page.locator('button:has-text("Lista")').first()
    const tarefasKanbanButton = page.locator('button:has-text("Kanban")').first()
    await tarefasListaButton.click({ force: true })
    await tarefasKanbanButton.click({ force: true })
    await expect(page.locator('div[draggable="true"]').first()).toBeVisible()

    await page.getByRole("link", { name: "Equipe" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Equipe" })).toBeVisible()
    await page.getByRole("button", { name: "Novo Usuário" }).click()
    await expect(page.getByRole("heading", { name: "Cadastrar Novo Usuário" })).toBeVisible()
    await page.getByRole("button", { name: "Cancelar" }).click()
    await page.getByRole("button", { name: "Nova Equipe" }).click()
    await expect(page.getByRole("heading", { name: "Criar Nova Equipe" })).toBeVisible()
    await page.getByRole("button", { name: "Cancelar" }).click()

    await page.getByRole("link", { name: "Configurações" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Configurações" })).toBeVisible()
    await page.getByRole("button", { name: "Salvar Alterações" }).click()
    await expect(page.getByText("Alterações gerais salvas")).toBeVisible()
    await page.getByRole("tab", { name: "SLA" }).click()
    await page.getByRole("button", { name: "Salvar SLAs" }).click()
    await expect(page.getByText("Configurações de SLA salvas")).toBeVisible()

    expect(apiFailures, `Falhas de API detectadas: ${apiFailures.join(" | ")}`).toEqual([])
  })

  test("Coordenador: menu por perfil", async ({ page }) => {
    await loginAs(page, credentials.coordenador.email, credentials.coordenador.password)
    await expect(page.getByRole("link", { name: "Configurações" })).toHaveCount(0)
    await page.getByRole("link", { name: "Demandas" }).click()
    await expect(page.getByRole("button", { name: "Novo template" })).toBeVisible()
  })

  test("Auxiliar: fluxo de tarefa com input obrigatório", async ({ page }) => {
    await loginAs(page, credentials.auxiliar.email, credentials.auxiliar.password)
    await expect(page.getByRole("link", { name: "Clientes" })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Demandas" })).toHaveCount(0)

    await page.getByRole("link", { name: "Tarefas" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Tarefas" })).toBeVisible()

    await expect(page.getByText("Input obrigatório").first()).toBeVisible()
    await page.getByRole("button", { name: "Iniciar" }).first().click()

    await page.getByRole("button", { name: "Concluir" }).first().click()
    await expect(
      page.getByRole("heading", { name: "Input obrigatório para concluir" })
    ).toBeVisible()
    await page.getByLabel(/Link do produto|Informe o dado obrigatório/).fill(
      "https://qa.local/produto"
    )
    await page.getByRole("button", { name: "Confirmar conclusão" }).click()

    await expect(
      page.getByText(/enviada para validacao|enviada para validação/i)
    ).toBeVisible()
  })

  test("Responsivo: menu mobile navega sem quebrar", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()

    await loginAs(page, credentials.gestor.email, credentials.gestor.password)
    await page.getByRole("button", { name: "Abrir menu" }).click()
    await expect(page.getByRole("link", { name: "Tarefas" })).toBeVisible()
    await page.getByRole("link", { name: "Tarefas" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Tarefas" })).toBeVisible()

    await context.close()
  })
})
