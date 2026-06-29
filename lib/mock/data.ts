// ============================================================================
// JS Peças — Tipos, labels e formatadores (compartilhados pelas telas)
// OS DADOS agora vêm do BACKEND (ver lib/jspecas-api.ts). Aqui só ficam
// helpers puros e seguros para o client (sem geração de dados).
// ============================================================================

// ----------------------------------------------------------------------------
// Datas / formatadores (manuais p/ serem idênticos no server e no client)
// ----------------------------------------------------------------------------
const ANCHOR = Date.UTC(2026, 5, 26)
export const TODAY_ISO = "2026-06-26"
export const MESES_12 = ["jul", "ago", "set", "out", "nov", "dez", "jan", "fev", "mar", "abr", "mai", "jun"]

function thousands(n: number) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")
}
export function fmtNum(n: number) {
  return thousands(n || 0)
}
export function brl(n: number) {
  const v = n || 0
  return (v < 0 ? "-R$ " : "R$ ") + thousands(Math.abs(v))
}
export function brlShort(n: number) {
  const v = n || 0
  const abs = Math.abs(v)
  if (abs >= 1_000_000) return "R$ " + (v / 1_000_000).toFixed(1).replace(".", ",") + "M"
  if (abs >= 1_000) return "R$ " + (v / 1_000).toFixed(0) + "k"
  return brl(v)
}
export function fmtPct(n: number, digits = 1) {
  return (n || 0).toFixed(digits).replace(".", ",") + "%"
}
export function fmtDate(iso: string) {
  if (!iso) return "—"
  const [y, m, d] = iso.split("-")
  return `${d}/${m}/${y}`
}
export function fmtDateShort(iso: string) {
  if (!iso) return "—"
  const [, m, d] = iso.split("-")
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
  return `${d}/${meses[parseInt(m, 10) - 1]}`
}
export function daysBetweenISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return Math.round((ANCHOR - Date.UTC(y, m - 1, d)) / 86400000)
}
export function relTime(minutes: number) {
  const min = minutes || 0
  if (min < 1) return "agora"
  if (min < 60) return `${Math.round(min)} min`
  const h = min / 60
  if (h < 24) return `${Math.round(h)}h`
  return `${Math.round(h / 24)}d`
}

// Paleta de gráficos (vermelho JS Peças + apoios)
export const CHART_COLORS = ["#7f1d1d", "#b91c1c", "#ea580c", "#d97706", "#65a30d", "#0891b2", "#7c3aed"]
export const BRAND = "#7f1d1d"

// ----------------------------------------------------------------------------
// Tipos
// ----------------------------------------------------------------------------
export type FleetType = "caminhao" | "onibus" | "agricola" | "construcao"
export const fleetLabels: Record<FleetType, string> = {
  caminhao: "Caminhão",
  onibus: "Ônibus",
  agricola: "Agrícola",
  construcao: "Construção",
}

export type Performance = "acima" | "meta" | "abaixo"
export interface Store {
  id: string
  name: string
  city: string
  uf: string
  region: string
  manager: string
  sellersCount: number
  revenueMonth: number
  goalMonth: number
  attainmentPct: number
  nps: number
  leadsReceived: number
  leadsAttended: number
  mapX: number
  mapY: number
  performance: Performance
  history12: { month: string; revenue: number }[]
}

export interface Seller {
  id: string
  name: string
  initials: string
  storeId: string
  storeName: string
  uf: string
  avgScore: number
  activeLeads: number
  openQuotes: number
  salesClosedMonth: number
  salesRevenueMonth: number
  goalMonth: number
  attainmentPct: number
  conversionRate: number
  avgResponseMin: number
  clientNps: number
  ticketMedio: number
  leadsReceived: number
  leadsAttended: number
  hotLeadNoResponse: boolean
  history12: { month: string; sales: number; revenue: number }[]
}

export type ClientStatus = "ativo" | "inativo" | "reengajando" | "novo"
export type LeadTier = "quente" | "morno" | "frio"
export const statusLabels: Record<ClientStatus, string> = {
  ativo: "Ativo",
  inativo: "Inativo",
  reengajando: "Reengajando",
  novo: "Novo",
}
export const tierLabels: Record<LeadTier, string> = {
  quente: "Quente",
  morno: "Morno",
  frio: "Frio",
}

