require("dotenv").config()
const { app } = require("./app")
const { env } = require("../infrastructure/config/env")
const scheduler = require("./scheduler")

app.listen(env.port, () => {
  console.log(`Backend JS Pecas rodando na porta ${env.port}.`)
  scheduler.start()
})


