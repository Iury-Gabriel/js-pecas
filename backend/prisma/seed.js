// ============================================================================
// Seed JS Peças — popula o SQLite com dados mock determinísticos
// Espelha as shapes que as telas consomem. Idempotente (limpa antes).
// ============================================================================
const { PrismaClient } = require("@prisma/client")
const { hashPassword } = require("../src/shared/utils/password")

const prisma = new PrismaClient()

// ---------- PRNG determinístico ----------
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(20260626)
const rnd = () => rand()
const ri = (min, max) => Math.floor(rnd() * (max - min + 1)) + min
const rf = (min, max) => rnd() * (max - min) + min
const pick = (arr) => arr[Math.floor(rnd() * arr.length)]
const chance = (p) => rnd() < p
const round = (n, step = 1) => Math.round(n / step) * step
const uid = (() => {
  let n = 0
  return (p) => `${p}-${(++n).toString(36)}-${Math.floor(rnd() * 1e6).toString(36)}`
})()

// ---------- Datas (UTC-safe, ancoradas em 26/06/2026) ----------
const ANCHOR = Date.UTC(2026, 5, 26)
const isoDaysAgo = (n) => new Date(ANCHOR - n * 86400000).toISOString().slice(0, 10)
const isoDaysAhead = (n) => new Date(ANCHOR + n * 86400000).toISOString().slice(0, 10)

const MESES = ["jul", "ago", "set", "out", "nov", "dez", "jan", "fev", "mar", "abr", "mai", "jun"]

const FIRST = ["Carlos","Aline","Roberto","Fernanda","Marcos","Juliana","Paulo","Camila","Ricardo","Patrícia","Anderson","Beatriz","Eduardo","Larissa","Rafael","Tânia","Gustavo","Sandra","Felipe","Vanessa","Bruno","Cristina","Diego","Mônica","Leandro","Priscila","Thiago","Renata","Alex","Daniela","Vitor","Simone","Rodrigo","Adriana","Márcio","Luciana"]
const LAST = ["Almeida","Souza","Oliveira","Pereira","Costa","Rodrigues","Martins","Ferreira","Lima","Gomes","Ribeiro","Carvalho","Araújo","Barbosa","Cardoso","Teixeira","Moreira","Schmidt","Nunes","Mendes","Freitas","Cavalcanti","Dias","Castro","Pinto"]
const COMPANY_SUFFIX = ["Transportes","Logística","Transportadora","Agro","Construtora","Mineração","Distribuidora","Locadora","Frotas","Engenharia","Terraplenagem","Cargas"]

const fleetLabels = { caminhao: "Caminhão", onibus: "Ônibus", agricola: "Agrícola", construcao: "Construção" }
const FLEET_TYPES = ["caminhao", "onibus", "agricola", "construcao"]
const VEHICLE_MODELS = {
  caminhao: ["Volvo FH 540", "Scania R450", "Mercedes Actros", "DAF XF", "Iveco Hi-Way", "VW Constellation"],
  onibus: ["Marcopolo Paradiso", "Mercedes O500", "Volvo B340R", "Scania K360", "Comil Campione"],
  agricola: ["John Deere 6110", "Massey Ferguson 7390", "Case Magnum", "New Holland T7", "Valtra BH180"],
  construcao: ["Caterpillar 320", "Komatsu PC200", "JCB 3CX", "Volvo EC210", "Case 580N"],
}
const PART_CATEGORIES = ["Filtros","Óleos e Lubrificantes","Freios","Suspensão","Motor","Elétrica","Transmissão","Pneus","Arrefecimento","Embreagem"]
const PARTS_BY_CAT = {
  Filtros: ["Filtro de óleo", "Filtro de ar", "Filtro de combustível", "Filtro separador"],
  "Óleos e Lubrificantes": ["Óleo 15W40 (balde 20L)", "Óleo 5W30 sintético", "Graxa MP2", "Aditivo radiador"],
  Freios: ["Pastilha de freio", "Lona de freio", "Disco de freio", "Câmara de freio"],
  Suspensão: ["Amortecedor dianteiro", "Feixe de molas", "Bucha de barra", "Pivô de suspensão"],
  Motor: ["Junta de cabeçote", "Bomba d'água", "Kit correia", "Bico injetor"],
  Elétrica: ["Bateria 150Ah", "Alternador", "Motor de partida", "Farol LED"],
  Transmissão: ["Cardan", "Cruzeta", "Óleo de câmbio", "Rolamento de roda"],
  Pneus: ["Pneu 295/80 R22.5", "Pneu agrícola R1", "Câmara de ar", "Protetor de aro"],
  Arrefecimento: ["Radiador", "Válvula termostática", "Mangueira superior", "Ventoinha"],
  Embreagem: ["Kit embreagem", "Platô", "Disco de embreagem", "Atuador hidráulico"],
}

