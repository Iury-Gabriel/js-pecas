# Exemplo de Backend com DDD + Clean Architecture

Abaixo está um exemplo **didático** baseado exatamente nesta estrutura:

```txt
src/
│
├── domain/
│   ├── entities/
│   ├── value-objects/
│   ├── aggregates/
│   ├── repositories/
│   ├── services/
│   └── events/
│
├── application/
│   ├── use-cases/
│   ├── dto/
│   ├── mappers/
│   └── services/
│
├── infrastructure/
│   ├── database/
│   │   ├── models/
│   │   ├── migrations/
│   │   └── repositories/
│   ├── external/
│   ├── queue/
│   └── config/
│
├── interfaces/
│   ├── http/
│   │   ├── controllers/
│   │   ├── routes/
│   │   └── middlewares/
│   ├── graphql/
│   └── cli/
│
├── shared/
│   ├── utils/
│   ├── errors/
│   └── constants/
│
└── main/
    ├── app.ts
    ├── server.ts
    └── routes.ts
```

Neste exemplo vou usar um fluxo simples de **criação de usuário** com:
- `User`
- `Email`
- `CreateUserUseCase`
- `UserRepository`
- controller HTTP
- repositório em memória / exemplo de infra

---

# Estrutura de arquivos com exemplo de conteúdo

```txt
src/
├── domain/
│   ├── entities/
│   │   └── User.ts
│   ├── value-objects/
│   │   └── Email.ts
│   ├── aggregates/
│   │   └── UserAggregate.ts
│   ├── repositories/
│   │   └── IUserRepository.ts
│   ├── services/
│   │   └── UserDomainService.ts
│   └── events/
│       └── UserCreatedEvent.ts
│
├── application/
│   ├── use-cases/
│   │   └── CreateUserUseCase.ts
│   ├── dto/
│   │   └── CreateUserDTO.ts
│   ├── mappers/
│   │   └── UserMapper.ts
│   └── services/
│       └── UserApplicationService.ts
│
├── infrastructure/
│   ├── database/
│   │   ├── models/
│   │   │   └── UserModel.ts
│   │   ├── migrations/
│   │   │   └── 001-create-users-table.sql
│   │   └── repositories/
│   │       └── InMemoryUserRepository.ts
│   ├── external/
│   │   └── EmailGateway.ts
│   ├── queue/
│   │   └── UserCreatedPublisher.ts
│   └── config/
│       └── env.ts
│
├── interfaces/
│   ├── http/
│   │   ├── controllers/
│   │   │   └── UserController.ts
│   │   ├── routes/
│   │   │   └── userRoutes.ts
│   │   └── middlewares/
│   │       └── errorHandler.ts
│   ├── graphql/
│   │   └── userResolver.ts
│   └── cli/
│       └── create-user.ts
│
├── shared/
│   ├── utils/
│   │   └── generateId.ts
│   ├── errors/
│   │   └── AppError.ts
│   └── constants/
│       └── messages.ts
│
└── main/
    ├── app.ts
    ├── server.ts
    └── routes.ts
```

---

# 1) `domain/entities/User.ts`

```ts
import { Email } from '../value-objects/Email'

export class User {
  constructor(
    public readonly id: string,
    public name: string,
    public email: Email,
    public readonly createdAt: Date = new Date()
  ) {
    if (!name || name.trim().length < 2) {
      throw new Error('User name must have at least 2 characters')
    }
  }

  changeName(newName: string) {
    if (!newName || newName.trim().length < 2) {
      throw new Error('User name must have at least 2 characters')
    }

    this.name = newName
  }

  changeEmail(newEmail: Email) {
    this.email = newEmail
  }
}
```

**Função:** entidade principal com regra de negócio básica.

---

# 2) `domain/value-objects/Email.ts`

