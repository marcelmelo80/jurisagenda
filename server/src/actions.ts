// JurisAgenda — ações do servidor.
// Três perspectivas: cliente (catálogo, horários, agendamento), advogado
// (consultas, agenda, configurações, recibo, contrato, assinatura) e matriz
// (owner com todas as plataformas vendidas).

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";
import * as schema from "./schema";

export const SPECIALTIES = [
  "Trabalhista",
  "Família e Sucessões",
  "Civil",
  "Previdenciário",
  "Tributário",
  "Empresarial",
  "Criminal",
] as const;

export const SUGGESTED_PRICE_CENTS: Record<string, number> = {
  Trabalhista: 30000,
  "Família e Sucessões": 35000,
  Civil: 32000,
  Previdenciário: 31000,
  Tributário: 48000,
  Empresarial: 45000,
  Criminal: 42000,
};

export const LGPD_VERSION = "Termo de Consentimento v1.0 — 05/12/2026";
export const CONTRACT_VERSION = "Contrato de Prestação de Serviços v1.0 — 05/12/2026";
export const PLAN_MONTHLY_CENTS = 9990;
export const PLAN_SEMIANNUAL_CENTS = 53946;

// ---------- helpers ----------

function todayStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function nowTimeStr(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function diffDays(fromStr: string, toStr: string): number {
  const a = new Date(`${fromStr}T12:00:00`).getTime();
  const b = new Date(`${toStr}T12:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

function weekdayOf(dateStr: string): number {
  return new Date(`${dateStr}T12:00:00`).getDay();
}

function parseList(raw: string): string[] {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function parseDays(raw: string): number[] {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
  } catch {
    return [];
  }
}

/** Masca a chave Pix para exibição ao cliente (nunca a chave completa). */
export function maskPixKey(key: string, type: string): string {
  if (!key) return "";
  if (type === "email") {
    const at = key.indexOf("@");
    if (at > 0) {
      const user = key.slice(0, at);
      const visible = user.slice(0, Math.min(3, user.length));
      return `${visible}***${key.slice(at)}`;
    }
  }
  if (type === "cpf" || type === "cnpj") {
    const digits = key.replace(/\D/g, "");
    if (digits.length >= 4) return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
  }
  if (key.length <= 4) return "****";
  return `${key.slice(0, 3)}***${key.slice(-2)}`;
}

type LawyerRow = typeof schema.lawyers.$inferSelect;

const lawyerShape = z.object({
  id: z.number(),
  name: z.string(),
  oab: z.string(),
  uf: z.string(),
  email: z.string(),
  phone: z.string(),
  city: z.string(),
  bio: z.string(),
  specialties: z.array(z.string()),
  priceCents: z.number(),
  suggestedPriceCents: z.number(),
  durationMin: z.number(),
  intervalMin: z.number(),
  workDays: z.array(z.number()),
  startTime: z.string(),
  endTime: z.string(),
  modality: z.string(),
  pixKeyType: z.string(),
  pixKey: z.string(),
  pixHolder: z.string(),
  bankName: z.string(),
  bankAgency: z.string(),
  bankAccount: z.string(),
  plan: z.string(),
  status: z.string(),
  dueDate: z.string().nullable(),
  trialEndDate: z.string().nullable(),
  daysOverdue: z.number(),
  trialDay: z.number().nullable(),
  contractSignedAt: z.string().nullable(),
  contractVersion: z.string().nullable(),
  login: z.string().nullable(),
  hasAccess: z.boolean(),
  accessReleasedAt: z.string().nullable(),
  rating: z.number(),
  reviewsCount: z.number(),
});

type LawyerApi = z.infer<typeof lawyerShape>;

function lawyerToApi(row: LawyerRow, maskPix: boolean): LawyerApi {
  const today = todayStr();
  const daysOverdue = row.dueDate ? Math.max(0, diffDays(row.dueDate, today)) : 0;
  let trialDay: number | null = null;
  if (row.status === "teste" && row.trialEndDate) {
    const remaining = diffDays(today, row.trialEndDate);
    trialDay = Math.min(7, Math.max(1, 7 - remaining));
  }
  return {
    id: row.id,
    name: row.name,
    oab: row.oab,
    uf: row.uf,
    email: row.email,
    phone: row.phone,
    city: row.city,
    bio: row.bio,
    specialties: parseList(row.specialties),
    priceCents: row.priceCents,
    suggestedPriceCents: row.suggestedPriceCents,
    durationMin: row.durationMin,
    intervalMin: row.intervalMin,
    workDays: parseDays(row.workDays),
    startTime: row.startTime,
    endTime: row.endTime,
    modality: row.modality,
    pixKeyType: row.pixKeyType,
    pixKey: maskPix ? maskPixKey(row.pixKey, row.pixKeyType) : row.pixKey,
    pixHolder: row.pixHolder,
    bankName: row.bankName,
    bankAgency: row.bankAgency,
    bankAccount: row.bankAccount,
    plan: row.plan,
    status: row.status,
    dueDate: row.dueDate,
    trialEndDate: row.trialEndDate,
    daysOverdue,
    trialDay,
    contractSignedAt: row.contractSignedAt ? row.contractSignedAt.toISOString() : null,
    contractVersion: row.contractVersion,
    login: maskPix ? null : row.login,
    hasAccess: row.passwordHash != null,
    accessReleasedAt: row.accessReleasedAt ? row.accessReleasedAt.toISOString() : null,
    rating: row.rating / 10,
    reviewsCount: row.reviewsCount,
  };
}

// ---------- senhas e contas de cliente ----------

const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Hash de senha com PBKDF2-SHA256 e sal aleatório. Formato: pbkdf2$iterações$sal$hash (hex). */
async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [scheme, iterStr, saltHex, hashHex] = stored.split("$");
    if (scheme !== "pbkdf2" || !iterStr || !saltHex || !hashHex) return false;
    const iterations = Number(iterStr);
    if (!Number.isFinite(iterations) || iterations <= 0) return false;
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
      "deriveBits",
    ]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: hexToBytes(saltHex), iterations, hash: "SHA-256" },
      key,
      256,
    );
    const computed = bytesToHex(new Uint8Array(bits));
    if (computed.length !== hashHex.length) return false;
    let diff = 0;
    for (let i = 0; i < computed.length; i++) {
      diff |= computed.charCodeAt(i) ^ hashHex.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

const clientShape = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  cpf: z.string(),
  birthDate: z.string(),
  phone: z.string(),
  addressZip: z.string(),
  addressStreet: z.string(),
  addressNumber: z.string(),
  addressComplement: z.string(),
  addressDistrict: z.string(),
  addressCity: z.string(),
  addressUf: z.string(),
});

type ClientRow = typeof schema.clients.$inferSelect;

function clientToApi(row: ClientRow): z.infer<typeof clientShape> {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    cpf: row.cpf,
    birthDate: row.birthDate,
    phone: row.phone,
    addressZip: row.addressZip,
    addressStreet: row.addressStreet,
    addressNumber: row.addressNumber,
    addressComplement: row.addressComplement,
    addressDistrict: row.addressDistrict,
    addressCity: row.addressCity,
    addressUf: row.addressUf,
  };
}

// ---------- sessões (token opaco; só o hash fica no servidor) ----------

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return bytesToHex(new Uint8Array(digest));
}

async function createSession(
  ctx: Ctx,
  kind: "cliente" | "advogado",
  accountId: number,
): Promise<string> {
  const db = ctx.db<typeof schema>();
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  await db.insert(schema.sessions).values({
    kind,
    accountId,
    tokenHash: await sha256Hex(token),
  });
  return token;
}

const SESSION_ERROR = "Sessão expirada ou inválida. Entre novamente com seu login e senha.";

/** Exige um token de sessão válido para a conta indicada; sem ele, nenhum dado pessoal é devolvido. */
async function requireSession(
  ctx: Ctx,
  token: string,
  kind: "cliente" | "advogado",
  accountId: number,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.tokenHash, await sha256Hex(token)),
        eq(schema.sessions.kind, kind),
        eq(schema.sessions.accountId, accountId),
      ),
    );
  if (rows.length === 0) throw new Error(SESSION_ERROR);
}

/** Resolve a conta do cliente a partir do token de sessão. */
async function clientFromToken(ctx: Ctx, token: string): Promise<ClientRow> {
  const db = ctx.db<typeof schema>();
  const [session] = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.tokenHash, await sha256Hex(token)),
        eq(schema.sessions.kind, "cliente"),
      ),
    );
  if (!session) throw new Error(SESSION_ERROR);
  const [client] = await db
    .select()
    .from(schema.clients)
    .where(eq(schema.clients.id, session.accountId));
  if (!client) throw new Error(SESSION_ERROR);
  return client;
}

/** Carrega a consulta e exige o token de sessão do advogado dono dela. */
async function requireLawyerOfAppointment(
  ctx: Ctx,
  token: string,
  appointmentId: number,
): Promise<AppointmentRow> {
  const db = ctx.db<typeof schema>();
  const [appt] = await db
    .select()
    .from(schema.appointments)
    .where(eq(schema.appointments.id, appointmentId));
  if (!appt) throw new Error("Consulta não encontrada.");
  await requireSession(ctx, token, "advogado", appt.lawyerId);
  return appt;
}

/** Formata o endereço completo do cliente em uma linha, para exibição ao advogado. */
function formatAddress(c: {
  addressStreet: string;
  addressNumber: string;
  addressComplement: string;
  addressDistrict: string;
  addressCity: string;
  addressUf: string;
  addressZip: string;
}): string {
  const parts: string[] = [];
  const street = [c.addressStreet, c.addressNumber].filter(Boolean).join(", ");
  if (street) parts.push(street);
  if (c.addressComplement) parts.push(c.addressComplement);
  if (c.addressDistrict) parts.push(c.addressDistrict);
  const city = [c.addressCity, c.addressUf].filter(Boolean).join("/");
  if (city) parts.push(city);
  if (c.addressZip) parts.push(`CEP ${c.addressZip}`);
  return parts.join(" · ");
}

const attachmentShape = z.object({
  id: z.number(),
  kind: z.string(),
  fileName: z.string(),
  contentType: z.string(),
  sizeBytes: z.number(),
  hasFile: z.boolean(),
});

const appointmentShape = z.object({
  id: z.number(),
  lawyerId: z.number(),
  lawyerName: z.string(),
  clientId: z.number().nullable(),
  clientName: z.string(),
  clientEmail: z.string(),
  clientPhone: z.string(),
  clientCpf: z.string(),
  clientBirthDate: z.string(),
  clientAddress: z.string(),
  specialty: z.string(),
  date: z.string(),
  time: z.string(),
  durationMin: z.number(),
  priceCents: z.number(),
  paymentMethod: z.string(),
  paymentStatus: z.string(),
  status: z.string(),
  caseDescription: z.string(),
  lgpdVersion: z.string().nullable(),
  receiptNumber: z.number().nullable(),
  receiptIssuedAt: z.string().nullable(),
  attachments: z.array(attachmentShape),
  createdAt: z.string(),
});

type AppointmentRow = typeof schema.appointments.$inferSelect;

async function appointmentsWithAttachments(
  ctx: Ctx,
  rows: AppointmentRow[],
  lawyerNames: Map<number, string>,
): Promise<z.infer<typeof appointmentShape>[]> {
  const db = ctx.db<typeof schema>();
  const ids = rows.map((r) => r.id);
  const atts = ids.length
    ? await db
        .select()
        .from(schema.attachments)
        .where(inArray(schema.attachments.appointmentId, ids))
    : [];
  return rows.map((r) => ({
    id: r.id,
    lawyerId: r.lawyerId,
    lawyerName: lawyerNames.get(r.lawyerId) ?? "",
    clientId: r.clientId,
    clientName: r.clientName,
    clientEmail: r.clientEmail,
    clientPhone: r.clientPhone,
    clientCpf: r.clientCpf,
    clientBirthDate: r.clientBirthDate,
    clientAddress: r.clientAddress,
    specialty: r.specialty,
    date: r.date,
    time: r.time,
    durationMin: r.durationMin,
    priceCents: r.priceCents,
    paymentMethod: r.paymentMethod,
    paymentStatus: r.paymentStatus,
    status: r.status,
    caseDescription: r.caseDescription,
    lgpdVersion: r.lgpdVersion,
    receiptNumber: r.receiptNumber,
    receiptIssuedAt: r.receiptIssuedAt ? r.receiptIssuedAt.toISOString() : null,
    attachments: atts
      .filter((a) => a.appointmentId === r.id)
      .map((a) => ({
        id: a.id,
        kind: a.kind,
        fileName: a.fileName,
        contentType: a.contentType,
        sizeBytes: a.sizeBytes,
        hasFile: a.blobKey != null,
      })),
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Gera os horários de um dia a partir da configuração do advogado. */
function daySlots(lawyer: LawyerRow, date: string): string[] {
  const days = parseDays(lawyer.workDays);
  if (!days.includes(weekdayOf(date))) return [];
  const [sh = 9, sm = 0] = lawyer.startTime.split(":").map(Number);
  const [eh = 18, em = 0] = lawyer.endTime.split(":").map(Number);
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  const step = lawyer.durationMin + lawyer.intervalMin;
  const slots: string[] = [];
  for (let t = start; t + lawyer.durationMin <= end; t += step) {
    const hh = String(Math.floor(t / 60)).padStart(2, "0");
    const mm = String(t % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

const slotShape = z.object({
  time: z.string(),
  state: z.enum(["livre", "ocupado", "bloqueado", "passado"]),
});

// ---------- actions ----------

export const Actions = {
  getCatalog: defineAction({
    description:
      "Lista os advogados visíveis para clientes (ativos, em teste ou inadimplentes), com chave Pix mascarada, e as especialidades com preço sugerido.",
    request: z.object({}),
    response: z.object({
      lawyers: z.array(lawyerShape),
      specialties: z.array(
        z.object({ name: z.string(), suggestedPriceCents: z.number() }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.lawyers)
        .where(inArray(schema.lawyers.status, ["ativa", "teste", "inadimplente"]))
        .orderBy(asc(schema.lawyers.name));
      return {
        lawyers: rows.map((r) => lawyerToApi(r, true)),
        specialties: SPECIALTIES.map((name) => ({
          name,
          suggestedPriceCents: SUGGESTED_PRICE_CENTS[name] ?? 30000,
        })),
      };
    },
  }),

  registerClient: defineAction({
    description:
      "Cria a conta do cliente (login = e-mail, com senha) e o cadastro completo de identificação: nome, CPF, nascimento, WhatsApp e endereço.",
    request: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().email().max(120),
      password: z.string().min(6).max(72),
      cpf: z.string().trim().min(11).max(20),
      birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      phone: z.string().trim().min(8).max(20),
      addressZip: z.string().trim().min(8).max(12),
      addressStreet: z.string().trim().min(2).max(160),
      addressNumber: z.string().trim().min(1).max(20),
      addressComplement: z.string().max(80).default(""),
      addressDistrict: z.string().trim().min(2).max(80),
      addressCity: z.string().trim().min(2).max(80),
      addressUf: z.string().trim().length(2),
    }),
    response: z.object({ client: clientShape, token: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const email = args.email.trim().toLowerCase();
      const existing = await db
        .select()
        .from(schema.clients)
        .where(eq(schema.clients.email, email));
      if (existing.length > 0) {
        throw new Error("Já existe uma conta com este e-mail. Entre com seu login e senha para continuar.");
      }
      const inserted = await db
        .insert(schema.clients)
        .values({
          name: args.name,
          email,
          passwordHash: await hashPassword(args.password),
          cpf: args.cpf,
          birthDate: args.birthDate,
          phone: args.phone,
          addressZip: args.addressZip,
          addressStreet: args.addressStreet,
          addressNumber: args.addressNumber,
          addressComplement: args.addressComplement,
          addressDistrict: args.addressDistrict,
          addressCity: args.addressCity,
          addressUf: args.addressUf.toUpperCase(),
        })
        .returning();
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível criar a conta.");
      const token = await createSession(ctx, "cliente", row.id);
      ctx.invalidateQueries();
      return { client: clientToApi(row), token };
    },
  }),

  clientLogin: defineAction({
    description: "Autentica o cliente com e-mail e senha e retorna o cadastro dele e um token de sessão.",
    request: z.object({
      email: z.string().email().max(120),
      password: z.string().min(1).max(72),
    }),
    response: z.object({ client: clientShape, token: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .select()
        .from(schema.clients)
        .where(eq(schema.clients.email, args.email.trim().toLowerCase()));
      if (!row || !(await verifyPassword(args.password, row.passwordHash))) {
        throw new Error("E-mail ou senha incorretos. Confira e tente de novo.");
      }
      const token = await createSession(ctx, "cliente", row.id);
      return { client: clientToApi(row), token };
    },
  }),

  getClientAccount: defineAction({
    description: "Retorna o cadastro completo de um cliente; exige o token de sessão da própria conta.",
    request: z.object({
      clientId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ client: clientShape }),
    async handler(ctx, args) {
      await requireSession(ctx, args.token, "cliente", args.clientId);
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .select()
        .from(schema.clients)
        .where(eq(schema.clients.id, args.clientId));
      if (!row) throw new Error("Conta não encontrada.");
      return { client: clientToApi(row) };
    },
  }),

  lawyerLogin: defineAction({
    description:
      "Autentica o advogado com o login e a senha liberados pelo owner após o pagamento da assinatura. Retorna o advogado correspondente.",
    request: z.object({
      login: z.string().trim().min(3).max(120),
      password: z.string().min(1).max(72),
    }),
    response: z.object({ lawyerId: z.number(), name: z.string(), token: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.login, args.login.trim().toLowerCase()));
      if (!row || !row.passwordHash || !(await verifyPassword(args.password, row.passwordHash))) {
        throw new Error(
          "Login ou senha incorretos. O acesso é liberado pelo dono da JurisAgenda após a confirmação do pagamento da assinatura.",
        );
      }
      const token = await createSession(ctx, "advogado", row.id);
      return { lawyerId: row.id, name: row.name, token };
    },
  }),

  releaseLawyerAccess: defineAction({
    description:
      "Matriz: o owner confirma o pagamento da assinatura e cria/libera o login e a senha do advogado. Se a conta estava em teste, ela é ativada com o próximo vencimento conforme o plano.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      login: z.string().trim().min(3).max(120),
      password: z.string().min(6).max(72),
    }),
    response: z.object({ ok: z.literal(true), login: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, args.lawyerId));
      if (!lawyer) throw new Error("Advogado não encontrado.");
      const login = args.login.trim().toLowerCase();
      const clash = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.login, login));
      if (clash.some((c) => c.id !== args.lawyerId)) {
        throw new Error("Este login já está em uso por outro assinante. Escolha outro login.");
      }
      const patch: Partial<LawyerRow> = {
        login,
        passwordHash: await hashPassword(args.password),
        accessReleasedAt: new Date(),
      };
      if (lawyer.status === "teste") {
        patch.status = "ativa";
        patch.dueDate = addDays(todayStr(), lawyer.plan === "semestral" ? 180 : 30);
        patch.trialEndDate = null;
      }
      await db.update(schema.lawyers).set(patch).where(eq(schema.lawyers.id, args.lawyerId));
      ctx.invalidateQueries();
      return { ok: true as const, login };
    },
  }),

  resetLawyerPassword: defineAction({
    description: "Matriz: o owner redefine a senha de acesso ao painel de um advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      password: z.string().min(6).max(72),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, args.lawyerId));
      if (!lawyer) throw new Error("Advogado não encontrado.");
      if (!lawyer.login) {
        throw new Error("Este assinante ainda não tem acesso liberado. Libere o acesso primeiro.");
      }
      await db
        .update(schema.lawyers)
        .set({ passwordHash: await hashPassword(args.password) })
        .where(eq(schema.lawyers.id, args.lawyerId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getSlots: defineAction({
    description: "Retorna os horários de um advogado em uma data, com estado livre, ocupado, bloqueado ou passado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    response: z.object({ slots: z.array(slotShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, args.lawyerId));
      if (!lawyer) return { slots: [] };
      const appts = await db
        .select()
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.lawyerId, args.lawyerId),
            eq(schema.appointments.date, args.date),
            ne(schema.appointments.status, "cancelada"),
          ),
        );
      const blks = await db
        .select()
        .from(schema.blocks)
        .where(
          and(eq(schema.blocks.lawyerId, args.lawyerId), eq(schema.blocks.date, args.date)),
        );
      const busy = new Set(appts.map((a) => a.time));
      const blocked = new Set(blks.map((b) => b.time));
      const today = todayStr();
      const now = nowTimeStr();
      return {
        slots: daySlots(lawyer, args.date).map((time) => ({
          time,
          state: busy.has(time)
            ? ("ocupado" as const)
            : blocked.has(time)
              ? ("bloqueado" as const)
              : args.date < today || (args.date === today && time <= now)
                ? ("passado" as const)
                : ("livre" as const),
        })),
      };
    },
  }),

  createAppointment: defineAction({
    description:
      "Cria uma consulta a partir do fluxo do cliente: valida o horário, registra o aceite do termo LGPD, vincula a conta do cliente (quando informada) com os dados completos de identificação e salva os anexos (documentos e comprovante).",
    request: z.object({
      lawyerId: z.number().int().positive(),
      clientId: z.number().int().positive().nullable().default(null),
      specialty: z.string().min(1).max(60),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().regex(/^\d{2}:\d{2}$/),
      clientName: z.string().trim().min(2).max(120),
      clientEmail: z.string().email().max(120),
      clientPhone: z.string().trim().min(8).max(20),
      clientCpf: z.string().max(20).default(""),
      clientBirthDate: z.string().max(10).default(""),
      clientAddress: z.string().max(400).default(""),
      caseDescription: z.string().max(2000).default(""),
      paymentMethod: z.enum(["pix", "cartao", "boleto"]),
      lgpdAccepted: z.literal(true),
      attachments: z
        .array(
          z.object({
            kind: z.enum(["documento", "comprovante"]),
            fileName: z.string().min(1).max(180),
            contentType: z.string().max(80),
            sizeBytes: z.number().int().min(0).max(10 * 1024 * 1024),
            dataBase64: z.string().max(14_000_000).optional(),
          }),
        )
        .max(5)
        .default([]),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, args.lawyerId));
      if (!lawyer) throw new Error("Advogado não encontrado.");
      if (lawyer.status === "suspensa" || lawyer.status === "cancelada") {
        throw new Error("Este advogado não está recebendo novos agendamentos no momento.");
      }
      if (!daySlots(lawyer, args.date).includes(args.time)) {
        throw new Error("Horário inválido para este advogado.");
      }
      const clash = await db
        .select()
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.lawyerId, args.lawyerId),
            eq(schema.appointments.date, args.date),
            eq(schema.appointments.time, args.time),
            ne(schema.appointments.status, "cancelada"),
          ),
        );
      if (clash.length > 0) throw new Error("Este horário acabou de ser ocupado. Escolha outro.");
      const blk = await db
        .select()
        .from(schema.blocks)
        .where(
          and(
            eq(schema.blocks.lawyerId, args.lawyerId),
            eq(schema.blocks.date, args.date),
            eq(schema.blocks.time, args.time),
          ),
        );
      if (blk.length > 0) throw new Error("Este horário está bloqueado pelo advogado.");

      // Com a conta do cliente, os dados de identificação vêm do cadastro dele.
      let clientId: number | null = null;
      let clientName = args.clientName;
      let clientEmail = args.clientEmail;
      let clientPhone = args.clientPhone;
      let clientCpf = args.clientCpf;
      let clientBirthDate = args.clientBirthDate;
      let clientAddress = args.clientAddress;
      if (args.clientId != null) {
        const [client] = await db
          .select()
          .from(schema.clients)
          .where(eq(schema.clients.id, args.clientId));
        if (!client) throw new Error("Conta do cliente não encontrada. Entre novamente e tente de novo.");
        clientId = client.id;
        clientName = client.name;
        clientEmail = client.email;
        clientPhone = client.phone;
        clientCpf = client.cpf;
        clientBirthDate = client.birthDate;
        clientAddress = formatAddress(client);
      }

      const inserted = await db
        .insert(schema.appointments)
        .values({
          lawyerId: args.lawyerId,
          clientId,
          clientName,
          clientEmail,
          clientPhone,
          clientCpf,
          clientBirthDate,
          clientAddress,
          specialty: args.specialty,
          date: args.date,
          time: args.time,
          durationMin: lawyer.durationMin,
          priceCents: lawyer.priceCents,
          paymentMethod: args.paymentMethod,
          paymentStatus: "aguardando",
          status: "agendada",
          caseDescription: args.caseDescription,
          lgpdAcceptedAt: new Date(),
          lgpdVersion: LGPD_VERSION,
        })
        .returning({ id: schema.appointments.id });
      const appt = inserted[0];
      if (!appt) throw new Error("Não foi possível criar a consulta.");

      for (const [i, att] of args.attachments.entries()) {
        let blobKey: string | null = null;
        if (att.dataBase64) {
          blobKey = `consultas/${appt.id}/${att.kind}-${i}-${att.fileName.replace(/[^\w.\-]+/g, "_")}`;
          const bytes = Buffer.from(att.dataBase64, "base64");
          await ctx.blobs.put(blobKey, bytes, { contentType: att.contentType });
        }
        await db.insert(schema.attachments).values({
          appointmentId: appt.id,
          kind: att.kind,
          fileName: att.fileName,
          contentType: att.contentType,
          sizeBytes: att.sizeBytes,
          blobKey,
        });
      }
      ctx.invalidateQueries();
      return { id: appt.id };
    },
  }),

  listClientAppointments: defineAction({
    description:
      "Lista as consultas da conta do cliente logado (pela conta e pelo e-mail do cadastro), com os anexos de cada uma.",
    request: z.object({
      clientId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ appointments: z.array(appointmentShape) }),
    async handler(ctx, args) {
      await requireSession(ctx, args.token, "cliente", args.clientId);
      const db = ctx.db<typeof schema>();
      const [client] = await db
        .select()
        .from(schema.clients)
        .where(eq(schema.clients.id, args.clientId));
      if (!client) throw new Error("Conta não encontrada.");
      const rows = await db
        .select()
        .from(schema.appointments)
        .where(
          or(
            eq(schema.appointments.clientId, client.id),
            eq(schema.appointments.clientEmail, client.email),
          ),
        )
        .orderBy(desc(schema.appointments.date), desc(schema.appointments.time));
      const lawyerRows = await db.select().from(schema.lawyers);
      const names = new Map(lawyerRows.map((l) => [l.id, l.name]));
      return { appointments: await appointmentsWithAttachments(ctx, rows, names) };
    },
  }),

  cancelAppointment: defineAction({
    description:
      "Cancela uma consulta do cliente logado (o token precisa ser da conta dona da consulta). Cancelamento grátis até 24 horas antes do horário marcado.",
    request: z.object({
      id: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ ok: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      const client = await clientFromToken(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [appt] = await db
        .select()
        .from(schema.appointments)
        .where(eq(schema.appointments.id, args.id));
      if (!appt) return { ok: false, message: "Consulta não encontrada." };
      if (appt.clientId !== client.id && appt.clientEmail !== client.email) {
        return { ok: false, message: "Esta consulta não pertence à sua conta." };
      }
      if (appt.status === "cancelada") return { ok: false, message: "Esta consulta já foi cancelada." };
      if (appt.status === "concluida") return { ok: false, message: "Consulta já concluída não pode ser cancelada." };
      const startMs = new Date(`${appt.date}T${appt.time}:00-03:00`).getTime();
      const hoursLeft = (startMs - Date.now()) / 3600000;
      if (hoursLeft < 24) {
        return {
          ok: false,
          message:
            "Faltam menos de 24 horas para a consulta: o cancelamento grátis não se aplica mais. Fale diretamente com o advogado para remarcar.",
        };
      }
      await db
        .update(schema.appointments)
        .set({ status: "cancelada" })
        .where(eq(schema.appointments.id, args.id));
      ctx.invalidateQueries();
      return {
        ok: true,
        message:
          "Consulta cancelada sem custo. Se você já pagou, a devolução é feita diretamente pelo advogado, pois o pagamento foi direto para ele.",
      };
    },
  }),

  getLawyerPanel: defineAction({
    description:
      "Retorna o painel completo de um advogado: perfil sem máscara, consultas, estatísticas e bloqueios. Exige o token de sessão do próprio advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({
      lawyer: lawyerShape,
      appointments: z.array(appointmentShape),
      stats: z.object({
        total: z.number(),
        agendadas: z.number(),
        aguardandoPagamento: z.number(),
        concluidas: z.number(),
        receitaConcluidasCents: z.number(),
      }),
    }),
    async handler(ctx, args) {
      await requireSession(ctx, args.token, "advogado", args.lawyerId);
      const db = ctx.db<typeof schema>();
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, args.lawyerId));
      if (!lawyer) throw new Error("Advogado não encontrado.");
      const rows = await db
        .select()
        .from(schema.appointments)
        .where(eq(schema.appointments.lawyerId, args.lawyerId))
        .orderBy(desc(schema.appointments.date), desc(schema.appointments.time));
      const names = new Map([[lawyer.id, lawyer.name]]);
      const appointments = await appointmentsWithAttachments(ctx, rows, names);
      const active = rows.filter((r) => r.status !== "cancelada");
      return {
        lawyer: lawyerToApi(lawyer, false),
        appointments,
        stats: {
          total: active.length,
          agendadas: active.filter((r) => r.status === "agendada" || r.status === "confirmada").length,
          aguardandoPagamento: active.filter(
            (r) => r.paymentStatus === "aguardando" && r.status !== "concluida",
          ).length,
          concluidas: active.filter((r) => r.status === "concluida").length,
          receitaConcluidasCents: active
            .filter((r) => r.status === "concluida")
            .reduce((sum, r) => sum + r.priceCents, 0),
        },
      };
    },
  }),

  getLawyerSchedule: defineAction({
    description: "Retorna a grade de horários do advogado por vários dias, para a gestão de agenda. Exige o token de sessão do advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      token: z.string().min(10).max(200),
      fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      days: z.number().int().min(1).max(14).default(7),
    }),
    response: z.object({
      days: z.array(
        z.object({ date: z.string(), slots: z.array(slotShape) }),
      ),
    }),
    async handler(ctx, args) {
      await requireSession(ctx, args.token, "advogado", args.lawyerId);
      const db = ctx.db<typeof schema>();
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, args.lawyerId));
      if (!lawyer) return { days: [] };
      const dates = Array.from({ length: args.days }, (_, i) => addDays(args.fromDate, i));
      const appts = await db
        .select()
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.lawyerId, args.lawyerId),
            inArray(schema.appointments.date, dates),
            ne(schema.appointments.status, "cancelada"),
          ),
        );
      const blks = await db
        .select()
        .from(schema.blocks)
        .where(
          and(eq(schema.blocks.lawyerId, args.lawyerId), inArray(schema.blocks.date, dates)),
        );
      const today = todayStr();
      const now = nowTimeStr();
      return {
        days: dates.map((date) => {
          const busy = new Set(appts.filter((a) => a.date === date).map((a) => a.time));
          const blocked = new Set(blks.filter((b) => b.date === date).map((b) => b.time));
          return {
            date,
            slots: daySlots(lawyer, date).map((time) => ({
              time,
              state: busy.has(time)
                ? ("ocupado" as const)
                : blocked.has(time)
                  ? ("bloqueado" as const)
                  : date < today || (date === today && time <= now)
                    ? ("passado" as const)
                    : ("livre" as const),
            })),
          };
        }),
      };
    },
  }),

  toggleBlock: defineAction({
    description: "Bloqueia ou desbloqueia um horário livre da agenda do advogado. Exige o token de sessão do advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      token: z.string().min(10).max(200),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().regex(/^\d{2}:\d{2}$/),
    }),
    response: z.object({ blocked: z.boolean(), message: z.string() }),
    async handler(ctx, args) {
      await requireSession(ctx, args.token, "advogado", args.lawyerId);
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.blocks)
        .where(
          and(
            eq(schema.blocks.lawyerId, args.lawyerId),
            eq(schema.blocks.date, args.date),
            eq(schema.blocks.time, args.time),
          ),
        );
      if (existing.length > 0) {
        await db.delete(schema.blocks).where(eq(schema.blocks.id, existing[0]!.id));
        ctx.invalidateQueries();
        return { blocked: false, message: "Horário desbloqueado." };
      }
      const clash = await db
        .select()
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.lawyerId, args.lawyerId),
            eq(schema.appointments.date, args.date),
            eq(schema.appointments.time, args.time),
            ne(schema.appointments.status, "cancelada"),
          ),
        );
      if (clash.length > 0) {
        return { blocked: false, message: "Horário ocupado por uma consulta; não pode ser bloqueado." };
      }
      await db.insert(schema.blocks).values({
        lawyerId: args.lawyerId,
        date: args.date,
        time: args.time,
      });
      ctx.invalidateQueries();
      return { blocked: true, message: "Horário bloqueado." };
    },
  }),

  confirmPayment: defineAction({
    description: "O advogado confirma que recebeu o pagamento da consulta; a consulta passa a Confirmada. Exige o token de sessão do advogado da consulta.",
    request: z.object({
      appointmentId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireLawyerOfAppointment(ctx, args.token, args.appointmentId);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.appointments)
        .set({ paymentStatus: "confirmado", status: "confirmada" })
        .where(eq(schema.appointments.id, args.appointmentId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  rejectPayment: defineAction({
    description: "O advogado marca o pagamento como não identificado; a consulta volta a aguardar pagamento. Exige o token de sessão do advogado da consulta.",
    request: z.object({
      appointmentId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireLawyerOfAppointment(ctx, args.token, args.appointmentId);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.appointments)
        .set({ paymentStatus: "recusado", status: "agendada" })
        .where(eq(schema.appointments.id, args.appointmentId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  completeAppointment: defineAction({
    description: "Marca a consulta como concluída, liberando a emissão do recibo pelo advogado. Exige o token de sessão do advogado da consulta.",
    request: z.object({
      appointmentId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireLawyerOfAppointment(ctx, args.token, args.appointmentId);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.appointments)
        .set({ status: "concluida" })
        .where(eq(schema.appointments.id, args.appointmentId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  markNoShow: defineAction({
    description: "Marca que o cliente não compareceu à consulta. Exige o token de sessão do advogado da consulta.",
    request: z.object({
      appointmentId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireLawyerOfAppointment(ctx, args.token, args.appointmentId);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.appointments)
        .set({ status: "nao_compareceu" })
        .where(eq(schema.appointments.id, args.appointmentId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  issueReceipt: defineAction({
    description:
      "Emite o recibo de uma consulta concluída, com número sequencial do advogado, e retorna os dados do recibo. Exige o token de sessão do advogado da consulta.",
    request: z.object({
      appointmentId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({
      receipt: z.object({
        number: z.number(),
        issuedAt: z.string(),
        lawyerName: z.string(),
        lawyerOab: z.string(),
        lawyerUf: z.string(),
        lawyerCity: z.string(),
        clientName: z.string(),
        clientCpf: z.string(),
        date: z.string(),
        time: z.string(),
        durationMin: z.number(),
        specialty: z.string(),
        priceCents: z.number(),
        paymentMethod: z.string(),
      }),
    }),
    async handler(ctx, args) {
      const appt = await requireLawyerOfAppointment(ctx, args.token, args.appointmentId);
      const db = ctx.db<typeof schema>();
      if (appt.status !== "concluida") {
        throw new Error("O recibo só pode ser emitido após a conclusão da consulta.");
      }
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, appt.lawyerId));
      if (!lawyer) throw new Error("Advogado não encontrado.");
      let number = appt.receiptNumber;
      let issuedAt = appt.receiptIssuedAt;
      if (number == null) {
        const siblings = await db
          .select()
          .from(schema.appointments)
          .where(eq(schema.appointments.lawyerId, appt.lawyerId));
        const maxNum = siblings.reduce((m, s) => Math.max(m, s.receiptNumber ?? 0), 0);
        number = maxNum + 1;
        issuedAt = new Date();
        await db
          .update(schema.appointments)
          .set({ receiptNumber: number, receiptIssuedAt: issuedAt })
          .where(eq(schema.appointments.id, appt.id));
        ctx.invalidateQueries();
      }
      return {
        receipt: {
          number,
          issuedAt: (issuedAt ?? new Date()).toISOString(),
          lawyerName: lawyer.name,
          lawyerOab: lawyer.oab,
          lawyerUf: lawyer.uf,
          lawyerCity: lawyer.city,
          clientName: appt.clientName,
          clientCpf: appt.clientCpf,
          date: appt.date,
          time: appt.time,
          durationMin: appt.durationMin,
          specialty: appt.specialty,
          priceCents: appt.priceCents,
          paymentMethod: appt.paymentMethod,
        },
      };
    },
  }),

  getReceipt: defineAction({
    description:
      "Retorna os dados de um recibo já emitido pelo advogado, para o cliente baixar em 'Minhas consultas'. Exige o token de sessão do cliente dono da consulta ou do advogado dela.",
    request: z.object({
      appointmentId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({
      receipt: z.object({
        number: z.number(),
        issuedAt: z.string(),
        lawyerName: z.string(),
        lawyerOab: z.string(),
        lawyerUf: z.string(),
        lawyerCity: z.string(),
        clientName: z.string(),
        clientCpf: z.string(),
        date: z.string(),
        time: z.string(),
        durationMin: z.number(),
        specialty: z.string(),
        priceCents: z.number(),
        paymentMethod: z.string(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [appt] = await db
        .select()
        .from(schema.appointments)
        .where(eq(schema.appointments.id, args.appointmentId));
      if (!appt) throw new Error("Consulta não encontrada.");
      // Autoriza apenas o cliente dono da consulta ou o advogado dela.
      const [session] = await db
        .select()
        .from(schema.sessions)
        .where(eq(schema.sessions.tokenHash, await sha256Hex(args.token)));
      let authorized = false;
      if (session?.kind === "advogado") {
        authorized = appt.lawyerId === session.accountId;
      } else if (session?.kind === "cliente") {
        if (appt.clientId != null) {
          authorized = appt.clientId === session.accountId;
        } else {
          const [owner] = await db
            .select()
            .from(schema.clients)
            .where(eq(schema.clients.id, session.accountId));
          authorized = owner != null && owner.email === appt.clientEmail;
        }
      }
      if (!authorized) throw new Error(SESSION_ERROR);
      if (appt.receiptNumber == null || appt.receiptIssuedAt == null) {
        throw new Error("O recibo desta consulta ainda não foi emitido pelo advogado.");
      }
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, appt.lawyerId));
      if (!lawyer) throw new Error("Advogado não encontrado.");
      return {
        receipt: {
          number: appt.receiptNumber,
          issuedAt: appt.receiptIssuedAt.toISOString(),
          lawyerName: lawyer.name,
          lawyerOab: lawyer.oab,
          lawyerUf: lawyer.uf,
          lawyerCity: lawyer.city,
          clientName: appt.clientName,
          clientCpf: appt.clientCpf,
          date: appt.date,
          time: appt.time,
          durationMin: appt.durationMin,
          specialty: appt.specialty,
          priceCents: appt.priceCents,
          paymentMethod: appt.paymentMethod,
        },
      };
    },
  }),

  updateLawyerSettings: defineAction({
    description:
      "Salva as configurações do advogado: valor da consulta, chave Pix/conta, especialidades, dias, horários, duração e intervalo. Exige o token de sessão do próprio advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      token: z.string().min(10).max(200),
      name: z.string().trim().min(2).max(120),
      oab: z.string().trim().min(1).max(30),
      uf: z.string().trim().length(2),
      email: z.string().email().max(120),
      phone: z.string().trim().min(8).max(20),
      city: z.string().trim().min(2).max(80),
      bio: z.string().max(600).default(""),
      specialties: z.array(z.string().max(60)).min(1).max(7),
      priceCents: z.number().int().min(5000).max(500000),
      durationMin: z.number().int().min(20).max(180),
      intervalMin: z.number().int().min(0).max(60),
      workDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      modality: z.enum(["online", "presencial", "ambos"]),
      pixKeyType: z.enum(["cpf", "cnpj", "email", "telefone", "aleatoria"]),
      pixKey: z.string().trim().min(3).max(120),
      pixHolder: z.string().trim().min(2).max(120),
      bankName: z.string().max(80).default(""),
      bankAgency: z.string().max(20).default(""),
      bankAccount: z.string().max(30).default(""),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireSession(ctx, args.token, "advogado", args.lawyerId);
      const db = ctx.db<typeof schema>();
      const primary = args.specialties[0] ?? "Civil";
      await db
        .update(schema.lawyers)
        .set({
          name: args.name,
          oab: args.oab,
          uf: args.uf.toUpperCase(),
          email: args.email,
          phone: args.phone,
          city: args.city,
          bio: args.bio,
          specialties: JSON.stringify(args.specialties),
          priceCents: args.priceCents,
          suggestedPriceCents: SUGGESTED_PRICE_CENTS[primary] ?? args.priceCents,
          durationMin: args.durationMin,
          intervalMin: args.intervalMin,
          workDays: JSON.stringify(args.workDays),
          startTime: args.startTime,
          endTime: args.endTime,
          modality: args.modality,
          pixKeyType: args.pixKeyType,
          pixKey: args.pixKey,
          pixHolder: args.pixHolder,
          bankName: args.bankName,
          bankAgency: args.bankAgency,
          bankAccount: args.bankAccount,
        })
        .where(eq(schema.lawyers.id, args.lawyerId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  signContract: defineAction({
    description: "Registra a assinatura digital do contrato da JurisAgenda pelo advogado, ativando o perfil. Exige o token de sessão do advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ ok: z.literal(true), signedAt: z.string() }),
    async handler(ctx, args) {
      await requireSession(ctx, args.token, "advogado", args.lawyerId);
      const db = ctx.db<typeof schema>();
      const now = new Date();
      await db
        .update(schema.lawyers)
        .set({ contractSignedAt: now, contractVersion: CONTRACT_VERSION })
        .where(eq(schema.lawyers.id, args.lawyerId));
      ctx.invalidateQueries();
      return { ok: true as const, signedAt: now.toISOString() };
    },
  }),

  choosePlan: defineAction({
    description: "Troca o plano do advogado entre mensal (R$ 99,90) e semestral (R$ 539,46, 10% de desconto). Exige o token de sessão do advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      token: z.string().min(10).max(200),
      plan: z.enum(["mensal", "semestral"]),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      await requireSession(ctx, args.token, "advogado", args.lawyerId);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.lawyers)
        .set({ plan: args.plan })
        .where(eq(schema.lawyers.id, args.lawyerId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  regularizeSubscription: defineAction({
    description:
      "Registra o pagamento da assinatura em atraso: reativa a conta e agenda o próximo vencimento conforme o plano. Exige o token de sessão do advogado.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      token: z.string().min(10).max(200),
    }),
    response: z.object({ ok: z.literal(true), dueDate: z.string() }),
    async handler(ctx, args) {
      await requireSession(ctx, args.token, "advogado", args.lawyerId);
      const db = ctx.db<typeof schema>();
      const [lawyer] = await db
        .select()
        .from(schema.lawyers)
        .where(eq(schema.lawyers.id, args.lawyerId));
      if (!lawyer) throw new Error("Advogado não encontrado.");
      const dueDate = addDays(todayStr(), lawyer.plan === "semestral" ? 180 : 30);
      await db
        .update(schema.lawyers)
        .set({ status: "ativa", dueDate, trialEndDate: null })
        .where(eq(schema.lawyers.id, args.lawyerId));
      ctx.invalidateQueries();
      return { ok: true as const, dueDate };
    },
  }),

  getMatrix: defineAction({
    description:
      "Painel matriz do dono do produto: todas as plataformas vendidas, status das assinaturas, uso de cada assinante e receita recorrente.",
    request: z.object({}),
    response: z.object({
      subscribers: z.array(
        lawyerShape.extend({
          consultasTotal: z.number(),
          consultasConcluidas: z.number(),
          receitaConsultasCents: z.number(),
        }),
      ),
      totals: z.object({
        assinantes: z.number(),
        ativas: z.number(),
        emTeste: z.number(),
        inadimplentes: z.number(),
        suspensas: z.number(),
        mrrCents: z.number(),
      }),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.lawyers).orderBy(asc(schema.lawyers.name));
      const appts = await db.select().from(schema.appointments);
      const subscribers = rows.map((r) => {
        const mine = appts.filter((a) => a.lawyerId === r.id && a.status !== "cancelada");
        const done = mine.filter((a) => a.status === "concluida");
        return {
          ...lawyerToApi(r, false),
          consultasTotal: mine.length,
          consultasConcluidas: done.length,
          receitaConsultasCents: done.reduce((s, a) => s + a.priceCents, 0),
        };
      });
      const mrr = rows
        .filter((r) => r.status === "ativa" || r.status === "inadimplente")
        .reduce(
          (s, r) => s + (r.plan === "semestral" ? 8991 : PLAN_MONTHLY_CENTS),
          0,
        );
      return {
        subscribers,
        totals: {
          assinantes: rows.length,
          ativas: rows.filter((r) => r.status === "ativa").length,
          emTeste: rows.filter((r) => r.status === "teste").length,
          inadimplentes: rows.filter((r) => r.status === "inadimplente").length,
          suspensas: rows.filter((r) => r.status === "suspensa").length,
          mrrCents: mrr,
        },
      };
    },
  }),

  addSubscriber: defineAction({
    description: "Cadastra uma nova plataforma vendida na matriz: o advogado entra em teste grátis de 7 dias, sem contrato assinado.",
    request: z.object({
      name: z.string().trim().min(2).max(120),
      oab: z.string().trim().min(1).max(30),
      uf: z.string().trim().length(2),
      email: z.string().email().max(120),
      phone: z.string().trim().min(8).max(20),
      city: z.string().trim().min(2).max(80),
      specialty: z.string().min(1).max(60),
      plan: z.enum(["mensal", "semestral"]),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const suggested = SUGGESTED_PRICE_CENTS[args.specialty] ?? 30000;
      const inserted = await db
        .insert(schema.lawyers)
        .values({
          name: args.name,
          oab: args.oab,
          uf: args.uf.toUpperCase(),
          email: args.email,
          phone: args.phone,
          city: args.city,
          bio: "",
          specialties: JSON.stringify([args.specialty]),
          priceCents: suggested,
          suggestedPriceCents: suggested,
          pixKeyType: "email",
          pixKey: args.email,
          pixHolder: args.name,
          plan: args.plan,
          status: "teste",
          trialEndDate: addDays(todayStr(), 7),
          dueDate: null,
        })
        .returning({ id: schema.lawyers.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível cadastrar o assinante.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  setSubscriberStatus: defineAction({
    description: "O dono do produto suspende ou reativa manualmente a plataforma de um assinante.",
    request: z.object({
      lawyerId: z.number().int().positive(),
      status: z.enum(["ativa", "suspensa"]),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.lawyers)
        .set({ status: args.status })
        .where(eq(schema.lawyers.id, args.lawyerId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  seedDemo: defineAction({
    description:
      "Popula o modelo de teste com advogados, consultas e assinaturas fictícios de demonstração. Não faz nada se já houver dados.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select({ id: schema.lawyers.id }).from(schema.lawyers).limit(1);
      if (existing.length > 0) return { seeded: false };
      const today = todayStr();

      type SeedLawyer = typeof schema.lawyers.$inferInsert;
      const demo: SeedLawyer[] = [
        {
          name: "Dra. Camila Ferreira",
          oab: "312.458",
          uf: "SP",
          email: "camila.ferreira@exemplo.adv.br",
          phone: "(14) 98801-1001",
          city: "Bauru/SP",
          bio: "Advogada trabalhista há 12 anos. Atendimento online e presencial, com foco em verbas rescisórias, horas extras e acordos trabalhistas.",
          specialties: JSON.stringify(["Trabalhista"]),
          priceCents: 30000,
          suggestedPriceCents: 30000,
          pixKeyType: "email",
          pixKey: "camila.ferreira@exemplo.adv.br",
          pixHolder: "Camila Ferreira Advocacia",
          bankName: "Banco Exemplo",
          bankAgency: "1234",
          bankAccount: "56789-0",
          plan: "mensal",
          status: "ativa",
          dueDate: addDays(today, 20),
          contractSignedAt: new Date(),
          contractVersion: CONTRACT_VERSION,
          rating: 49,
          reviewsCount: 128,
        },
        {
          name: "Dr. Rafael Almeida",
          oab: "298.771",
          uf: "SP",
          email: "rafael.almeida@exemplo.adv.br",
          phone: "(11) 97702-2002",
          city: "São Paulo/SP",
          bio: "Advogado criminalista. Defesa em inquéritos, audiências de custódia e processos penais, com atendimento urgente.",
          specialties: JSON.stringify(["Criminal"]),
          priceCents: 42000,
          suggestedPriceCents: 42000,
          pixKeyType: "telefone",
          pixKey: "+5511977022002",
          pixHolder: "Rafael Almeida",
          plan: "semestral",
          status: "ativa",
          dueDate: addDays(today, 132),
          contractSignedAt: new Date(),
          contractVersion: CONTRACT_VERSION,
          rating: 48,
          reviewsCount: 96,
        },
        {
          name: "Dra. Juliana Prado",
          oab: "401.209",
          uf: "SP",
          email: "juliana.prado@exemplo.adv.br",
          phone: "(14) 98803-3003",
          city: "Bauru/SP",
          bio: "Família e sucessões: divórcio, guarda, pensão alimentícia e inventário, com atendimento humanizado.",
          specialties: JSON.stringify(["Família e Sucessões"]),
          priceCents: 35000,
          suggestedPriceCents: 35000,
          pixKeyType: "cpf",
          pixKey: "123.456.789-09",
          pixHolder: "Juliana Prado",
          plan: "mensal",
          status: "teste",
          trialEndDate: addDays(today, 4),
          rating: 50,
          reviewsCount: 41,
        },
        {
          name: "Dr. Eduardo Sampaio",
          oab: "256.340",
          uf: "RJ",
          email: "eduardo.sampaio@exemplo.adv.br",
          phone: "(21) 96604-4004",
          city: "Rio de Janeiro/RJ",
          bio: "Direito civil: contratos, cobranças, indenizações e responsabilidade civil para pessoas e empresas.",
          specialties: JSON.stringify(["Civil"]),
          priceCents: 32000,
          suggestedPriceCents: 32000,
          pixKeyType: "email",
          pixKey: "eduardo.sampaio@exemplo.adv.br",
          pixHolder: "Sampaio Advocacia Civil",
          plan: "mensal",
          status: "inadimplente",
          dueDate: addDays(today, -5),
          contractSignedAt: new Date(),
          contractVersion: CONTRACT_VERSION,
          rating: 47,
          reviewsCount: 63,
        },
        {
          name: "Dra. Beatriz Nogueira",
          oab: "330.812",
          uf: "MG",
          email: "beatriz.nogueira@exemplo.adv.br",
          phone: "(31) 95505-5005",
          city: "Belo Horizonte/MG",
          bio: "Previdenciário: aposentadorias, benefícios por incapacidade e revisões junto ao INSS.",
          specialties: JSON.stringify(["Previdenciário"]),
          priceCents: 31000,
          suggestedPriceCents: 31000,
          pixKeyType: "aleatoria",
          pixKey: "9f2c7a1e-4b6d-4e8a-b3c5-7d9e0f1a2b3c",
          pixHolder: "Beatriz Nogueira",
          plan: "mensal",
          status: "suspensa",
          dueDate: addDays(today, -12),
          contractSignedAt: new Date(),
          contractVersion: CONTRACT_VERSION,
          rating: 46,
          reviewsCount: 37,
        },
        {
          name: "Dr. Fernando Couto",
          oab: "289.654",
          uf: "PR",
          email: "fernando.couto@exemplo.adv.br",
          phone: "(41) 94406-6006",
          city: "Curitiba/PR",
          bio: "Direito tributário para empresas: planejamento fiscal, execuções fiscais e recuperação de tributos.",
          specialties: JSON.stringify(["Tributário", "Empresarial"]),
          priceCents: 48000,
          suggestedPriceCents: 48000,
          pixKeyType: "cnpj",
          pixKey: "12.345.678/0001-90",
          pixHolder: "Couto & Associados Advocacia",
          bankName: "Banco Exemplo",
          bankAgency: "0456",
          bankAccount: "11223-4",
          plan: "semestral",
          status: "ativa",
          dueDate: addDays(today, 88),
          contractSignedAt: new Date(),
          contractVersion: CONTRACT_VERSION,
          rating: 49,
          reviewsCount: 84,
        },
        {
          name: "Dr. Otávio Ramos",
          oab: "344.908",
          uf: "SP",
          email: "otavio.ramos@exemplo.adv.br",
          phone: "(14) 92208-8008",
          city: "Marília/SP",
          bio: "Previdenciário: aposentadorias por idade e tempo de contribuição, auxílio por incapacidade e planejamento previdenciário.",
          specialties: JSON.stringify(["Previdenciário"]),
          priceCents: 31000,
          suggestedPriceCents: 31000,
          pixKeyType: "email",
          pixKey: "otavio.ramos@exemplo.adv.br",
          pixHolder: "Otávio Ramos Advocacia",
          plan: "mensal",
          status: "ativa",
          dueDate: addDays(today, 16),
          contractSignedAt: new Date(),
          contractVersion: CONTRACT_VERSION,
          rating: 47,
          reviewsCount: 58,
        },
        {
          name: "Dra. Mariana Sales",
          oab: "377.120",
          uf: "SP",
          email: "mariana.sales@exemplo.adv.br",
          phone: "(19) 93307-7007",
          city: "Campinas/SP",
          bio: "Direito empresarial e societário: abertura de empresas, contratos comerciais e governança para PMEs.",
          specialties: JSON.stringify(["Empresarial"]),
          priceCents: 45000,
          suggestedPriceCents: 45000,
          pixKeyType: "email",
          pixKey: "mariana.sales@exemplo.adv.br",
          pixHolder: "Mariana Sales Advocacia Empresarial",
          plan: "mensal",
          status: "ativa",
          dueDate: addDays(today, 9),
          contractSignedAt: new Date(),
          contractVersion: CONTRACT_VERSION,
          rating: 48,
          reviewsCount: 52,
        },
      ];
      const ids: number[] = [];
      for (const l of demo) {
        // Sem login/senha: o acesso de cada advogado é criado e liberado pelo
        // owner na matriz, após a confirmação do pagamento — como no fluxo real.
        const [row] = await db
          .insert(schema.lawyers)
          .values(l)
          .returning({ id: schema.lawyers.id });
        if (row) ids.push(row.id);
      }
      // Conta de cliente de demonstração, com senha aleatória não divulgada
      // (serve só para vincular as consultas de demonstração a uma conta).
      const [demoClient] = await db
        .insert(schema.clients)
        .values({
          name: "Marcos Tavares (demonstração)",
          email: "marcos.tavares@exemplo.com",
          passwordHash: await hashPassword(bytesToHex(crypto.getRandomValues(new Uint8Array(16)))),
          cpf: "123.456.789-09",
          birthDate: "1985-03-14",
          phone: "(14) 97711-0001",
          addressZip: "17012-000",
          addressStreet: "Rua Exemplo das Flores",
          addressNumber: "123",
          addressComplement: "",
          addressDistrict: "Centro",
          addressCity: "Bauru",
          addressUf: "SP",
        })
        .returning({ id: schema.clients.id });
      const camilaId = ids[0];
      if (camilaId) {
        type SeedAppt = typeof schema.appointments.$inferInsert;
        const appts: SeedAppt[] = [
          {
            lawyerId: camilaId,
            clientId: demoClient?.id ?? null,
            clientName: "Marcos Tavares (demonstração)",
            clientEmail: "marcos.tavares@exemplo.com",
            clientPhone: "(14) 97711-0001",
            clientCpf: "123.456.789-09",
            clientBirthDate: "1985-03-14",
            clientAddress: "Rua Exemplo das Flores, 123 · Centro · Bauru/SP · CEP 17012-000",
            specialty: "Trabalhista",
            date: addDays(today, -3),
            time: "09:00",
            durationMin: 50,
            priceCents: 30000,
            paymentMethod: "pix",
            paymentStatus: "confirmado",
            status: "concluida",
            caseDescription: "Verbas rescisórias não pagas após demissão sem justa causa.",
            lgpdAcceptedAt: new Date(),
            lgpdVersion: LGPD_VERSION,
            receiptNumber: 1,
            receiptIssuedAt: new Date(),
          },
          {
            lawyerId: camilaId,
            clientName: "Patrícia Gomes (demonstração)",
            clientEmail: "patricia.gomes@exemplo.com",
            clientPhone: "(14) 97711-0002",
            clientCpf: "",
            specialty: "Trabalhista",
            date: addDays(today, -1),
            time: "10:00",
            durationMin: 50,
            priceCents: 30000,
            paymentMethod: "pix",
            paymentStatus: "confirmado",
            status: "concluida",
            caseDescription: "Horas extras e adicional noturno não reconhecidos.",
            lgpdAcceptedAt: new Date(),
            lgpdVersion: LGPD_VERSION,
          },
          {
            lawyerId: camilaId,
            clientName: "Roberto Lima (demonstração)",
            clientEmail: "roberto.lima@exemplo.com",
            clientPhone: "(14) 97711-0003",
            clientCpf: "",
            specialty: "Trabalhista",
            date: addDays(today, 1),
            time: "14:00",
            durationMin: 50,
            priceCents: 30000,
            paymentMethod: "pix",
            paymentStatus: "confirmado",
            status: "confirmada",
            caseDescription: "Acordo trabalhista: revisão de proposta da empresa.",
            lgpdAcceptedAt: new Date(),
            lgpdVersion: LGPD_VERSION,
          },
          {
            lawyerId: camilaId,
            clientName: "Fernanda Rocha (demonstração)",
            clientEmail: "fernanda.rocha@exemplo.com",
            clientPhone: "(14) 97711-0004",
            clientCpf: "",
            specialty: "Trabalhista",
            date: addDays(today, 2),
            time: "09:00",
            durationMin: 50,
            priceCents: 30000,
            paymentMethod: "pix",
            paymentStatus: "aguardando",
            status: "agendada",
            caseDescription: "Assédio moral no trabalho: orientação inicial.",
            lgpdAcceptedAt: new Date(),
            lgpdVersion: LGPD_VERSION,
          },
        ];
        for (const a of appts) {
          await db.insert(schema.appointments).values(a);
        }
      }
      ctx.invalidateQueries();
      return { seeded: true };
    },
  }),
} satisfies ActionsModule;