const STORE_SEED = [
  { city: "São Paulo", uf: "SP", region: "Sudeste", x: 68, y: 72 },
  { city: "Campinas", uf: "SP", region: "Sudeste", x: 66, y: 70 },
  { city: "Ribeirão Preto", uf: "SP", region: "Sudeste", x: 64, y: 66 },
  { city: "Belo Horizonte", uf: "MG", region: "Sudeste", x: 73, y: 64 },
  { city: "Uberlândia", uf: "MG", region: "Sudeste", x: 66, y: 62 },
  { city: "Rio de Janeiro", uf: "RJ", region: "Sudeste", x: 75, y: 72 },
  { city: "Vitória", uf: "ES", region: "Sudeste", x: 79, y: 66 },
  { city: "Curitiba", uf: "PR", region: "Sul", x: 64, y: 78 },
  { city: "Londrina", uf: "PR", region: "Sul", x: 60, y: 74 },
  { city: "Joinville", uf: "SC", region: "Sul", x: 66, y: 80 },
  { city: "Porto Alegre", uf: "RS", region: "Sul", x: 60, y: 90 },
  { city: "Caxias do Sul", uf: "RS", region: "Sul", x: 61, y: 88 },
  { city: "Goiânia", uf: "GO", region: "Centro-Oeste", x: 60, y: 56 },
  { city: "Brasília", uf: "DF", region: "Centro-Oeste", x: 64, y: 54 },
  { city: "Cuiabá", uf: "MT", region: "Centro-Oeste", x: 48, y: 54 },
  { city: "Campo Grande", uf: "MS", region: "Centro-Oeste", x: 52, y: 64 },
  { city: "Salvador", uf: "BA", region: "Nordeste", x: 82, y: 50 },
  { city: "Feira de Santana", uf: "BA", region: "Nordeste", x: 80, y: 48 },
  { city: "Recife", uf: "PE", region: "Nordeste", x: 90, y: 42 },
  { city: "Fortaleza", uf: "CE", region: "Nordeste", x: 84, y: 30 },
  { city: "Belém", uf: "PA", region: "Norte", x: 66, y: 22 },
  { city: "Palmas", uf: "TO", region: "Norte", x: 62, y: 42 },
]

const initialsOf = (name) => name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()
const PLATE_L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const plate = () => {
  const l = () => PLATE_L[ri(0, 25)]
  return `${l()}${l()}${l()}${ri(0, 9)}${l()}${ri(0, 9)}${ri(0, 9)}`
}
const cnpj = () => {
  const d = () => ri(0, 9)
  return `${d()}${d()}.${d()}${d()}${d()}.${d()}${d()}${d()}/0001-${d()}${d()}`
}
const DDD = { SP:"11",RJ:"21",MG:"31",ES:"27",PR:"41",SC:"47",RS:"51",GO:"62",DF:"61",MT:"65",MS:"67",BA:"71",PE:"81",CE:"85",PA:"91",TO:"63" }
const phone = (uf) => `(${DDD[uf] || "11"}) 9${ri(1000, 9999)}-${ri(1000, 9999)}`