```ts
export class Email {
  private readonly value: string

  constructor(value: string) {
    const normalized = value.trim().toLowerCase()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailRegex.test(normalized)) {
      throw new Error('Invalid email')
    }

    this.value = normalized
  }

  getValue(): string {
    return this.value
  }

  equals(other: Email): boolean {
    return this.value === other.getValue()
  }
}
```

**Função:** encapsular regra e validação de e-mail.

---

# 3) `domain/aggregates/UserAggregate.ts`

```ts
import { User } from '../entities/User'
import { UserCreatedEvent } from '../events/UserCreatedEvent'

export class UserAggregate {
  private domainEvents: unknown[] = []

  constructor(public readonly user: User) {}

  markAsCreated() {
    this.domainEvents.push(new UserCreatedEvent(this.user.id, this.user.email.getValue()))
  }

  pullEvents() {
    const events = [...this.domainEvents]
    this.domainEvents = []
    return events
  }
}
```

**Função:** concentrar entidade + eventos relacionados ao agregado.

---

# 4) `domain/repositories/IUserRepository.ts`

```ts
import { User } from '../entities/User'

export interface IUserRepository {
  save(user: User): Promise<void>
  findByEmail(email: string): Promise<User | null>
  findById(id: string): Promise<User | null>
  list(): Promise<User[]>
}
```

**Função:** contrato do repositório, sem depender da implementação.

---

# 5) `domain/services/UserDomainService.ts`

```ts
import { IUserRepository } from '../repositories/IUserRepository'

export class UserDomainService {
  constructor(private readonly userRepository: IUserRepository) {}

  async emailAlreadyExists(email: string): Promise<boolean> {
    const user = await this.userRepository.findByEmail(email)
    return !!user
  }
}
```

**Função:** regra de domínio que depende de repositório.

---

# 6) `domain/events/UserCreatedEvent.ts`

```ts
export class UserCreatedEvent {
  public readonly occurredAt: Date

  constructor(
    public readonly userId: string,
    public readonly email: string
  ) {
    this.occurredAt = new Date()
  }
}
```

**Função:** evento de domínio para sinalizar criação do usuário.

---

# 7) `application/dto/CreateUserDTO.ts`

```ts
export interface CreateUserDTO {
  name: string
  email: string
}
```

**Função:** objeto de entrada do caso de uso.

---

# 8) `application/mappers/UserMapper.ts`

```ts
import { User } from '../../domain/entities/User'

export class UserMapper {
  static toResponse(user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email.getValue(),
      createdAt: user.createdAt
    }
  }
}
```

**Função:** transformar entidade em objeto de resposta.

---

# 9) `application/use-cases/CreateUserUseCase.ts`

```ts
import { CreateUserDTO } from '../dto/CreateUserDTO'
import { Email } from '../../domain/value-objects/Email'
import { User } from '../../domain/entities/User'
import { IUserRepository } from '../../domain/repositories/IUserRepository'
import { UserDomainService } from '../../domain/services/UserDomainService'
import { generateId } from '../../shared/utils/generateId'
import { UserMapper } from '../mappers/UserMapper'
import { UserAggregate } from '../../domain/aggregates/UserAggregate'

export class CreateUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly userDomainService: UserDomainService
  ) {}

  async execute(input: CreateUserDTO) {
    const email = new Email(input.email)

    const alreadyExists = await this.userDomainService.emailAlreadyExists(email.getValue())
    if (alreadyExists) {
      throw new Error('E-mail already registered')
    }

    const user = new User(generateId(), input.name, email)
    const aggregate = new UserAggregate(user)

    aggregate.markAsCreated()

    await this.userRepository.save(user)

    return {
      user: UserMapper.toResponse(user),
      events: aggregate.pullEvents()
    }
  }
}
```

**Função:** orquestrar o fluxo de criação do usuário.

---

# 10) `application/services/UserApplicationService.ts`

```ts
import { CreateUserUseCase } from '../use-cases/CreateUserUseCase'
import { CreateUserDTO } from '../dto/CreateUserDTO'

export class UserApplicationService {
  constructor(private readonly createUserUseCase: CreateUserUseCase) {}

  async create(input: CreateUserDTO) {
    return this.createUserUseCase.execute(input)
  }
}
```

