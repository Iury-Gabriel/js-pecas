const authRoutes = require("../interfaces/http/routes/auth.routes")
const usersRoutes = require("../interfaces/http/routes/users.routes")
const notificationsRoutes = require("../interfaces/http/routes/notifications.routes")
const integracoesRoutes = require("../interfaces/http/routes/integracoes.routes")

// Rotas de domínio (v2) — alinhadas às telas. Carregadas com require seguro:
// se um arquivo ainda não existir, o servidor sobe sem ele (e avisa no log).
const V2 = [
  ["/api/dashboard", "dashboard"],
  ["/api/atendimento", "atendimento"],
  ["/api/clientes", "clientes"],
  ["/api/leads", "leads"],
  ["/api/orcamentos", "orcamentos"],
  ["/api/crosssell", "crosssell"],
  ["/api/reengajamento", "reengajamento"],
  ["/api/vendedores", "vendedores"],
  ["/api/lojas", "lojas"],
  ["/api/campanhas", "campanhas"],
  ["/api/nps", "nps"],
  ["/api/indicacoes", "indicacoes"],
  ["/api/estoque", "estoque"],
  ["/api/relatorios", "relatorios"],
]

function registerRoutes(app) {
  app.use("/api/auth", authRoutes)
  app.use("/api/users", usersRoutes)
  app.use("/api/notifications", notificationsRoutes)
  app.use("/api/integrations", integracoesRoutes)

  for (const [mount, name] of V2) {
    try {
      const mod = require(`../interfaces/http/routes/v2/${name}.routes`)
      app.use(mount, mod.router || mod)
    } catch (err) {
      console.warn(`[routes] rota v2 "${name}" não carregada: ${err.message}`)
    }
  }
}

module.exports = { registerRoutes }