export interface Vehicle {
  plate: string
  model: string
  year: number
  type: string
  km: number
  nextMaintenance: string
}
export interface Purchase {
  id: string
  date: string
  items: string[]
  value: number
  storeName: string
  sellerName: string
}
export interface NpsEntry {
  date: string
  score: number
  comment: string
}
export interface TimelineEntry {
  date: string
  type: "compra" | "contato" | "orcamento" | "mensagem" | "nps"
  label: string
}
export interface Client {
  id: string
  name: string
  company: string
  cnpj: string
  fleetType: FleetType
  fleetLabel: string
  uf: string
  city: string
  storeId: string
  storeName: string
  sellerId: string
  sellerName: string
  whatsapp: string
  email: string
  lastPurchase: string
  daysSinceLastPurchase: number
  totalPurchased: number
  score: number
  status: ClientStatus
  tier: LeadTier
  scoreReason: string
  lastContactHours: number
  nurtureStage: number
  scoreBreakdown: { comportamento: number; historico: number; frota: number; tempoResposta: number }
  vehicles: Vehicle[]
  purchases: Purchase[]
  openQuotesCount: number
  npsHistory: NpsEntry[]
  timeline: TimelineEntry[]
}
export type Lead = Client

export type QuoteReason = "preco" | "duvida_tecnica" | "sem_resposta" | "estoque"
export type QuoteStatus = "aberto" | "abandonado" | "follow_up" | "recuperado" | "perdido"
export const quoteReasonLabels: Record<QuoteReason, string> = {
  preco: "Preço",
  duvida_tecnica: "Dúvida técnica",
  sem_resposta: "Sem resposta",
  estoque: "Estoque",
}
export const quoteStatusLabels: Record<QuoteStatus, string> = {
  aberto: "Aberto",
  abandonado: "Abandonado",
  follow_up: "Em follow-up",
  recuperado: "Recuperado",
  perdido: "Perdido",
}
export interface QuoteItem {
  name: string
  qty: number
  price: number
}
export interface ContactAttempt {
  date: string
  channel: string
  note: string
}
export interface Quote {
  id: string
  clientId: string
  clientName: string
  company: string
  items: QuoteItem[]
  total: number
  createdAt: string
  abandonedHours: number
  reason: QuoteReason
  reasonLabel: string
  status: QuoteStatus
  sellerName: string
  storeName: string
  contactAttempts: ContactAttempt[]
  recommendedAction: string
}

export type CrossSellStatus = "identificada" | "abordagem" | "convertida" | "descartada"
export const crossSellStatusLabels: Record<CrossSellStatus, string> = {
  identificada: "Identificada",
  abordagem: "Abordagem iniciada",
  convertida: "Convertida",
  descartada: "Descartada",
}
export interface CrossSellOp {
  id: string
  clientId: string
  clientName: string
  company: string
  vehicle: string
  lastRelatedPurchase: string
  recommendedProduct: string
  category: string
  reason: string
  estimatedValue: number
  status: CrossSellStatus
  sellerName: string
  storeName: string
}

export type ReengStatus = "respondeu" | "nao_respondeu" | "reativou" | "perdido"
export const reengStatusLabels: Record<ReengStatus, string> = {
  respondeu: "Respondeu",
  nao_respondeu: "Não respondeu",
  reativou: "Reativou",
  perdido: "Perdido",
}
export interface ReengClient {
  id: string
  name: string
  company: string
  lastPurchase: string
  totalPurchased: number
  stage: number
  status: ReengStatus
}
export interface ReengGroup {
  key: "A" | "B" | "C"
  label: string
  range: string
  activeMessage: string
  messagePreview: string
  responseRateByStage: number[]
  clients: ReengClient[]
}
export interface ReengagementData {
  totals: { totalInactive: number; byTime: { a: number; b: number; c: number }; activeNow: number; reactivatedMonth: number }
  funnel: { etapa: string; valor: number }[]
  groups: { A: ReengGroup; B: ReengGroup; C: ReengGroup }
}

