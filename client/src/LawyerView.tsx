import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BadgeDollarSign,
CalendarClock,
CheckCircle2,
ChevronLeft,
ChevronRight,
CircleAlert,
FileSignature,
FileText,
KeyRound,
Lock,
LogIn,
LogOut,
ReceiptText,
Settings2,
Wallet,
XCircle,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import {
Field,
Modal,
StatusBadge,
SubBadge,
btnGhost,
btnPrimary,
inputCls,
} from "./components";
import {
CONTRACT_TEXT,
METHOD_LABEL,
PAYMENT_LABEL,
WEEKDAYS_SHORT,
addDays,
fmtBRL,
fmtDate,
fmtDateShort,
todayStr,
type Appointment,
type Lawyer,
} from "./lib";
const FIELDS = actionFields<typeof Actions>();

type Receipt = {
  number: number;
  issuedAt: string;
  lawyerName: string;
  lawyerOab: string;
  lawyerUf: string;
  lawyerCity: string;
  clientName: string;
  clientCpf: string;
  date: string;
  time: string;
  durationMin: number;
  specialty: string;
  priceCents: number;
  paymentMethod: string;
};

export function LawyerView() {
  // Sessão do advogado: id + token opaco do login. Sem o token, o servidor
  // não devolve o painel — o id sozinho não dá acesso a nada.
  const [session, setSessionState] = useState<{ id: number; token: string } | null>(() => {
    try {
      const raw = window.localStorage.getItem("jurisagenda-lawyer-session");
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed === "object" && parsed !== null &&
        typeof (parsed as { id?: unknown }).id === "number" &&
        typeof (parsed as { token?: unknown }).token === "string"
      ) {
        return parsed as { id: number; token: string };
      }
      return null;
    } catch {
      return null;
    }
  });
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  function setSession(next: { id: number; token: string } | null) {
    setSessionState(next);
    try {
      if (next == null) window.localStorage.removeItem("jurisagenda-lawyer-session");
      else window.localStorage.setItem("jurisagenda-lawyer-session", JSON.stringify(next));
    } catch {
      /* armazenamento indisponível: a sessão vale só nesta visita */
    }
  }

  const doLogin = useMutation({
    mutationFn: () => api.lawyerLogin({ login, password }),
    onSuccess: (res) => {
      setLoginError(null);
      setPassword("");
      setSession({ id: res.lawyerId, token: res.token });
    },
    onError: (e) => setLoginError(e instanceof Error ? e.message : "Não foi possível entrar."),
  });

  const panel = useQuery({
    queryKey: ["lawyer-panel", session?.id],
    queryFn: () => api.getLawyerPanel({ lawyerId: session!.id, token: session!.token }),
    enabled: session != null,
  });

  const [tab, setTab] = useState<"consultas" | "agenda" | "config" | "assinatura">("consultas");

  if (session == null) {
    return (
      <div className="mx-auto max-w-md">
        <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--text)]">
            <KeyRound size={22} className="text-[var(--gold)]" /> Acesso do advogado
          </h2>
          <p className="mt-2 text-sm text-[var(--dim)]">
            O painel é protegido: o login e a senha são <strong className="text-[var(--text)]">criados e liberados pelo dono da JurisAgenda</strong> depois da
            confirmação do pagamento da sua assinatura. Se você acabou de assinar e ainda não recebeu o acesso, fale com o suporte.
          </p>
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!login.trim() || !password) {
                setLoginError("Digite seu login e sua senha.");
                return;
              }
              setLoginError(null);
              doLogin.mutate();
            }}
          >
            <Field label="Login">
              <input aria-label="Login do advogado" className={inputCls} value={login} onChange={(e) => setLogin(e.target.value)} {...FIELDS.lawyerLogin.login} placeholder="seu@email.com" autoComplete="username" />
            </Field>
            <Field label="Senha">
              <input aria-label="Senha do advogado" type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} {...FIELDS.lawyerLogin.password} autoComplete="current-password" />
            </Field>
            {loginError && <p className="text-sm text-[var(--danger)]">{loginError}</p>}
            <button type="submit" className={`${btnPrimary} w-full`} disabled={doLogin.isPending}>
              <LogIn size={17} /> {doLogin.isPending ? "Entrando…" : "Entrar no painel"}
            </button>
          </form>
          <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface-alt)] p-3 text-xs text-[var(--dim)]">
            Neste modelo de demonstração, o owner cadastra a venda, confirma o pagamento e libera (ou redefine) o login e a senha de cada advogado na aba <strong>Matriz</strong> —
            defina uma senha lá e use-a aqui para testar o painel.
          </p>
        </div>
      </div>
    );
  }

  const lawyer = panel.data?.lawyer;
  const suspended = lawyer?.status === "suspensa";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">Painel do advogado</p>
          {lawyer ? (
            <p className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text)]">
              {lawyer.name} <span className="text-sm font-normal text-[var(--dim)]">· OAB {lawyer.oab}/{lawyer.uf} · login: {lawyer.login}</span>
            </p>
          ) : (
            <p className="text-sm text-[var(--dim)]">Carregando…</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {lawyer && <SubBadge status={lawyer.status} daysOverdue={lawyer.daysOverdue} trialDay={lawyer.trialDay} />}
          <button type="button" className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)]" onClick={() => setSession(null)}>
            <LogOut size={14} /> Sair
          </button>
        </div>
      </div>
      {panel.error && (
        <p className="mt-4 rounded-[var(--radius)] bg-[var(--danger-soft)] p-3 text-sm text-[var(--danger)]">
          Não foi possível carregar o painel desta conta. Saia e entre novamente; se persistir, fale com o suporte da JurisAgenda.
        </p>
      )}

      {panel.isPending && <p className="mt-6 text-sm text-[var(--dim)]">Carregando dados do advogado…</p>}

      {lawyer && suspended && (
        <div className="mt-4 flex items-start gap-3 rounded-[var(--radius)] bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]">
          <Lock size={20} className="mt-0.5 shrink-0" />
          <p>
            <strong>Conta suspensa por falta de pagamento.</strong> A assinatura venceu há {lawyer.daysOverdue} dias (suspensão automática após 10 dias de atraso).
            Novos agendamentos estão bloqueados e o perfil não aparece para clientes. Regularize na aba Assinatura para reativar na hora.
          </p>
        </div>
      )}
      {lawyer && lawyer.status === "inadimplente" && (
        <div className="mt-4 flex items-start gap-3 rounded-[var(--radius)] bg-[var(--gold-soft)] p-4 text-sm text-[var(--text)]">
          <CircleAlert size={20} className="mt-0.5 shrink-0 text-[var(--danger)]" />
          <p>
            Assinatura vencida há {lawyer.daysOverdue} dia(s). Se chegar a 10 dias de atraso, o sistema será suspenso automaticamente. Regularize na aba Assinatura.
          </p>
        </div>
      )}
      {lawyer && !lawyer.contractSignedAt && (
        <div className="mt-4 flex items-start gap-3 rounded-[var(--radius)] bg-[var(--gold-soft)] p-4 text-sm text-[var(--text)]">
          <FileSignature size={20} className="mt-0.5 shrink-0 text-[var(--gold)]" />
          <p>
            <strong>Contrato não assinado.</strong> A assinatura do contrato é obrigatória para ativar o perfil e receber agendamentos. Assine na aba Assinatura.
          </p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Seções do painel do advogado">
        {(
          [
            { id: "consultas", label: "Minhas Consultas", icon: CalendarClock },
            { id: "agenda", label: "Gestão de Agenda", icon: CalendarClock },
            { id: "config", label: "Configurações", icon: Settings2 },
            { id: "assinatura", label: "Assinatura e Contrato", icon: Wallet },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
              tab === t.id
                ? "bg-[var(--accent)] text-[var(--accent-text)]"
                : "bg-[var(--surface-alt)] text-[var(--dim)]"
            }`}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {panel.data && lawyer && tab === "consultas" && (
        <ConsultasTab lawyer={lawyer} token={session.token} appointments={panel.data.appointments} stats={panel.data.stats} />
      )}
      {lawyer && tab === "agenda" && <AgendaTab lawyer={lawyer} token={session.token} />}
      {lawyer && tab === "config" && <SettingsForm key={lawyer.id} lawyer={lawyer} token={session.token} />}
      {lawyer && tab === "assinatura" && <SubscriptionTab key={`sub-${lawyer.id}`} lawyer={lawyer} token={session.token} />}
    </div>
  );
}

function ConsultasTab({
  lawyer,
  token,
  appointments,
  stats,
}: {
  lawyer: Lawyer;
  token: string;
  appointments: Appointment[];
  stats: { total: number; agendadas: number; aguardandoPagamento: number; concluidas: number; receitaConcluidasCents: number };
}) {
  const queryClient = useQueryClient();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["lawyer-panel", lawyer.id] });
    void queryClient.invalidateQueries({ queryKey: ["matrix"] });
  };
  const confirm = useMutation({ mutationFn: (id: number) => api.confirmPayment({ appointmentId: id, token }), onSuccess: invalidate });
  const reject = useMutation({ mutationFn: (id: number) => api.rejectPayment({ appointmentId: id, token }), onSuccess: invalidate });
  const complete = useMutation({ mutationFn: (id: number) => api.completeAppointment({ appointmentId: id, token }), onSuccess: invalidate });
  const noShow = useMutation({ mutationFn: (id: number) => api.markNoShow({ appointmentId: id, token }), onSuccess: invalidate });
  const issue = useMutation({
    mutationFn: (id: number) => api.issueReceipt({ appointmentId: id, token }),
    onSuccess: (res) => {
      setReceipt(res.receipt);
      invalidate();
    },
  });

  const cards = [
    { label: "Consultas (total)", value: String(stats.total), icon: CalendarClock },
    { label: "Agendadas/confirmadas", value: String(stats.agendadas), icon: CheckCircle2 },
    { label: "Aguardando pagamento", value: String(stats.aguardandoPagamento), icon: CircleAlert },
    { label: "Receita de concluídas", value: fmtBRL(stats.receitaConcluidasCents), icon: BadgeDollarSign },
  ];

  return (
    <div className="mt-5">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
            <c.icon size={18} className="text-[var(--gold)]" />
            <p className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold text-[var(--text)]">{c.value}</p>
            <p className="text-xs text-[var(--dim)]">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {appointments.length === 0 && (
          <p className="rounded-[var(--radius)] bg-[var(--surface-alt)] p-4 text-sm text-[var(--dim)]">
            Nenhuma consulta ainda. Quando um cliente agendar com você, ela aparece aqui.
          </p>
        )}
        {appointments.map((a) => (
          <article key={a.id} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-medium text-[var(--text)]">{a.clientName}</h3>
                <p className="text-sm text-[var(--dim)]">
                  {fmtDate(a.date)} às {a.time} · {a.specialty} · {fmtBRL(a.priceCents)} via {METHOD_LABEL[a.paymentMethod] ?? a.paymentMethod}
                </p>
                <p className="text-xs text-[var(--dim)]">
                  {a.clientPhone} · {a.clientEmail} · {PAYMENT_LABEL[a.paymentStatus] ?? a.paymentStatus}
                </p>
                {(a.clientCpf || a.clientBirthDate || a.clientAddress) && (
                  <div className="mt-1.5 rounded-[var(--radius)] bg-[var(--surface-alt)] px-3 py-2 text-xs text-[var(--text)]">
                    <span className="font-semibold">Identificação do cliente:</span>{" "}
                    {[
                      a.clientCpf ? `CPF ${a.clientCpf}` : null,
                      a.clientBirthDate ? `nascimento ${fmtDateShort(a.clientBirthDate)}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    {a.clientAddress && <span className="block">Endereço: {a.clientAddress}</span>}
                  </div>
                )}
                {a.caseDescription && <p className="mt-1 text-sm text-[var(--text)]">“{a.caseDescription}”</p>}
                {a.attachments.length > 0 && (
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-[var(--dim)]">
                    <FileText size={13} />
                    {a.attachments.map((x) => `${x.kind === "comprovante" ? "Comprovante" : "Documento"}: ${x.fileName}`).join(" · ")}
                  </p>
                )}
                {a.receiptNumber != null && (
                  <p className="mt-1 text-xs font-medium text-[var(--ok)]">
                    Recibo nº {String(a.receiptNumber).padStart(4, "0")} emitido
                  </p>
                )}
              </div>
              <StatusBadge status={a.status} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {a.paymentStatus === "aguardando" && a.status === "agendada" && (
                <>
                  <button type="button" className="min-h-9 rounded-[var(--radius)] bg-[var(--ok)] px-3 py-1.5 text-sm font-semibold text-white" disabled={confirm.isPending} onClick={() => confirm.mutate(a.id)}>
                    Confirmar pagamento
                  </button>
                  <button type="button" className="min-h-9 rounded-[var(--radius)] border border-[var(--danger)] px-3 py-1.5 text-sm font-semibold text-[var(--danger)]" disabled={reject.isPending} onClick={() => reject.mutate(a.id)}>
                    Pagamento não identificado
                  </button>
                </>
              )}
              {(a.status === "confirmada" || a.status === "agendada") && a.paymentStatus === "confirmado" && (
                <>
                  <button type="button" className="min-h-9 rounded-[var(--radius)] bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-[var(--accent-text)]" disabled={complete.isPending} onClick={() => complete.mutate(a.id)}>
                    Marcar como concluída
                  </button>
                  <button type="button" className="min-h-9 rounded-[var(--radius)] border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--dim)]" disabled={noShow.isPending} onClick={() => noShow.mutate(a.id)}>
                    Cliente não compareceu
                  </button>
                </>
              )}
              {a.status === "concluida" && (
                <button type="button" className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--gold)] px-3 py-1.5 text-sm font-semibold text-[var(--gold)]" disabled={issue.isPending} onClick={() => issue.mutate(a.id)}>
                  <ReceiptText size={15} /> {a.receiptNumber != null ? "Ver recibo" : "Emitir recibo"}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {receipt && <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function ReceiptModal({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) {
  function download() {
    const text = [
      `RECIBO DE CONSULTA JURÍDICA Nº ${String(receipt.number).padStart(4, "0")}`,
      ``,
      `Recebi de ${receipt.clientName}${receipt.clientCpf ? `, CPF ${receipt.clientCpf}` : ""}, o valor de ${fmtBRL(receipt.priceCents)}, referente à consulta jurídica de ${receipt.specialty} realizada em ${fmtDate(receipt.date)} às ${receipt.time} (${receipt.durationMin} minutos), paga via ${METHOD_LABEL[receipt.paymentMethod] ?? receipt.paymentMethod}.`,
      ``,
      `${receipt.lawyerCity}, ${fmtDateShort(new Date(receipt.issuedAt).toISOString().slice(0, 10))}.`,
      ``,
      `${receipt.lawyerName}`,
      `OAB ${receipt.lawyerOab}/${receipt.lawyerUf}`,
      ``,
      `Recibo emitido pelo advogado após a conclusão da consulta. A JurisAgenda não emite recibos de consultas.`,
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `recibo-${String(receipt.number).padStart(4, "0")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <Modal title={`Recibo nº ${String(receipt.number).padStart(4, "0")}`} onClose={onClose}>
      <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-4 text-sm leading-relaxed text-[var(--text)]">
        <p>
          Recebi de <strong>{receipt.clientName}</strong>
          {receipt.clientCpf ? <>, CPF {receipt.clientCpf}</> : null}, o valor de <strong>{fmtBRL(receipt.priceCents)}</strong>, referente à
          consulta jurídica de <strong>{receipt.specialty}</strong> realizada em {fmtDate(receipt.date)} às {receipt.time} ({receipt.durationMin} minutos),
          paga via {METHOD_LABEL[receipt.paymentMethod] ?? receipt.paymentMethod}.
        </p>
        <p className="mt-3">
          {receipt.lawyerName} · OAB {receipt.lawyerOab}/{receipt.lawyerUf} · {receipt.lawyerCity}
        </p>
        <p className="mt-1 text-xs text-[var(--dim)]">Emitido pelo advogado após a conclusão da consulta. A JurisAgenda só emite recibo da assinatura.</p>
      </div>
      <button type="button" className={`${btnPrimary} mt-4 w-full`} onClick={download}>
        Baixar recibo
      </button>
    </Modal>
  );
}

function AgendaTab({ lawyer, token }: { lawyer: Lawyer; token: string }) {
  const queryClient = useQueryClient();
  const [offset, setOffset] = useState(0);
  const from = addDays(todayStr(), offset * 7);
  const schedule = useQuery({
    queryKey: ["lawyer-schedule", lawyer.id, from],
    queryFn: () => api.getLawyerSchedule({ lawyerId: lawyer.id, token, fromDate: from, days: 7 }),
  });
  const toggle = useMutation({
    mutationFn: (args: { date: string; time: string }) => api.toggleBlock({ lawyerId: lawyer.id, token, ...args }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lawyer-schedule", lawyer.id] });
      void queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });

  return (
    <div className="mt-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-[var(--dim)]">
          Toque em um horário livre para bloquear, e em um bloqueado para liberar. Consultas de {lawyer.durationMin} min com {lawyer.intervalMin} min de intervalo, das {lawyer.startTime} às {lawyer.endTime}.
        </p>
        <div className="flex shrink-0 gap-1">
          <button type="button" aria-label="Semana anterior" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)]" onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Próxima semana" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)]" onClick={() => setOffset((o) => o + 1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      {toggle.data && <p className="mb-2 text-sm text-[var(--dim)]">{toggle.data.message}</p>}
      <div className="space-y-3">
        {schedule.data?.days.map((d) => (
          <div key={d.date} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
            <p className="mb-2 text-sm font-semibold text-[var(--text)]">
              {WEEKDAYS_SHORT[new Date(`${d.date}T12:00:00`).getDay()]} · {fmtDateShort(d.date)}
            </p>
            {d.slots.length === 0 ? (
              <p className="text-xs text-[var(--dim)]">Sem atendimento neste dia.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {d.slots.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={s.state === "ocupado" || s.state === "passado" || toggle.isPending}
                    onClick={() => toggle.mutate({ date: d.date, time: s.time })}
                    aria-label={`${s.time} — ${s.state}`}
                    className={`min-h-9 rounded-md px-2.5 py-1 text-xs font-semibold ${
                      s.state === "ocupado"
                        ? "bg-[var(--accent)] text-[var(--accent-text)]"
                        : s.state === "bloqueado"
                          ? "bg-[var(--danger-soft)] text-[var(--danger)] line-through"
                          : s.state === "passado"
                            ? "bg-[var(--surface-alt)] text-[var(--dim)] opacity-50"
                            : "bg-[var(--ok-soft)] text-[var(--ok)]"
                    }`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--dim)]">
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[var(--ok)]" /> Livre</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" /> Ocupado</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[var(--danger)]" /> Bloqueado</span>
      </p>
    </div>
  );
}

const ALL_SPECIALTIES = ["Trabalhista", "Família e Sucessões", "Civil", "Previdenciário", "Tributário", "Empresarial", "Criminal"];

function SettingsForm({ lawyer, token }: { lawyer: Lawyer; token: string }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(lawyer.name);
  const [oab, setOab] = useState(lawyer.oab);
  const [uf, setUf] = useState(lawyer.uf);
  const [email, setEmail] = useState(lawyer.email);
  const [phone, setPhone] = useState(lawyer.phone);
  const [city, setCity] = useState(lawyer.city);
  const [bio, setBio] = useState(lawyer.bio);
  const [specialties, setSpecialties] = useState<string[]>(lawyer.specialties);
  const [price, setPrice] = useState((lawyer.priceCents / 100).toFixed(2).replace(".", ","));
  const [duration, setDuration] = useState(String(lawyer.durationMin));
  const [intervalMin, setIntervalMin] = useState(String(lawyer.intervalMin));
  const [workDays, setWorkDays] = useState<number[]>(lawyer.workDays);
  const [startTime, setStartTime] = useState(lawyer.startTime);
  const [endTime, setEndTime] = useState(lawyer.endTime);
  const [modality, setModality] = useState(lawyer.modality);
  const [pixKeyType, setPixKeyType] = useState(lawyer.pixKeyType);
  const [pixKey, setPixKey] = useState(lawyer.pixKey);
  const [pixHolder, setPixHolder] = useState(lawyer.pixHolder);
  const [bankName, setBankName] = useState(lawyer.bankName);
  const [bankAgency, setBankAgency] = useState(lawyer.bankAgency);
  const [bankAccount, setBankAccount] = useState(lawyer.bankAccount);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = useMutation({
    mutationFn: () => {
      const priceCents = Math.round(Number(price.replace(/\./g, "").replace(",", ".")) * 100);
      return api.updateLawyerSettings({
        lawyerId: lawyer.id,
        token,
        name, oab, uf, email, phone, city, bio, specialties,
        priceCents,
        durationMin: Number(duration),
        intervalMin: Number(intervalMin),
        workDays, startTime, endTime,
        modality: modality as "online" | "presencial" | "ambos",
        pixKeyType: pixKeyType as "cpf" | "cnpj" | "email" | "telefone" | "aleatoria",
        pixKey, pixHolder, bankName, bankAgency, bankAccount,
      });
    },
    onSuccess: () => {
      setSaved(true);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["lawyer-panel", lawyer.id] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["matrix"] });
    },
    onError: (e) => {
      setSaved(false);
      setError(e instanceof Error ? e.message : "Não foi possível salvar. Confira os campos (valor entre R$ 50 e R$ 5.000).");
    },
  });

  function toggleSpecialty(s: string) {
    setSpecialties((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  }
  function toggleDay(d: number) {
    setWorkDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()));
  }

  return (
    <form
      className="mt-5 space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (specialties.length === 0) { setError("Selecione ao menos uma especialidade."); return; }
        if (workDays.length === 0) { setError("Selecione ao menos um dia de atendimento."); return; }
        save.mutate();
      }}
    >
      <section aria-label="Dados do perfil" className="space-y-4">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">Perfil</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome completo / escritório"><input aria-label="Nome" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} {...FIELDS.updateLawyerSettings.name} /></Field>
          <Field label="Cidade/UF de atuação"><input aria-label="Cidade" className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} {...FIELDS.updateLawyerSettings.city} /></Field>
          <Field label="Número da OAB"><input aria-label="OAB" className={inputCls} value={oab} onChange={(e) => setOab(e.target.value)} {...FIELDS.updateLawyerSettings.oab} /></Field>
          <Field label="UF da OAB"><input aria-label="UF da OAB" className={inputCls} value={uf} onChange={(e) => setUf(e.target.value)} {...FIELDS.updateLawyerSettings.uf} /></Field>
          <Field label="E-mail"><input aria-label="E-mail" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} {...FIELDS.updateLawyerSettings.email} /></Field>
          <Field label="Telefone/WhatsApp"><input aria-label="Telefone" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} {...FIELDS.updateLawyerSettings.phone} /></Field>
        </div>
        <Field label="Biografia (aparece para os clientes)">
          <textarea aria-label="Biografia" className={`${inputCls} min-h-20`} value={bio} onChange={(e) => setBio(e.target.value)} {...FIELDS.updateLawyerSettings.bio} />
        </Field>
        <div>
          <span className="mb-1 block text-sm font-medium text-[var(--text)]">Especialidades</span>
          <div className="flex flex-wrap gap-1.5">
            {ALL_SPECIALTIES.map((s) => (
              <button key={s} type="button" aria-pressed={specialties.includes(s)} onClick={() => toggleSpecialty(s)} className={`min-h-9 rounded-full px-3 py-1.5 text-sm font-medium ${specialties.includes(s) ? "bg-[var(--accent)] text-[var(--accent-text)]" : "bg-[var(--surface-alt)] text-[var(--dim)]"}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <Field label="Modalidade de atendimento">
          <select aria-label="Modalidade" className={inputCls} value={modality} onChange={(e) => setModality(e.target.value)}>
            <option value="ambos">Online e presencial</option>
            <option value="online">Somente online</option>
            <option value="presencial">Somente presencial</option>
          </select>
        </Field>
      </section>

      <section aria-label="Valor e agenda" className="space-y-4 border-t border-[var(--border)] pt-5">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">Valor da consulta e agenda</h3>
        <div className="rounded-[var(--radius)] border border-[var(--gold)] bg-[var(--gold-soft)] p-4">
          <Field label="Valor da consulta (R$)">
            <input aria-label="Valor da consulta em reais" className={inputCls} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <p className="mt-2 text-sm text-[var(--text)]">
            Sugestão da JurisAgenda para {specialties[0] ?? "sua especialidade"}: <strong>{fmtBRL(lawyer.suggestedPriceCents)}</strong>.{" "}
            <button type="button" className="font-semibold text-[var(--gold)] underline" onClick={() => setPrice((lawyer.suggestedPriceCents / 100).toFixed(2).replace(".", ","))}>
              Usar a sugestão
            </button>
          </p>
          <p className="mt-1 text-xs text-[var(--dim)]">Você define o valor (mínimo R$ 50, máximo R$ 5.000). A alteração vale só para novos agendamentos, e a responsabilidade pelo valor é sua, conforme o contrato.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Duração da consulta (min)"><input aria-label="Duração em minutos" type="number" className={inputCls} value={duration} onChange={(e) => setDuration(e.target.value)} {...FIELDS.updateLawyerSettings.durationMin} /></Field>
          <Field label="Intervalo entre consultas (min)"><input aria-label="Intervalo em minutos" type="number" className={inputCls} value={intervalMin} onChange={(e) => setIntervalMin(e.target.value)} {...FIELDS.updateLawyerSettings.intervalMin} /></Field>
          <Field label="Início do atendimento"><input aria-label="Horário de início" type="time" className={inputCls} value={startTime} onChange={(e) => setStartTime(e.target.value)} /></Field>
          <Field label="Fim do atendimento"><input aria-label="Horário de fim" type="time" className={inputCls} value={endTime} onChange={(e) => setEndTime(e.target.value)} /></Field>
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-[var(--text)]">Dias de atendimento</span>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS_SHORT.map((d, i) => (
              <button key={d} type="button" aria-pressed={workDays.includes(i)} onClick={() => toggleDay(i)} className={`min-h-10 w-11 rounded-[var(--radius)] text-sm font-semibold ${workDays.includes(i) ? "bg-[var(--accent)] text-[var(--accent-text)]" : "bg-[var(--surface-alt)] text-[var(--dim)]"}`}>
                {d}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section aria-label="Dados para recebimento" className="space-y-4 border-t border-[var(--border)] pt-5">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">Dados para recebimento (pagamento direto a você)</h3>
        <p className="text-sm text-[var(--dim)]">O cliente paga a consulta direto para você. A JurisAgenda nunca recebe esse valor. Para o cliente, a chave aparece mascarada.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo da chave Pix">
            <select aria-label="Tipo da chave Pix" className={inputCls} value={pixKeyType} onChange={(e) => setPixKeyType(e.target.value)}>
              <option value="cpf">CPF</option>
              <option value="cnpj">CNPJ</option>
              <option value="email">E-mail</option>
              <option value="telefone">Telefone</option>
              <option value="aleatoria">Chave aleatória</option>
            </select>
          </Field>
          <Field label="Chave Pix"><input aria-label="Chave Pix" className={inputCls} value={pixKey} onChange={(e) => setPixKey(e.target.value)} {...FIELDS.updateLawyerSettings.pixKey} /></Field>
          <Field label="Titular da conta"><input aria-label="Titular da conta" className={inputCls} value={pixHolder} onChange={(e) => setPixHolder(e.target.value)} {...FIELDS.updateLawyerSettings.pixHolder} /></Field>
          <Field label="Banco (opcional)"><input aria-label="Banco" className={inputCls} value={bankName} onChange={(e) => setBankName(e.target.value)} {...FIELDS.updateLawyerSettings.bankName} /></Field>
          <Field label="Agência (opcional)"><input aria-label="Agência" className={inputCls} value={bankAgency} onChange={(e) => setBankAgency(e.target.value)} {...FIELDS.updateLawyerSettings.bankAgency} /></Field>
          <Field label="Conta (opcional)"><input aria-label="Conta" className={inputCls} value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} {...FIELDS.updateLawyerSettings.bankAccount} /></Field>
        </div>
      </section>

      {error && <p className="flex items-center gap-2 text-sm text-[var(--danger)]"><XCircle size={16} /> {error}</p>}
      {saved && <p className="flex items-center gap-2 text-sm text-[var(--ok)]"><CheckCircle2 size={16} /> Configurações salvas.</p>}
      <button type="submit" className={btnPrimary} disabled={save.isPending}>
        {save.isPending ? "Salvando…" : "Salvar configurações"}
      </button>
    </form>
  );
}

function SubscriptionTab({ lawyer, token }: { lawyer: Lawyer; token: string }) {
  const queryClient = useQueryClient();
  const [showContract, setShowContract] = useState(false);
  const [agree, setAgree] = useState(false);
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["lawyer-panel", lawyer.id] });
    void queryClient.invalidateQueries({ queryKey: ["matrix"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };
  const choose = useMutation({ mutationFn: (plan: "mensal" | "semestral") => api.choosePlan({ lawyerId: lawyer.id, token, plan }), onSuccess: invalidate });
  const regularize = useMutation({ mutationFn: () => api.regularizeSubscription({ lawyerId: lawyer.id, token }), onSuccess: invalidate });
  const sign = useMutation({
    mutationFn: () => api.signContract({ lawyerId: lawyer.id, token }),
    onSuccess: () => {
      setShowContract(false);
      invalidate();
    },
  });

  const planPrice = lawyer.plan === "semestral" ? 53946 : 9990;

  return (
    <div className="mt-5 space-y-5">
      <section aria-label="Seu plano" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">Sua assinatura</h3>
          <SubBadge status={lawyer.status} daysOverdue={lawyer.daysOverdue} trialDay={lawyer.trialDay} />
        </div>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Plano atual</dt><dd className="font-medium text-[var(--text)]">{lawyer.plan === "semestral" ? "Semestral" : "Mensal"} · {fmtBRL(planPrice)}{lawyer.plan === "semestral" ? " / semestre" : " / mês"}</dd></div>
          {lawyer.status === "teste" && lawyer.trialEndDate && (
            <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Teste grátis termina em</dt><dd className="font-medium text-[var(--text)]">{fmtDateShort(lawyer.trialEndDate)}</dd></div>
          )}
          {lawyer.dueDate && lawyer.status !== "teste" && (
            <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Próximo vencimento</dt><dd className="font-medium text-[var(--text)]">{fmtDateShort(lawyer.dueDate)}</dd></div>
          )}
          {lawyer.daysOverdue > 0 && (
            <div className="flex justify-between gap-3"><dt className="text-[var(--danger)]">Dias de atraso</dt><dd className="font-medium text-[var(--danger)]">{lawyer.daysOverdue} (suspensão automática aos 10)</dd></div>
          )}
        </dl>
        {(lawyer.status === "inadimplente" || lawyer.status === "suspensa") && (
          <button type="button" className={`${btnPrimary} mt-4`} disabled={regularize.isPending} onClick={() => regularize.mutate()}>
            {regularize.isPending ? "Regularizando…" : "Regularizar pagamento e reativar"}
          </button>
        )}
        <p className="mt-3 text-xs text-[var(--dim)]">
          Avisos automáticos: no vencimento, aos 3 e aos 7 dias de atraso. Aos 10 dias, suspensão automática — sem cancelar as consultas já marcadas. O recibo da assinatura é emitido pela JurisAgenda; o recibo das consultas é emitido por você.
        </p>
      </section>

      <section aria-label="Trocar de plano" className="grid gap-3 sm:grid-cols-2">
        <article className={`rounded-[var(--radius)] border p-4 ${lawyer.plan === "mensal" ? "border-[var(--gold)] bg-[var(--gold-soft)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
          <h4 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">Mensal</h4>
          <p className="mt-1 font-[family-name:var(--font-display)] text-3xl font-bold text-[var(--text)]">{fmtBRL(9990)}<span className="text-base font-normal text-[var(--dim)]">/mês</span></p>
          <p className="mt-1 text-sm text-[var(--dim)]">Sem fidelidade. Cancele quando quiser.</p>
          <button type="button" className={`${lawyer.plan === "mensal" ? btnGhost : btnPrimary} mt-3 w-full`} disabled={lawyer.plan === "mensal" || choose.isPending} onClick={() => choose.mutate("mensal")}>
            {lawyer.plan === "mensal" ? "Plano atual" : "Mudar para mensal"}
          </button>
        </article>
        <article className={`rounded-[var(--radius)] border p-4 ${lawyer.plan === "semestral" ? "border-[var(--gold)] bg-[var(--gold-soft)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
          <h4 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">Semestral <span className="ml-1 rounded-full bg-[var(--ok-soft)] px-2 py-0.5 text-xs font-bold text-[var(--ok)]">−10%</span></h4>
          <p className="mt-1 font-[family-name:var(--font-display)] text-3xl font-bold text-[var(--text)]">{fmtBRL(53946)}<span className="text-base font-normal text-[var(--dim)]">/semestre</span></p>
          <p className="mt-1 text-sm text-[var(--dim)]">Equivale a {fmtBRL(8991)}/mês — economia de {fmtBRL(5994)} no semestre.</p>
          <button type="button" className={`${lawyer.plan === "semestral" ? btnGhost : btnPrimary} mt-3 w-full`} disabled={lawyer.plan === "semestral" || choose.isPending} onClick={() => choose.mutate("semestral")}>
            {lawyer.plan === "semestral" ? "Plano atual" : "Mudar para semestral"}
          </button>
        </article>
      </section>
      <p className="text-xs text-[var(--dim)]">Novos assinantes têm 7 dias de teste grátis, com acesso completo, antes da primeira cobrança.</p>

      <section aria-label="Contrato" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <h3 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">
          <FileSignature size={19} className="text-[var(--gold)]" /> Contrato JurisAgenda (OAB)
        </h3>
        {lawyer.contractSignedAt ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-[var(--ok)]">
            <CheckCircle2 size={16} /> Contrato assinado em {fmtDateShort(lawyer.contractSignedAt.slice(0, 10))} · {lawyer.contractVersion}
          </p>
        ) : (
          <p className="mt-2 text-sm text-[var(--dim)]">Contrato ainda não assinado. Sem a assinatura, o perfil não é ativado para receber agendamentos.</p>
        )}
        <button type="button" className={`${btnGhost} mt-3`} onClick={() => setShowContract(true)}>
          {lawyer.contractSignedAt ? "Ler o contrato" : "Ler e assinar o contrato"}
        </button>
      </section>

      {showContract && (
        <Modal title="Contrato de Prestação de Serviços" onClose={() => setShowContract(false)} wide>
          <pre className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text)]">{CONTRACT_TEXT}</pre>
          {!lawyer.contractSignedAt && (
            <>
              <label className="mt-4 flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" aria-label="Concordar com o contrato" />
                <span className="text-sm text-[var(--text)]">
                  Li e concordo com o Contrato de Prestação de Serviços da JurisAgenda, incluindo a responsabilidade pelo valor da consulta que eu cadastrar e a suspensão automática após 10 dias de atraso.
                </span>
              </label>
              <button type="button" className={`${btnPrimary} mt-4 w-full`} disabled={!agree || sign.isPending} onClick={() => sign.mutate()}>
                {sign.isPending ? "Assinando…" : "Assinar digitalmente"}
              </button>
              <p className="mt-2 text-xs text-[var(--dim)]">A assinatura é registrada com data, hora e versão do contrato.</p>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
