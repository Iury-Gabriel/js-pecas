// Tipos do domínio JS Peças (frontend)

export type LeadType = "novo" | "recorrente" | "inativo" | "fornecedor"
export type LeadStatus = "lead" | "ativo" | "inativo" | "perdido"
export type Urgencia = "alta" | "media" | "baixa"

export interface Cliente {
  id: string
  name: string
  cnpj: string
  phone?: string | null
  email?: string | null
  cidade?: string | null
  estado?: string | null
  leadType: LeadType
  leadStatus: LeadStatus
  score: number
  urgencia: Urgencia
  origem?: string | null
  lojaId?: string | null
  vendedorId?: string | null
  totalCompras: number
  comprasCount: number
  ticketMedio: number
  lastPurchaseAt?: string | null
  lastContactAt?: string | null
  notes?: string | null
  loja?: { id: string; name: string } | null
  vendedor?: { id: string; name: string } | null
  vehicles?: Veiculo[]
  quotes?: Orcamento[]
  conversations?: Conversa[]
  _count?: { vehicles: number; quotes: number }
}

export interface Loja {
  id: string
  name: string
  codigo?: string | null
  cidade: string
  estado: string
  telefone?: string | null
  gerenteId?: string | null
  isActive: boolean
  gerente?: { id: string; name: string } | null
  _count?: { membros: number; clients: number }
}

export interface Produto {
  id: string
  sku: string
  name: string
  categoria: string
  marca?: string | null
  preco: number
  estoque: number
  unidade: string
  descricao?: string | null
  companionSkus: string[]
  intervaloKm?: number | null
  intervaloDias?: number | null
  isActive: boolean
}

export interface Veiculo {
  id: string
  clientId: string
  placa?: string | null
  marca: string
  modelo: string
  ano?: number | null
  tipo?: string | null
  kmEstimada?: number | null
  lastServiceAt?: string | null
  client?: { id: string; name: string }
}

export type ConversaStatus = "aberta" | "aguardando_cliente" | "escalada" | "fechada"

export interface Mensagem {
  id: string
  conversationId: string
  direction: "inbound" | "outbound"
  sender: "cliente" | "ia" | "vendedor" | "sistema"
  content: string
  createdAt: string
  meta?: unknown
}

export interface Conversa {
  id: string
  clientId?: string | null
  phone: string
  contactName?: string | null
  status: ConversaStatus
  handledBy: "ia" | "humano"
  intent?: string | null
  leadType?: string | null
  urgencia: Urgencia
  score: number
  summary?: string | null
  unread: number
  lastMessageAt: string
  client?: Cliente | null
  vendedor?: { id: string; name: string } | null
  messages?: Mensagem[]
}

export type OrcamentoStatus = "aberto" | "fechado" | "abandonado" | "recuperado" | "perdido"

export interface OrcamentoItem {
  id: string
  productId?: string | null
  descricao: string
  quantidade: number
  precoUnit: number
  subtotal: number
  product?: Produto | null
}

export interface RecoveryAttempt {
  id: string
  attempt: number
  motivo?: string | null
  message: string
  discountPct?: number | null
  responded: boolean
  outcome?: string | null
  sentAt: string
}

export interface Orcamento {
  id: string
  numero?: number | null
  clientId: string
  status: OrcamentoStatus
  total: number
  motivoAbandono?: string | null
  origem: string
  createdAt: string
  lastActivityAt: string
  closedAt?: string | null
  abandonedAt?: string | null
  client?: { id: string; name: string; phone?: string | null } | Cliente | null
  vendedor?: { id: string; name: string } | null
  items?: OrcamentoItem[]
  recoveryAttempts?: RecoveryAttempt[]
  _count?: { items: number; recoveryAttempts: number }
}

export interface CrossSellProduct {
  sku: string
  nome: string
  preco: number
  motivo: string
}

export interface CrossSellOffer {
  id: string
  clientId: string
  vehicleId?: string | null
  status: "sugerido" | "enviado" | "aceito" | "recusado" | "expirado"
  products: CrossSellProduct[]
  message?: string | null
  motivo?: string | null
  scheduledFor?: string | null
  sentAt?: string | null
  createdAt: string
  client?: { id: string; name: string; phone?: string | null } | null
  vehicle?: { id: string; marca: string; modelo: string; ano?: number | null } | null
}

export interface DashboardComercial {
  totalClientes: number
  leadsAtivos: number
  inativos: number
  mql: number
  scoreMedio: number
  orcamentosAbertos: number
  orcamentosFechados: number
  orcamentosAbandonados: number
  orcamentosRecuperados: number
  taxaConversao: number
  receitaFechada: number
  receitaRecuperada: number
  conversasAbertas: number
  conversasEscaladas: number
  crossSellEnviados: number
  crossSellAceitos: number
  clientesEmRisco: number
  porUrgencia: { alta: number; media: number; baixa: number }
  funil: { etapa: string; valor: number }[]
  topVendedores: { id: string; name: string; vendas: number; receita: number }[]
}

export interface RecoveryPanel {
  totalAbandonados: number
  totalRecuperados: number
  taxaRecuperacao: number
  totalValorAbandonado: number
  receitaRecuperada: number
  porMotivo: { motivo: string; total: number }[]
}

export interface IntegrationsStatus {
  ai: { provider: string; model: string; enabled: boolean }
  whatsapp: { provider: string; configured: boolean; simulated: boolean }
}

export interface SimulateResult {
  conversation: Conversa
  classification: { intent: string; leadType: string; summary: string }
  score: number
  urgencia: Urgencia
  escalated: boolean
  outbound: Mensagem[]
}