export type CampaignStatus = "rascunho" | "agendada" | "em_andamento" | "concluida"
export type CampaignChannel = "whatsapp" | "email" | "ambos"
export const campaignStatusLabels: Record<CampaignStatus, string> = {
  rascunho: "Rascunho",
  agendada: "Agendada",
  em_andamento: "Em andamento",
  concluida: "Concluída",
}
export const campaignChannelLabels: Record<CampaignChannel, string> = {
  whatsapp: "WhatsApp",
  email: "E-mail",
  ambos: "WhatsApp + E-mail",
}
export interface Campaign {
  id: string
  name: string
  segment: string
  channel: CampaignChannel
  sendDate: string
  status: CampaignStatus
  metrics: { sent: number; opened: number; responded: number; converted: number; revenue: number }
}
export interface CampaignTemplate {
  id: string
  name: string
  type: string
  body: string
}

export interface NpsResponse {
  id: string
  clientName: string
  storeName: string
  sellerName: string
  score: number
  comment: string
  date: string
  category: string
  actionStatus: "pendente" | "tomou_acao"
}
export interface NpsData {
  overall: number
  promoters: number
  neutrals: number
  detractors: number
  promotersPct: number
  neutralsPct: number
  detractorsPct: number
  totalResponses: number
  variationVsPrev: number
  monthlyEvolution: { month: string; nps: number }[]
  byStore: { storeName: string; uf: string; nps: number }[]
  byCategory: { category: string; nps: number }[]
  responses: NpsResponse[]
}

export type ReferralStatus = "negociacao" | "fechou" | "perdido"
export const referralStatusLabels: Record<ReferralStatus, string> = {
  negociacao: "Em negociação",
  fechou: "Fechou",
  perdido: "Perdido",
}
export interface Referral {
  id: string
  referrer: string
  referred: string
  storeName: string
  status: ReferralStatus
  saleValue: number
  benefit: string
  date: string
}
export interface ReferralsData {
  referrals: Referral[]
  topReferrers: { name: string; count: number; conversionRate: number }[]
  metrics: { total: number; conversionRate: number; revenue: number; promotersNotApproached: number }
}

export type PartStatus = "ok" | "baixo" | "zerado" | "encalhado"
export const partStatusLabels: Record<PartStatus, string> = {
  ok: "OK",
  baixo: "Baixo",
  zerado: "Zerado",
  encalhado: "Encalhado",
}
export interface Part {
  code: string
  description: string
  category: string
  totalStock: number
  min: number
  perStore: { storeName: string; uf: string; qty: number }[]
  lastSales30d: number
  status: PartStatus
  salesHistory: { month: string; qty: number }[]
}
export interface InventoryData {
  parts: Part[]
  alerts: { ruptura: Part[]; baixo: Part[]; encalhado: Part[] }
}

export type ConvStatus = "aguardando_ia" | "aguardando_humano" | "resolvido"
export type ConvChannel = "whatsapp" | "email" | "chat"
export const convStatusLabels: Record<ConvStatus, string> = {
  aguardando_ia: "Aguardando IA",
  aguardando_humano: "Aguardando humano",
  resolvido: "Resolvido",
}
export const convChannelLabels: Record<ConvChannel, string> = {
  whatsapp: "WhatsApp",
  email: "E-mail",
  chat: "Chat",
}
export interface ConvMessage {
  from: "cliente" | "ia" | "vendedor"
  text: string
  time: string
}
export interface Conversation {
  id: string
  clientId: string
  clientName: string
  company: string
  initials: string
  lastMessage: string
  waitingMinutes: number
  channel: ConvChannel
  status: ConvStatus
  score: number
  sellerName: string
  messages: ConvMessage[]
}

export interface DashboardData {
  faturamentoMes: number
  orcamentosAbertos: number
  leadsQuentes: number
  clientesReengajando: number
  taxaConversao: number
  npsGeral: number
  faturamentoDiario: { dia: string; atual: number; anterior: number }[]
  novosVsReativados: { month: string; novos: number; reativados: number }[]
  vendasPorCanal: { canal: string; valor: number }[]
  alertas: {
    orcamentosAbandonados: number
    leadsQuentesSemContato: number
    inativosAltoValor: number
    lojasAbaixoMeta: number
  }
  topVendedores: Seller[]
  topLojas: Store[]
  stores: Store[]
}