**Função:** camada opcional de orquestração entre interface e use case.

---

# 11) `infrastructure/database/models/UserModel.ts`

```ts
export interface UserModel {
  id: string
  name: string
  email: string
  created_at: Date
}
```

**Função:** modelo de persistência. Não é a entidade de domínio.

---

# 12) `infrastructure/database/migrations/001-create-users-table.sql`

```sql
CREATE TABLE users (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

**Função:** migration do banco.

---

# 13) `infrastructure/database/repositories/InMemoryUserRepository.ts`

```ts
import { IUserRepository } from '../../../domain/repositories/IUserRepository'
import { User } from '../../../domain/entities/User'

export class InMemoryUserRepository implements IUserRepository {
  private users: User[] = []

  async save(user: User): Promise<void> {
    this.users.push(user)
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = this.users.find(u => u.email.getValue() === email)
    return user ?? null
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.find(u => u.id === id)
    return user ?? null
  }

  async list(): Promise<User[]> {
    return this.users
  }
}
```

**Função:** implementação concreta do contrato de repositório.

---

# 14) `infrastructure/external/EmailGateway.ts`

```ts
export class EmailGateway {
  async sendWelcomeEmail(to: string, name: string): Promise<void> {
    console.log(`Sending welcome email to ${name} <${to}>`)
  }
}
```

**Função:** integração com serviço externo.

---

# 15) `infrastructure/queue/UserCreatedPublisher.ts`

```ts
import { UserCreatedEvent } from '../../domain/events/UserCreatedEvent'

export class UserCreatedPublisher {
  async publish(event: UserCreatedEvent): Promise<void> {
    console.log('Publishing event:', {
      userId: event.userId,
      email: event.email,
      occurredAt: event.occurredAt
    })
  }
}
```

**Função:** publicar evento em fila/mensageria.

---

# 16) `infrastructure/config/env.ts`

```ts
export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development'
}
```

**Função:** centralizar configuração técnica.

---

# 17) `interfaces/http/controllers/UserController.ts`

```ts
import { Request, Response, NextFunction } from 'express'
import { UserApplicationService } from '../../../application/services/UserApplicationService'

export class UserController {
  constructor(private readonly userApplicationService: UserApplicationService) {}

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.userApplicationService.create({
        name: req.body.name,
        email: req.body.email
      })

      return res.status(201).json(result)
    } catch (error) {
      next(error)
    }
  }
}
```

**Função:** receber request HTTP e chamar a camada de aplicação.

---

# 18) `interfaces/http/routes/userRoutes.ts`

```ts
import { Router } from 'express'
import { UserController } from '../controllers/UserController'
import { InMemoryUserRepository } from '../../../infrastructure/database/repositories/InMemoryUserRepository'
import { UserDomainService } from '../../../domain/services/UserDomainService'
import { CreateUserUseCase } from '../../../application/use-cases/CreateUserUseCase'
import { UserApplicationService } from '../../../application/services/UserApplicationService'

const router = Router()

const userRepository = new InMemoryUserRepository()
const userDomainService = new UserDomainService(userRepository)
const createUserUseCase = new CreateUserUseCase(userRepository, userDomainService)
const userApplicationService = new UserApplicationService(createUserUseCase)
const userController = new UserController(userApplicationService)

router.post('/users', userController.create)

export { router as userRoutes }
```

**Função:** definir rota e ligar dependências.

---

# 19) `interfaces/http/middlewares/errorHandler.ts`

```ts
import { Request, Response, NextFunction } from 'express'