function chunk(arr, size) {
  const out = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

async function main() {
  console.log("Limpando banco...")
  await prisma.message.deleteMany()
  await prisma.conversation.deleteMany()
  await prisma.partStock.deleteMany()
  await prisma.part.deleteMany()
  await prisma.referral.deleteMany()
  await prisma.npsResponse.deleteMany()
  await prisma.campaignTemplate.deleteMany()
  await prisma.campaign.deleteMany()
  await prisma.reengEntry.deleteMany()
  await prisma.reengGroup.deleteMany()
  await prisma.crossSellOp.deleteMany()
  await prisma.contactAttempt.deleteMany()
  await prisma.quoteItem.deleteMany()
  await prisma.quote.deleteMany()
  await prisma.timelineEntry.deleteMany()
  await prisma.npsEntry.deleteMany()
  await prisma.purchase.deleteMany()
  await prisma.vehicle.deleteMany()
  await prisma.client.deleteMany()
  await prisma.seller.deleteMany()
  await prisma.store.deleteMany()
  await prisma.meta.deleteMany()
  await prisma.notification.deleteMany()
  await prisma.user.deleteMany()

  // ---------- USERS (login) ----------
  console.log("Criando usuários...")
  const pwd = hashPassword("123456")
  await prisma.user.createMany({
    data: [
      { id: "user-admin", name: "Leonardo Duarte", email: "admin@jspecas.com", password: pwd, role: "gestor" },
      { id: "user-sup", name: "Marina Lopes", email: "supervisor@jspecas.com", password: pwd, role: "gestor" },
      { id: "user-carlos", name: "Carlos Vendas", email: "carlos@jspecas.com", password: pwd, role: "vendedor" },
      { id: "user-aline", name: "Aline Campos", email: "aline@jspecas.com", password: pwd, role: "vendedor" },
    ],
  })

  // ---------- STORES ----------
  console.log("Criando lojas...")
  const stores = STORE_SEED.map((s, i) => {
    const sellersCount = ri(4, 14)
    const goalMonth = round(rf(450000, 1400000), 10000)
    const attain = rf(0.62, 1.28)
    const revenueMonth = round(goalMonth * attain, 1000)
    const attainmentPct = round((revenueMonth / goalMonth) * 100, 1)
    const performance = attainmentPct >= 102 ? "acima" : attainmentPct >= 88 ? "meta" : "abaixo"
    const leadsReceived = ri(120, 620)
    const leadsAttended = round(leadsReceived * rf(0.55, 0.94))
    const history12 = MESES.map((month, idx) => ({ month, revenue: round(revenueMonth * rf(0.75, 1.15) * (0.85 + idx * 0.025), 1000) }))
    return {
      id: `loja-${i + 1}`, name: `JS ${s.city}`, city: s.city, uf: s.uf, region: s.region,
      manager: `${pick(FIRST)} ${pick(LAST)}`, sellersCount, revenueMonth, goalMonth, attainmentPct,
      nps: ri(38, 86), leadsReceived, leadsAttended, mapX: s.x, mapY: s.y, performance,
      history12Json: JSON.stringify(history12),
    }
  })
  await prisma.store.createMany({ data: stores })

  // ---------- SELLERS ----------
  console.log("Criando vendedores...")
  const sellers = Array.from({ length: 40 }).map((_, i) => {
    const store = pick(stores)
    const name = `${pick(FIRST)} ${pick(LAST)}`
    const goalMonth = round(rf(80000, 280000), 5000)
    const salesRevenueMonth = round(goalMonth * rf(0.35, 1.35), 500)
    const salesClosedMonth = ri(3, 38)
    const history12 = MESES.map((month) => ({ month, sales: ri(4, 36), revenue: round(rf(60000, 260000), 1000) }))
    return {
      id: `vend-${i + 1}`, name, initials: initialsOf(name), storeId: store.id, storeName: store.name, uf: store.uf,
      avgScore: ri(38, 88), activeLeads: ri(8, 60), openQuotes: ri(2, 24), salesClosedMonth, salesRevenueMonth, goalMonth,
      attainmentPct: round((salesRevenueMonth / goalMonth) * 100, 1), conversionRate: round(rf(12, 48), 1),
      avgResponseMin: ri(4, 240), clientNps: ri(35, 88), ticketMedio: round(salesRevenueMonth / Math.max(1, salesClosedMonth), 100),
      leadsReceived: ri(30, 180), leadsAttended: ri(20, 160), hotLeadNoResponse: chance(0.25),
      history12Json: JSON.stringify(history12),
    }
  })
  await prisma.seller.createMany({ data: sellers })

  // ---------- CLIENTS (+ vehicles, purchases, nps, timeline) ----------
  console.log("Criando clientes e relacionados...")
  const SCORE_REASONS_HOT = ["Respondeu cotação há 2h e pediu prazo","Abriu 3 orçamentos esta semana","Cliente recorrente com frota grande","Consultou peças de alto valor hoje","Retornou após campanha de reengajamento"]
  const SCORE_REASONS_WARM = ["Comprou há 30 dias, sem retorno recente","Abriu 1 orçamento, ainda sem resposta","Frota média, histórico estável","Respondeu mensagem de nurturing"]
  const SCORE_REASONS_COLD = ["Sem compras há mais de 90 dias","Não respondeu últimas 3 mensagens","Frota pequena, baixa recorrência","Cliente antigo inativo"]

  const clients = []
  const vehicles = []
  const purchases = []
  const npsEntries = []
  const timeline = []

  for (let i = 0; i < 160; i++) {
    const store = pick(stores)
    const storeSellers = sellers.filter((s) => s.storeId === store.id)
    const seller = storeSellers.length ? pick(storeSellers) : pick(sellers)
    const fleetType = pick(FLEET_TYPES)
    const first = pick(FIRST)
    const last = pick(LAST)
    const name = `${first} ${last}`
    const company = `${last} ${pick(COMPANY_SUFFIX)}`
    const score = ri(5, 99)
    const tier = score >= 80 ? "quente" : score >= 50 ? "morno" : "frio"
    const daysSince = ri(1, 420)
    let status
    if (daysSince <= 20 && chance(0.5)) status = "novo"
    else if (daysSince > 180) status = "inativo"
    else if (daysSince > 90) status = "reengajando"
    else status = "ativo"

    const id = `cli-${i + 1}`
    const vehicleCount = ri(1, 5)
    for (let v = 0; v < vehicleCount; v++) {
      vehicles.push({
        id: uid("veh"), clientId: id, plate: plate(), model: pick(VEHICLE_MODELS[fleetType]),
        year: ri(2014, 2025), type: fleetLabels[fleetType], km: ri(30000, 740000), nextMaintenance: isoDaysAhead(ri(3, 120)),
      })
    }

    const purchaseCount = status === "novo" ? ri(1, 2) : ri(2, 9)
    let total = 0
    const purchaseDates = []
    for (let p = 0; p < purchaseCount; p++) {
      const cat = pick(PART_CATEGORIES)
      const items = Array.from({ length: ri(1, 3) }).map(() => pick(PARTS_BY_CAT[cat]))
      const value = round(rf(450, 28000), 50)
      total += value
      const date = isoDaysAgo(daysSince + p * ri(20, 80))
      purchaseDates.push({ date, item: items[0], value })
      purchases.push({ id: uid("pur"), clientId: id, date, itemsJson: JSON.stringify(items), value, storeName: store.name, sellerName: seller.name })
    }

    const npsCount = ri(0, 3)
    for (let n = 0; n < npsCount; n++) {
      npsEntries.push({
        id: uid("npe"), clientId: id, date: isoDaysAgo(ri(10, 300)), score: ri(3, 10),
        comment: pick(["Atendimento rápido e peça original.","Demorou pra responder o orçamento.","Entrega no prazo, recomendo.","Preço acima da concorrência.","Vendedor muito atencioso.","Faltou a peça em estoque."]),
      })
    }

    const tl = [
      ...purchaseDates.slice(0, 3).map((pu) => ({ date: pu.date, type: "compra", label: `Compra de ${pu.item} — R$ ${Math.round(pu.value)}` })),
      { date: isoDaysAgo(ri(1, 40)), type: "contato", label: "Contato via WhatsApp" },
      { date: isoDaysAgo(ri(1, 30)), type: "mensagem", label: "Mensagem da IA respondida" },
    ].sort((a, b) => (a.date < b.date ? 1 : -1))
    tl.forEach((t) => timeline.push({ id: uid("tle"), clientId: id, date: t.date, type: t.type, label: t.label }))

    const reason = tier === "quente" ? pick(SCORE_REASONS_HOT) : tier === "morno" ? pick(SCORE_REASONS_WARM) : pick(SCORE_REASONS_COLD)
    clients.push({
      id, name, company, cnpj: cnpj(), fleetType, fleetLabel: fleetLabels[fleetType], uf: store.uf, city: store.city,
      storeId: store.id, storeName: store.name, sellerId: seller.id, sellerName: seller.name,
      whatsapp: phone(store.uf), email: `${first.toLowerCase()}.${last.toLowerCase()}@${last.toLowerCase()}.com.br`,
      lastPurchase: isoDaysAgo(daysSince), daysSinceLastPurchase: daysSince, totalPurchased: round(total, 10), score, status, tier,
      scoreReason: reason, lastContactHours: ri(1, 220), nurtureStage: ri(1, 4),
      sbComportamento: ri(20, 100), sbHistorico: ri(20, 100), sbFrota: ri(20, 100), sbTempoResposta: ri(20, 100),
      openQuotesCount: ri(0, 3),
    })
  }
  await prisma.client.createMany({ data: clients })
  for (const batch of chunk(vehicles, 500)) await prisma.vehicle.createMany({ data: batch })
  for (const batch of chunk(purchases, 500)) await prisma.purchase.createMany({ data: batch })
  for (const batch of chunk(npsEntries, 500)) await prisma.npsEntry.createMany({ data: batch })
  for (const batch of chunk(timeline, 500)) await prisma.timelineEntry.createMany({ data: batch })

  // ---------- QUOTES (+ items, attempts) ----------
  console.log("Criando orçamentos...")
  const quoteReasonLabels = { preco: "Preço", duvida_tecnica: "Dúvida técnica", sem_resposta: "Sem resposta", estoque: "Estoque" }
  const REC_ACTIONS = {
    preco: "Oferecer desconto progressivo de 5% a 12%",
    duvida_tecnica: "Encaminhar para vendedor técnico especialista",
    sem_resposta: "Disparar régua de follow-up (3 toques)",
    estoque: "Confirmar disponibilidade em loja próxima",
  }
  const REASONS = ["preco", "duvida_tecnica", "sem_resposta", "estoque"]
  const STATUSES = ["aberto","abandonado","abandonado","follow_up","follow_up","recuperado","perdido"]
  const quotes = []
  const quoteItems = []
  const attempts = []
  for (let i = 0; i < 45; i++) {
    const client = pick(clients)
    const cat = pick(PART_CATEGORIES)
    const itemsArr = Array.from({ length: ri(1, 4) }).map(() => ({ name: pick(PARTS_BY_CAT[cat]), qty: ri(1, 8), price: round(rf(120, 6500), 10) }))
    const total = round(itemsArr.reduce((s, it) => s + it.qty * it.price, 0), 10)
    const reason = pick(REASONS)
    const abandonedHours = ri(2, 240)
    const id = `orc-${1000 + i}`
    itemsArr.forEach((it) => quoteItems.push({ id: uid("qit"), quoteId: id, name: it.name, qty: it.qty, price: it.price }))
    const attCount = ri(0, 3)
    for (let a = 0; a < attCount; a++) {
      attempts.push({ id: uid("att"), quoteId: id, date: isoDaysAgo(ri(1, 10)), channel: pick(["WhatsApp", "E-mail", "Ligação"]), note: pick(["Sem resposta", "Cliente pediu prazo", "Enviado desconto", "Aguardando estoque"]) })
    }
    quotes.push({
      id, clientId: client.id, clientName: client.name, company: client.company, total,
      createdAt: isoDaysAgo(Math.ceil(abandonedHours / 24) + ri(0, 3)), abandonedHours, reason, reasonLabel: quoteReasonLabels[reason],
      status: pick(STATUSES), sellerName: client.sellerName, storeName: client.storeName, recommendedAction: REC_ACTIONS[reason],
    })
  }
  await prisma.quote.createMany({ data: quotes })
  for (const batch of chunk(quoteItems, 500)) await prisma.quoteItem.createMany({ data: batch })
  for (const batch of chunk(attempts, 500)) await prisma.contactAttempt.createMany({ data: batch })

  // ---------- CROSS-SELL ----------
  console.log("Criando cross-sell...")
  const csStatus = ["identificada", "identificada", "abordagem", "convertida", "descartada"]
  const crossSell = Array.from({ length: 40 }).map((_, i) => {
    const client = pick(clients)
    const v = vehicles.find((x) => x.clientId === client.id)
    const cat = pick(PART_CATEGORIES)
    const product = pick(PARTS_BY_CAT[cat])
    const daysAgo = ri(8, 45)
    return {
      id: `cs-${i + 1}`, clientId: client.id, clientName: client.name, company: client.company,
      vehicle: v ? `${v.plate} · ${v.model}` : "—", lastRelatedPurchase: pick(["Óleo 15W40", "Filtro de ar", "Pastilha de freio", "Kit correia"]),
      recommendedProduct: product, category: cat,
      reason: `Comprou ${pick(["óleo", "filtro", "kit correia"])} há ${daysAgo} dias → ${product.toLowerCase()} recomendado agora`,
      estimatedValue: round(rf(280, 7800), 10), status: pick(csStatus), sellerName: client.sellerName, storeName: client.storeName,
    }
  })
  await prisma.crossSellOp.createMany({ data: crossSell })

  // ---------- REENGAJAMENTO ----------
  console.log("Criando reengajamento...")
  const reengGroupsMeta = [
    { key: "A", label: "Grupo A", range: "3 a 6 meses", msg: "Volte e ganhe 10% na próxima compra.", count: 18 },
    { key: "B", label: "Grupo B", range: "6 a 12 meses", msg: "Preparamos um kit de manutenção com desconto pra sua frota.", count: 16 },
    { key: "C", label: "Grupo C", range: "+12 meses", msg: "Temos novidades e condições exclusivas pra você voltar.", count: 14 },
  ]
  const reengStatuses = ["nao_respondeu", "nao_respondeu", "respondeu", "reativou", "perdido"]
  for (const g of reengGroupsMeta) {
    await prisma.reengGroup.create({
      data: {
        key: g.key, label: g.label, range: g.range, activeMessage: g.msg,
        messagePreview: `Olá {nome}, sentimos sua falta na {loja}! ${g.msg} Responda e garanta condição especial. 🛻`,
        responseRateByStageJson: JSON.stringify([round(rf(18, 38), 1), round(rf(12, 28), 1), round(rf(8, 20), 1), round(rf(4, 14), 1)]),
      },
    })
    const entries = Array.from({ length: g.count }).map(() => {
      const c = pick(clients)
      return { id: uid("ree"), groupKey: g.key, name: c.name, company: c.company, lastPurchase: c.lastPurchase, totalPurchased: c.totalPurchased, stage: ri(1, 4), status: pick(reengStatuses) }
    })
    await prisma.reengEntry.createMany({ data: entries })
  }

  // ---------- CAMPANHAS + TEMPLATES ----------
  console.log("Criando campanhas...")
  const CAMPAIGN_NAMES = ["Inverno — Baterias e Arrefecimento","Reengajamento Frota Pesada","Colheita Agrícola 2026","Black Friday Peças","Pós-venda Filtros","Frota Inativa SP","Boas-vindas Novos Clientes","Cross-sell Óleo + Filtro","Manutenção Preventiva Ônibus","Construção — Esteiras e Pinos","Indique e Ganhe","Recuperação Orçamentos Q2"]
  const segs = ["Frota pesada · Sul","Agrícola · Centro-Oeste","Inativos +6m","Score quente","Ônibus · Sudeste","Todos · Nordeste"]
  const channels = ["whatsapp", "email", "ambos"]
  const campaigns = CAMPAIGN_NAMES.map((name, i) => {
    const sent = ri(800, 18000)
    const opened = round(sent * rf(0.35, 0.72))
    const responded = round(opened * rf(0.15, 0.45))
    const converted = round(responded * rf(0.1, 0.4))
    return {
      id: `camp-${i + 1}`, name, segment: pick(segs), channel: pick(channels),
      sendDate: i < 4 ? isoDaysAhead(ri(2, 30)) : isoDaysAgo(ri(2, 60)),
      status: i < 2 ? "rascunho" : i < 4 ? "agendada" : i < 8 ? "em_andamento" : "concluida",
      metricSent: sent, metricOpened: opened, metricResponded: responded, metricConverted: converted, metricRevenue: round(converted * rf(900, 4200), 100),
    }
  })
  await prisma.campaign.createMany({ data: campaigns })
  await prisma.campaignTemplate.createMany({
    data: [
      { id: "tpl-1", name: "Reengajamento padrão", type: "Reengajamento", body: "Olá {nome}, faz tempo que não compra na {loja}! Temos {oferta} pra sua frota {frota}." },
      { id: "tpl-2", name: "Cross-sell pós-compra", type: "Cross-sell", body: "{nome}, você comprou {produto} há {dias} dias. Que tal {recomendado}?" },
      { id: "tpl-3", name: "Sazonal inverno", type: "Sazonal", body: "Inverno chegando! Garanta {produto} com condição especial até {data}." },
      { id: "tpl-4", name: "Boas-vindas", type: "Onboarding", body: "Bem-vindo à JS Peças, {nome}! Seu vendedor {vendedor} está à disposição." },
    ],
  })

  // ---------- NPS RESPONSES ----------
  console.log("Criando respostas de NPS...")
  const npsResponses = Array.from({ length: 60 }).map((_, i) => {
    const c = pick(clients)
    const score = ri(0, 10)
    return {
      id: `nps-${i + 1}`, clientName: c.name, storeName: c.storeName, sellerName: c.sellerName, score,
      comment: pick(["Atendimento excelente, super recomendo!","Peça chegou no prazo.","Demoraram pra responder.","Preço poderia ser melhor.","Vendedor muito atencioso.","Faltou peça no estoque.","Entrega rápida e eficiente.","Tive problema na troca."]),
      date: isoDaysAgo(ri(1, 120)), category: pick(PART_CATEGORIES),
      actionStatus: score <= 6 ? pick(["pendente", "pendente", "tomou_acao"]) : "tomou_acao",
    }
  })
  await prisma.npsResponse.createMany({ data: npsResponses })

  // ---------- REFERRALS ----------
  console.log("Criando indicações...")
  const refStatuses = ["negociacao", "negociacao", "fechou", "fechou", "perdido"]
  const referrals = Array.from({ length: 30 }).map((_, i) => {
    const a = pick(clients)
    const status = pick(refStatuses)
    return {
      id: `ind-${i + 1}`, referrer: a.name, referred: `${pick(FIRST)} ${pick(LAST)}`, storeName: a.storeName, status,
      saleValue: status === "fechou" ? round(rf(1500, 24000), 100) : 0,
      benefit: status === "fechou" ? pick(["Desconto R$ 300", "Crédito R$ 500", "Brinde kit ferramentas"]) : "—",
      date: isoDaysAgo(ri(2, 90)),
    }
  })
  await prisma.referral.createMany({ data: referrals })

  // ---------- ESTOQUE (parts + stocks) ----------
  console.log("Criando estoque...")
  const partStatuses = ["ok", "ok", "ok", "baixo", "zerado", "encalhado"]
  const parts = []
  const partStocks = []
  for (let i = 0; i < 60; i++) {
    const category = pick(PART_CATEGORIES)
    const description = pick(PARTS_BY_CAT[category])
    const min = ri(10, 60)
    const status = pick(partStatuses)
    const totalStock = status === "zerado" ? 0 : status === "baixo" ? ri(1, min - 1) : ri(min, min * 8)
    const code = `JS-${10000 + i}`
    const topStores = stores.slice(0, ri(3, 6))
    let remaining = totalStock
    topStores.forEach((s, idx) => {
      const qty = idx === topStores.length - 1 ? remaining : Math.min(remaining, ri(0, Math.ceil(totalStock / 2)))
      remaining -= qty
      partStocks.push({ id: uid("pst"), partCode: code, storeName: s.city, uf: s.uf, qty: Math.max(0, qty) })
    })
    parts.push({
      id: code, description, category, totalStock, min, lastSales30d: status === "encalhado" ? ri(0, 2) : ri(3, 90),
      status, salesHistoryJson: JSON.stringify(MESES.map((month) => ({ month, qty: ri(0, 80) }))),
    })
  }
  await prisma.part.createMany({ data: parts })
  for (const batch of chunk(partStocks, 500)) await prisma.partStock.createMany({ data: batch })

  // ---------- CONVERSAS (+ mensagens) ----------
  console.log("Criando conversas...")
  const CUSTOMER_MSGS = ["Preciso de orçamento de pastilha de freio pro Volvo FH","Vocês têm filtro de óleo em estoque?","Qual o prazo de entrega pra Cuiabá?","O preço tá muito alto, consegue melhorar?","A peça que comprei veio com defeito","Quero 10 baterias 150Ah, qual o valor?","Manda a cotação por favor"]
  const convStatuses = ["aguardando_ia","aguardando_humano","aguardando_humano","resolvido","resolvido"]
  const convChannels = ["whatsapp","whatsapp","whatsapp","email","chat"]
  const conversations = []
  const messages = []
  for (let i = 0; i < 28; i++) {
    const c = pick(clients)
    const status = pick(convStatuses)
    const id = `conv-${i + 1}`
    const msgs = [
      { fromRole: "cliente", text: pick(CUSTOMER_MSGS), time: "09:1" + ri(0, 9) },
      { fromRole: "ia", text: "Olá! Sou a assistente da JS Peças. Já localizei sua frota, um instante que verifico. 🛻", time: "09:1" + ri(0, 9) },
      { fromRole: "cliente", text: pick(["Beleza", "Obrigado", "E o prazo?", "Quanto fica?"]), time: "09:2" + ri(0, 9) },
    ]
    if (status === "aguardando_humano") msgs.push({ fromRole: "ia", text: "Encaminhando para um vendedor especialista.", time: "09:30" })
    if (status === "resolvido") msgs.push({ fromRole: "vendedor", text: "Cotação enviada e pedido fechado! ✅", time: "09:45" })
    msgs.forEach((m, ord) => messages.push({ id: uid("msg"), conversationId: id, fromRole: m.fromRole, text: m.text, time: m.time, ord }))
    conversations.push({
      id, clientId: c.id, clientName: c.name, company: c.company, initials: initialsOf(c.name),
      lastMessage: msgs[msgs.length - 1].text, waitingMinutes: status === "resolvido" ? 0 : ri(2, 360),
      channel: pick(convChannels), status, score: c.score, sellerName: c.sellerName,
    })
  }
  await prisma.conversation.createMany({ data: conversations })
  for (const batch of chunk(messages, 500)) await prisma.message.createMany({ data: batch })

  // ---------- META (séries do dashboard / totais reeng / calendário) ----------
  console.log("Criando agregados (meta)...")
  const faturamentoMes = stores.reduce((s, st) => s + st.revenueMonth, 0)
  const meta = [
    { key: "dashboard.faturamentoDiario", value: Array.from({ length: 30 }).map((_, d) => ({ dia: String(d + 1), atual: round(rf(60000, 180000) * (1 + d * 0.01), 1000), anterior: round(rf(55000, 160000), 1000) })) },
    { key: "dashboard.novosVsReativados", value: MESES.map((month) => ({ month, novos: ri(40, 180), reativados: ri(20, 120) })) },
    { key: "dashboard.vendasPorCanal", value: [{ canal: "Presencial", valor: round(faturamentoMes * 0.42) }, { canal: "Digital (WhatsApp/IA)", valor: round(faturamentoMes * 0.58) }] },
    { key: "dashboard.taxaConversao", value: round(rf(22, 34), 1) },
    { key: "reengagement.totals", value: { totalInactive: 60000, byTime: { a: 24500, b: 21300, c: 14200 }, activeNow: 8640, reactivatedMonth: 1270 } },
    { key: "reengagement.funnel", value: [{ etapa: "Inativos", valor: 60000 }, { etapa: "Contactados", valor: 31400 }, { etapa: "Responderam", valor: 9820 }, { etapa: "Reativaram", valor: 3180 }, { etapa: "Recorrentes", valor: 1460 }] },
    { key: "campaign.calendar", value: [{ mes: "Jun", campanhas: 3, sazonalidade: "Inverno" }, { mes: "Jul", campanhas: 4, sazonalidade: "Inverno" }, { mes: "Ago", campanhas: 2, sazonalidade: "" }, { mes: "Set", campanhas: 5, sazonalidade: "Colheita" }, { mes: "Out", campanhas: 3, sazonalidade: "" }, { mes: "Nov", campanhas: 6, sazonalidade: "Black Friday" }, { mes: "Dez", campanhas: 4, sazonalidade: "Fim de ano" }] },
  ]
  await prisma.meta.createMany({ data: meta.map((m) => ({ key: m.key, valueJson: JSON.stringify(m.value) })) })

  console.log("Seed concluído! Login: admin@jspecas.com / 123456")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
