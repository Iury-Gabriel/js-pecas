const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || "development",
  authJwtSecret: process.env.AUTH_JWT_SECRET || "change_me_auth_jwt_secret",
  authJwtTokenDays: Number(process.env.AUTH_JWT_TOKEN_DAYS || 7),
  integrationConfigSecret:
    process.env.INTEGRATION_CONFIG_SECRET || process.env.AUTH_JWT_SECRET || "change_me_integration_secret",
  databaseUrl: process.env.DATABASE_URL || "file:./dev.db",
}

module.exports = { env }