export function errorHandler(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  return res.status(400).json({
    message: error.message
  })
}
```

**Função:** tratar erro HTTP de forma centralizada.

---

# 20) `interfaces/graphql/userResolver.ts`

```ts
export const userResolver = {
  Query: {
    health: () => 'ok'
  },
  Mutation: {
    createUser: async (_: unknown, args: { name: string; email: string }) => {
      return {
        id: 'example-id',
        name: args.name,
        email: args.email
      }
    }
  }
}
```

**Função:** exemplo de entrada GraphQL.

---

# 21) `interfaces/cli/create-user.ts`

```ts
async function run() {
  const [, , name, email] = process.argv

  if (!name || !email) {
    console.log('Usage: npm run create-user "John" "john@email.com"')
    process.exit(1)
  }

  console.log('Creating user from CLI:', { name, email })
}

run()
```

**Função:** exemplo de entrada via linha de comando.

---

# 22) `shared/utils/generateId.ts`

```ts
export function generateId(): string {
  return Math.random().toString(36).slice(2, 10)
}
```

**Função:** utilitário reutilizável.

---

# 23) `shared/errors/AppError.ts`

```ts
export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message)
    this.name = 'AppError'
  }
}
```

**Função:** erro customizado da aplicação.

---

# 24) `shared/constants/messages.ts`

```ts
export const MESSAGES = {
  USER_CREATED: 'User created successfully',
  INVALID_EMAIL: 'Invalid email',
  EMAIL_ALREADY_REGISTERED: 'E-mail already registered'
}
```

**Função:** centralizar mensagens constantes.

---

# 25) `main/app.ts`

```ts
import express from 'express'
import { routes } from './routes'
import { errorHandler } from '../interfaces/http/middlewares/errorHandler'

export const app = express()

app.use(express.json())
app.use(routes)
app.use(errorHandler)
```

**Função:** configurar aplicação Express.

---

# 26) `main/routes.ts`

```ts
import { Router } from 'express'
import { userRoutes } from '../interfaces/http/routes/userRoutes'

const routes = Router()

routes.use(userRoutes)

export { routes }
```

**Função:** centralizar rotas da aplicação.

---

# 27) `main/server.ts`

```ts
import { app } from './app'
import { env } from '../infrastructure/config/env'

app.listen(env.port, () => {
  console.log(`Server running on port ${env.port}`)
})
```

**Função:** subir o servidor.

---

# Como essas camadas conversam

Fluxo de criação de usuário:

1. `POST /users` chega no `UserController`
2. Controller chama `UserApplicationService`
3. Service chama `CreateUserUseCase`
4. Use case usa `Email`, `User`, `UserDomainService` e `IUserRepository`
5. Repositório concreto salva o usuário
6. Controller devolve resposta HTTP

---

# Regras importantes

## O que fica no `domain`
- regra de negócio
- entidade
- value object
- contrato de repositório
- evento de domínio

## O que não fica no `domain`
- Express
- Prisma
- TypeORM
- SQL direto
- controller
- request/response

## O que fica no `application`
- caso de uso
- orquestração
- DTO
- mapper

## O que fica no `infrastructure`
- banco
- fila
- integração externa
- config técnica

## O que fica em `interfaces`
- controller
- rota
- middleware
- graphql resolver
- cli

---

# Observação importante

Essa estrutura é **boa para projeto pequeno e médio**.
Quando o sistema crescer muito, o ideal é migrar para organização **por contexto/módulo**, por exemplo:

```txt
src/
├── contexts/
│   ├── users/
│   ├── orders/
│   └── billing/
```

porque escalar tudo em `domain`, `application`, `infrastructure` globais começa a virar bagunça.

---

# Resumo rápido

Se você olhar cada pasta, o pensamento é:

- `domain`: regra pura
- `application`: caso de uso
- `infrastructure`: tecnologia
- `interfaces`: entrada e saída
- `shared`: reaproveitável
- `main`: bootstrap

---

# Próximo passo recomendado

Depois desse exemplo, o melhor próximo passo é criar uma versão mais realista com:
- `users`
- `orders`
- `payments`
- injeção de dependência
- Prisma ou TypeORM
- autenticação
- testes

