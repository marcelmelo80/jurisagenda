// JurisAgenda — schema
// lawyers: advogados/escritórios assinantes (também são as "plataformas vendidas" da matriz)
// clients: clientes finais com conta (login/senha) e cadastro completo de identificação
// appointments: consultas agendadas pelos clientes
// attachments: metadados de documentos/comprovantes (bytes em ctx.blobs)
// blocks: horários bloqueados manualmente pelo advogado

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const lawyers = sqliteTable("lawyers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  oab: text("oab").notNull(),
  uf: text("uf").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  bio: text("bio").notNull().default(""),
  // JSON array de especialidades
  specialties: text("specialties").notNull().default("[]"),
  priceCents: integer("price_cents").notNull().default(30000),
  suggestedPriceCents: integer("suggested_price_cents").notNull().default(30000),
  durationMin: integer("duration_min").notNull().default(50),
  intervalMin: integer("interval_min").notNull().default(10),
  // JSON array de dias da semana (0=domingo ... 6=sábado)
  workDays: text("work_days").notNull().default("[1,2,3,4,5]"),
  startTime: text("start_time").notNull().default("09:00"),
  endTime: text("end_time").notNull().default("18:00"),
  modality: text("modality", { enum: ["online", "presencial", "ambos"] })
    .notNull()
    .default("ambos"),
  pixKeyType: text("pix_key_type").notNull().default("email"),
  pixKey: text("pix_key").notNull().default(""),
  pixHolder: text("pix_holder").notNull().default(""),
  bankName: text("bank_name").notNull().default(""),
  bankAgency: text("bank_agency").notNull().default(""),
  bankAccount: text("bank_account").notNull().default(""),
  plan: text("plan", { enum: ["mensal", "semestral"] }).notNull().default("mensal"),
  status: text("status", {
    enum: ["teste", "ativa", "inadimplente", "suspensa", "cancelada"],
  })
    .notNull()
    .default("teste"),
  // data civil YYYY-MM-DD do próximo vencimento da assinatura
  dueDate: text("due_date"),
  // data civil YYYY-MM-DD do fim do teste grátis
  trialEndDate: text("trial_end_date"),
  contractSignedAt: integer("contract_signed_at", { mode: "timestamp_ms" }),
  contractVersion: text("contract_version"),
  // acesso ao painel: login e senha criados e liberados pelo owner (matriz)
  // somente após a confirmação do pagamento da assinatura
  login: text("login"),
  passwordHash: text("password_hash"),
  accessReleasedAt: integer("access_released_at", { mode: "timestamp_ms" }),
  rating: integer("rating_x10").notNull().default(49), // 49 = 4,9
  reviewsCount: integer("reviews_count").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const clients = sqliteTable("clients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  // o e-mail é o login do cliente
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  cpf: text("cpf").notNull().default(""),
  // data civil YYYY-MM-DD
  birthDate: text("birth_date").notNull().default(""),
  phone: text("phone").notNull().default(""),
  addressZip: text("address_zip").notNull().default(""),
  addressStreet: text("address_street").notNull().default(""),
  addressNumber: text("address_number").notNull().default(""),
  addressComplement: text("address_complement").notNull().default(""),
  addressDistrict: text("address_district").notNull().default(""),
  addressCity: text("address_city").notNull().default(""),
  addressUf: text("address_uf").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const appointments = sqliteTable("appointments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  lawyerId: integer("lawyer_id")
    .notNull()
    .references(() => lawyers.id),
  // conta do cliente que agendou (nulo em agendamentos antigos de demonstração)
  clientId: integer("client_id").references(() => clients.id),
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email").notNull(),
  clientPhone: text("client_phone").notNull(),
  clientCpf: text("client_cpf").notNull().default(""),
  // data civil YYYY-MM-DD de nascimento do cliente (identificação para o advogado)
  clientBirthDate: text("client_birth_date").notNull().default(""),
  // endereço completo do cliente, formatado em uma linha
  clientAddress: text("client_address").notNull().default(""),
  specialty: text("specialty").notNull(),
  // data civil YYYY-MM-DD e hora HH:MM (America/Sao_Paulo)
  date: text("date").notNull(),
  time: text("time").notNull(),
  durationMin: integer("duration_min").notNull().default(50),
  priceCents: integer("price_cents").notNull(),
  paymentMethod: text("payment_method", { enum: ["pix", "cartao", "boleto"] })
    .notNull()
    .default("pix"),
  paymentStatus: text("payment_status", {
    enum: ["aguardando", "confirmado", "recusado"],
  })
    .notNull()
    .default("aguardando"),
  status: text("status", {
    enum: ["agendada", "confirmada", "concluida", "cancelada", "nao_compareceu"],
  })
    .notNull()
    .default("agendada"),
  caseDescription: text("case_description").notNull().default(""),
  lgpdAcceptedAt: integer("lgpd_accepted_at", { mode: "timestamp_ms" }),
  lgpdVersion: text("lgpd_version"),
  receiptNumber: integer("receipt_number"),
  receiptIssuedAt: integer("receipt_issued_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const sessions = sqliteTable("sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // "cliente" (clients.id) ou "advogado" (lawyers.id)
  kind: text("kind", { enum: ["cliente", "advogado"] }).notNull(),
  accountId: integer("account_id").notNull(),
  // apenas o hash SHA-256 do token fica guardado; o token vai só para o aparelho de quem entrou
  tokenHash: text("token_hash").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const attachments = sqliteTable("attachments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  appointmentId: integer("appointment_id")
    .notNull()
    .references(() => appointments.id),
  kind: text("kind", { enum: ["documento", "comprovante"] }).notNull(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  blobKey: text("blob_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const blocks = sqliteTable("blocks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  lawyerId: integer("lawyer_id")
    .notNull()
    .references(() => lawyers.id),
  date: text("date").notNull(),
  time: text("time").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
