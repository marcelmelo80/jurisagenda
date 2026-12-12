import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Building2,
CheckCircle2,
ChevronDown,
CircleAlert,
KeyRound,
Lock,
LockOpen,
Plus,
Search,
TrendingUp,
Users,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { Field, SubBadge, btnGhost, btnPrimary, inputCls } from "./components";
import { fmtBRL, fmtDateShort, type Subscriber } from "./lib";
const FIELDS = actionFields<typeof Actions>();

const STATUS_FILTERS = [
  { id: "todas", label: "Todas" },
  { id: "ativa", label: "Ativas" },
  { id: "teste", label: "Em teste" },
  { id: "inadimplente", label: "Inadimplentes" },
  { id: "suspensa", label: "Suspensas" },
] as const;

export function MatrixView() {
  const queryClient = useQueryClient();
  const matrix = useQuery({ queryKey: ["matrix"], queryFn: () => api.getMatrix({}) });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("todas");
  const [openId, setOpenId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const setStatus = useMutation({
    mutationFn: (args: { lawyerId: number; status: "ativa" | "suspensa" }) => api.setSubscriberStatus(args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["matrix"] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
  });

  const filtered = useMemo(() => {
    if (!matrix.data) return [];
    const q = search.trim().toLowerCase();
    return matrix.data.subscribers.filter((s) => {
      if (filter !== "todas" && s.status !== filter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.oab.includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
      );
    });
  }, [matrix.data, search, filter]);

  if (matrix.isPending) return <p className="py-10 text-center text-[var(--dim)]">Carregando a matriz…</p>;
  if (!matrix.data) return <p className="py-10 text-center text-[var(--danger)]">Não foi possível carregar a matriz.</p>;

  const t = matrix.data.totals;
  const cards = [
    { label: "Plataformas vendidas", value: String(t.assinantes), icon: Building2 },
    { label: "Ativas", value: String(t.ativas), icon: Users },
    { label: "Em teste grátis", value: String(t.emTeste), icon: TrendingUp },
    { label: "Inadimplentes / suspensas", value: `${t.inadimplentes} / ${t.suspensas}`, icon: CircleAlert },
    { label: "Receita mensal recorrente", value: fmtBRL(t.mrrCents), icon: TrendingUp },
  ];

  return (
    <div>
      <p className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Painel matriz</p>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Todas as plataformas vendidas e o que cada assinante cadastrou, para suporte. Acesso restrito ao dono do produto. Os documentos dos clientes finais não ficam visíveis aqui — só com chamado de suporte aberto e registro de acesso (LGPD).
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
            <c.icon size={18} className="text-[var(--gold)]" />
            <p className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold text-[var(--text)]">{c.value}</p>
            <p className="text-xs text-[var(--dim)]">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
          <input
            aria-label="Buscar assinante por nome, OAB, e-mail ou cidade"
            className={`${inputCls} pl-9`}
            placeholder="Buscar por nome, OAB, e-mail ou cidade…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className={btnPrimary} onClick={() => setShowAdd((v) => !v)}>
          <Plus size={17} /> Nova plataforma vendida
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por status">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`min-h-9 rounded-full px-3 py-1.5 text-sm font-semibold ${
              filter === f.id ? "bg-[var(--accent)] text-[var(--accent-text)]" : "bg-[var(--surface-alt)] text-[var(--dim)]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {showAdd && <AddSubscriberForm onDone={() => setShowAdd(false)} />}

      <div className="mt-4 space-y-3">
        {filtered.length === 0 && (
          <p className="rounded-[var(--radius)] bg-[var(--surface-alt)] p-4 text-sm text-[var(--dim)]">Nenhum assinante encontrado com esses critérios.</p>
        )}
        {filtered.map((s) => (
          <SubscriberCard
            key={s.id}
            s={s}
            open={openId === s.id}
            onToggle={() => setOpenId(openId === s.id ? null : s.id)}
            onSetStatus={(status) => setStatus.mutate({ lawyerId: s.id, status })}
            busy={setStatus.isPending}
          />
        ))}
      </div>
    </div>
  );
}

function SubscriberCard({
  s,
  open,
  onToggle,
  onSetStatus,
  busy,
}: {
  s: Subscriber;
  open: boolean;
  onToggle: () => void;
  onSetStatus: (status: "ativa" | "suspensa") => void;
  busy: boolean;
}) {
  const planLabel = s.plan === "semestral" ? `Semestral · ${fmtBRL(53946)}` : `Mensal · ${fmtBRL(9990)}`;
  return (
    <article className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">{s.name}</h3>
          <p className="text-xs text-[var(--dim)]">
            OAB {s.oab}/{s.uf} · {s.city} · {s.email} · {s.phone}
          </p>
          <p className="mt-1 text-sm text-[var(--text)]">
            {planLabel} · Consulta: {fmtBRL(s.priceCents)} · {s.consultasTotal} consulta(s), {s.consultasConcluidas} concluída(s) · Receita de consultas: {fmtBRL(s.receitaConsultasCents)}
          </p>
          <p className="mt-1 text-xs text-[var(--dim)]">
            {s.dueDate && s.status !== "teste" ? `Vencimento: ${fmtDateShort(s.dueDate)}` : ""}
            {s.status === "teste" && s.trialEndDate ? `Teste até ${fmtDateShort(s.trialEndDate)}` : ""}
            {s.daysOverdue > 0 ? ` · ${s.daysOverdue} dia(s) de atraso` : ""}
            {s.contractSignedAt ? " · Contrato assinado" : " · Contrato pendente"}
          </p>
        </div>
        <SubBadge status={s.status} daysOverdue={s.daysOverdue} trialDay={s.trialDay} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={`${btnGhost} min-h-9 px-3 py-1 text-sm`} onClick={onToggle} aria-expanded={open}>
          <ChevronDown size={15} className={open ? "rotate-180 transition-transform" : "transition-transform"} />
          {open ? "Ocultar cadastros" : "Ver cadastros (suporte)"}
        </button>
        {s.status !== "suspensa" ? (
          <button type="button" className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--danger)] px-3 py-1 text-sm font-semibold text-[var(--danger)]" disabled={busy} onClick={() => onSetStatus("suspensa")}>
            <Lock size={14} /> Suspender
          </button>
        ) : (
          <button type="button" className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--ok)] px-3 py-1 text-sm font-semibold text-[var(--ok)]" disabled={busy} onClick={() => onSetStatus("ativa")}>
            <LockOpen size={14} /> Reativar
          </button>
        )}
      </div>
      <AccessControls s={s} />
      {open && (
        <dl className="mt-3 grid gap-x-6 gap-y-1 border-t border-[var(--border)] pt-3 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Especialidades</dt><dd className="text-right font-medium text-[var(--text)]">{s.specialties.join(", ")}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Valor da consulta</dt><dd className="text-right font-medium text-[var(--text)]">{fmtBRL(s.priceCents)} (sugestão: {fmtBRL(s.suggestedPriceCents)})</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Horários</dt><dd className="text-right font-medium text-[var(--text)]">{s.startTime}–{s.endTime} · {s.durationMin} min + {s.intervalMin} min</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Modalidade</dt><dd className="text-right font-medium text-[var(--text)]">{s.modality === "ambos" ? "Online e presencial" : s.modality}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Chave Pix ({s.pixKeyType})</dt><dd className="text-right font-medium text-[var(--text)]">{s.pixKey}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Titular</dt><dd className="text-right font-medium text-[var(--text)]">{s.pixHolder}</dd></div>
          {s.bankName && (
            <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Banco</dt><dd className="text-right font-medium text-[var(--text)]">{s.bankName} · ag. {s.bankAgency} · cc {s.bankAccount}</dd></div>
          )}
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Contrato</dt><dd className="text-right font-medium text-[var(--text)]">{s.contractSignedAt ? `Assinado (${s.contractVersion ?? "v1.0"})` : "Não assinado"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Avaliação</dt><dd className="text-right font-medium text-[var(--text)]">{s.rating.toFixed(1).replace(".", ",")} ({s.reviewsCount} avaliações)</dd></div>
        </dl>
      )}
    </article>
  );
}

function AccessControls({ s }: { s: Subscriber }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [login, setLogin] = useState(s.login ?? s.email);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["matrix"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };
  const release = useMutation({
    mutationFn: () => api.releaseLawyerAccess({ lawyerId: s.id, login, password }),
    onSuccess: (res) => {
      setDone(`Pagamento confirmado e acesso liberado — login: ${res.login}. Envie o login e a senha ao advogado por um canal seguro (ex.: WhatsApp dele).`);
      setError(null);
      setPassword("");
      setShowForm(false);
      invalidate();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível liberar o acesso."),
  });
  const reset = useMutation({
    mutationFn: () => api.resetLawyerPassword({ lawyerId: s.id, password }),
    onSuccess: () => {
      setDone("Senha redefinida. Envie a nova senha ao advogado por um canal seguro.");
      setError(null);
      setPassword("");
      setShowForm(false);
      invalidate();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível redefinir a senha."),
  });

  return (
    <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface-alt)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-[var(--text)]">
          <KeyRound size={16} className="shrink-0 text-[var(--gold)]" />
          {s.hasAccess ? (
            <span>
              Acesso ao painel <strong>liberado</strong> — login: <strong>{s.login}</strong>
              {s.accessReleasedAt ? ` · liberado em ${fmtDateShort(s.accessReleasedAt.slice(0, 10))}` : ""}
            </span>
          ) : (
            <span>
              Acesso ao painel <strong>ainda não liberado</strong> — o advogado só entra depois que você confirmar o pagamento e liberar o login e a senha.
            </span>
          )}
        </p>
        <button
          type="button"
          className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--gold)] px-3 py-1 text-sm font-semibold text-[var(--gold)]"
          onClick={() => {
            setShowForm((v) => !v);
            setError(null);
            setDone(null);
          }}
          aria-expanded={showForm}
        >
          <KeyRound size={14} /> {s.hasAccess ? "Redefinir senha" : "Confirmar pagamento e liberar acesso"}
        </button>
      </div>
      {done && (
        <p className="mt-2 flex items-start gap-2 text-sm text-[var(--ok)]">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> {done}
        </p>
      )}
      {showForm && (
        <form
          className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (password.length < 6) {
              setError("A senha precisa ter pelo menos 6 caracteres.");
              return;
            }
            setError(null);
            if (s.hasAccess) reset.mutate();
            else release.mutate();
          }}
        >
          {!s.hasAccess && (
            <Field label="Login do advogado">
              <input aria-label={`Login de ${s.name}`} className={inputCls} value={login} onChange={(e) => setLogin(e.target.value)} {...FIELDS.releaseLawyerAccess.login} />
            </Field>
          )}
          <Field label={s.hasAccess ? "Nova senha" : "Senha inicial"}>
            <input aria-label={`Senha de ${s.name}`} type="text" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} {...FIELDS.releaseLawyerAccess.password} placeholder="Mínimo de 6 caracteres" />
          </Field>
          <div className="flex items-end">
            <button type="submit" className={btnPrimary} disabled={release.isPending || reset.isPending}>
              {release.isPending || reset.isPending ? "Salvando…" : s.hasAccess ? "Redefinir senha" : "Liberar acesso"}
            </button>
          </div>
          {!s.hasAccess && s.status === "teste" && (
            <p className="text-xs text-[var(--dim)] sm:col-span-3">
              Ao liberar, você confirma o recebimento do pagamento: a assinatura sai do teste grátis e fica ativa, com o próximo vencimento conforme o plano ({s.plan === "semestral" ? "semestral" : "mensal"}).
            </p>
          )}
          {error && <p className="text-sm text-[var(--danger)] sm:col-span-3">{error}</p>}
        </form>
      )}
    </div>
  );
}

const SPECIALTY_OPTIONS = ["Trabalhista", "Família e Sucessões", "Civil", "Previdenciário", "Tributário", "Empresarial", "Criminal"];

function AddSubscriberForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [oab, setOab] = useState("");
  const [uf, setUf] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [specialty, setSpecialty] = useState(SPECIALTY_OPTIONS[0]!);
  const [plan, setPlan] = useState<"mensal" | "semestral">("mensal");
  const [error, setError] = useState<string | null>(null);

  const add = useMutation({
    mutationFn: () => api.addSubscriber({ name, oab, uf, email, phone, city, specialty, plan }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["matrix"] });
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Confira os campos e tente de novo."),
  });

  return (
    <form
      className="mt-4 space-y-4 rounded-[var(--radius)] border border-[var(--gold)] bg-[var(--surface)] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || !oab.trim() || uf.trim().length !== 2 || !email.trim() || !phone.trim() || !city.trim()) {
          setError("Preencha todos os campos (UF com 2 letras).");
          return;
        }
        setError(null);
        add.mutate();
      }}
    >
      <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">Nova plataforma vendida</h3>
      <p className="text-sm text-[var(--dim)]">
        O assinante entra em teste grátis de 7 dias e precisa assinar o contrato para ativar o perfil. Depois de cadastrar a venda, confirme o pagamento no cartão do
        assinante abaixo para criar e liberar o login e a senha dele — é com esse acesso que ele entra no painel do advogado.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do advogado/escritório"><input aria-label="Nome do assinante" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} {...FIELDS.addSubscriber.name} /></Field>
        <Field label="Cidade/UF"><input aria-label="Cidade do assinante" className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} {...FIELDS.addSubscriber.city} placeholder="Bauru/SP" /></Field>
        <Field label="OAB"><input aria-label="OAB do assinante" className={inputCls} value={oab} onChange={(e) => setOab(e.target.value)} {...FIELDS.addSubscriber.oab} /></Field>
        <Field label="UF da OAB"><input aria-label="UF da OAB do assinante" className={inputCls} value={uf} onChange={(e) => setUf(e.target.value)} {...FIELDS.addSubscriber.uf} /></Field>
        <Field label="E-mail"><input aria-label="E-mail do assinante" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} {...FIELDS.addSubscriber.email} /></Field>
        <Field label="Telefone/WhatsApp"><input aria-label="Telefone do assinante" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} {...FIELDS.addSubscriber.phone} /></Field>
        <Field label="Especialidade principal">
          <select aria-label="Especialidade do assinante" className={inputCls} value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
            {SPECIALTY_OPTIONS.map((s) => (<option key={s} value={s}>{s}</option>))}
          </select>
        </Field>
        <Field label="Plano escolhido">
          <select aria-label="Plano do assinante" className={inputCls} value={plan} onChange={(e) => setPlan(e.target.value as "mensal" | "semestral")}>
            <option value="mensal">Mensal — {fmtBRL(9990)}</option>
            <option value="semestral">Semestral — {fmtBRL(53946)} (−10%)</option>
          </select>
        </Field>
      </div>
      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary} disabled={add.isPending}>{add.isPending ? "Cadastrando…" : "Cadastrar assinante"}</button>
        <button type="button" className={btnGhost} onClick={onDone}>Cancelar</button>
      </div>
    </form>
  );
}
