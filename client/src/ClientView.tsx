import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
ArrowLeft,
ArrowRight,
BadgeCheck,
CalendarDays,
Check,
Clock,
CreditCard,
KeyRound,
Landmark,
LogIn,
LogOut,
QrCode,
ReceiptText,
ShieldCheck,
Star,
UserRound,
XCircle,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiRequest, type ApiResponse } from "./api";
import {
AttachmentPicker,
Field,
Modal,
StatusBadge,
btnGhost,
btnPrimary,
inputCls,
} from "./components";
import {
LGPD_TEXT,
METHOD_LABEL,
PAYMENT_LABEL,
addDays,
dayNum,
fmtBRL,
fmtDate,
fmtDateShort,
monthShort,
todayStr,
weekdayShort,
type AttachmentInput,
type ClientProfile,
type Lawyer,
} from "./lib";
const FIELDS = actionFields<typeof Actions>();

type CreateArgs = ApiRequest<typeof api, "createAppointment">;

const STEPS = ["Especialidade", "Advogado", "Data e horário", "Seus dados", "Pagamento", "Confirmação"];

type ReceiptData = ApiResponse<typeof api, "getReceipt">["receipt"];

function downloadReceipt(r: ReceiptData) {
  const text = [
    `RECIBO DE CONSULTA JURÍDICA Nº ${String(r.number).padStart(4, "0")}`,
    ``,
    `Recebi de ${r.clientName}${r.clientCpf ? `, CPF ${r.clientCpf}` : ""}, o valor de ${fmtBRL(r.priceCents)}, referente à consulta jurídica de ${r.specialty} realizada em ${fmtDate(r.date)} às ${r.time} (${r.durationMin} minutos), paga via ${METHOD_LABEL[r.paymentMethod] ?? r.paymentMethod}.`,
    ``,
    `${r.lawyerCity}, ${fmtDateShort(new Date(r.issuedAt).toISOString().slice(0, 10))}.`,
    ``,
    `${r.lawyerName}`,
    `OAB ${r.lawyerOab}/${r.lawyerUf}`,
    ``,
    `Recibo emitido pelo advogado após a conclusão da consulta. A JurisAgenda não emite recibos de consultas.`,
  ].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `recibo-${String(r.number).padStart(4, "0")}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function ClientView() {
  const queryClient = useQueryClient();
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => api.getCatalog({}) });

  const [step, setStep] = useState(0);
  const [specialty, setSpecialty] = useState<string | null>(null);
  const [lawyer, setLawyer] = useState<Lawyer | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientCpf, setClientCpf] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [addrZip, setAddrZip] = useState("");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrNumber, setAddrNumber] = useState("");
  const [addrComplement, setAddrComplement] = useState("");
  const [addrDistrict, setAddrDistrict] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrUf, setAddrUf] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [caseDescription, setCaseDescription] = useState("");
  const [documents, setDocuments] = useState<AttachmentInput[]>([]);
  const [lgpd, setLgpd] = useState(false);
  const [showLgpd, setShowLgpd] = useState(false);
  const [method, setMethod] = useState<"pix" | "cartao" | "boleto">("pix");
  const [receipt, setReceipt] = useState<AttachmentInput[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<number | null>(null);

  // Sessão do cliente: id da conta + token opaco devolvido no login/cadastro.
  // Só com o token o servidor devolve dados da conta; o id sozinho não basta.
  const [session, setSessionState] = useState<{ id: number; token: string } | null>(() => {
    try {
      const raw = window.localStorage.getItem("jurisagenda-client-session");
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
  const account = useQuery({
    queryKey: ["client-account", session?.id],
    queryFn: () => api.getClientAccount({ clientId: session!.id, token: session!.token }),
    enabled: session != null,
  });
  const client: ClientProfile | null = account.data?.client ?? null;

  // Token antigo/inválido (ex.: senha redefinida): encerra a sessão local.
  useEffect(() => {
    if (account.error) setSession(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.error]);

  function setSession(next: { id: number; token: string } | null) {
    setSessionState(next);
    try {
      if (next == null) window.localStorage.removeItem("jurisagenda-client-session");
      else window.localStorage.setItem("jurisagenda-client-session", JSON.stringify(next));
    } catch {
      /* armazenamento indisponível: a sessão vale só nesta visita */
    }
  }

  // Ao entrar na conta, preenche o formulário de identificação com o cadastro.
  useEffect(() => {
    if (!client) return;
    setClientName(client.name);
    setClientEmail(client.email);
    setClientPhone(client.phone);
    setClientCpf(client.cpf);
    setBirthDate(client.birthDate);
    setAddrZip(client.addressZip);
    setAddrStreet(client.addressStreet);
    setAddrNumber(client.addressNumber);
    setAddrComplement(client.addressComplement);
    setAddrDistrict(client.addressDistrict);
    setAddrCity(client.addressCity);
    setAddrUf(client.addressUf);
  }, [client]);

  const [accountMode, setAccountMode] = useState<"criar" | "entrar">("criar");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const doLogin = useMutation({
    mutationFn: () => api.clientLogin({ email: loginEmail, password: loginPassword }),
    onSuccess: (res) => {
      setLoginError(null);
      setSession({ id: res.client.id, token: res.token });
      void queryClient.invalidateQueries({ queryKey: ["client-appts"] });
    },
    onError: (e) => setLoginError(e instanceof Error ? e.message : "Não foi possível entrar."),
  });

  const doRegister = useMutation({
    mutationFn: () =>
      api.registerClient({
        name: clientName,
        email: clientEmail,
        password,
        cpf: clientCpf,
        birthDate,
        phone: clientPhone,
        addressZip: addrZip,
        addressStreet: addrStreet,
        addressNumber: addrNumber,
        addressComplement: addrComplement,
        addressDistrict: addrDistrict,
        addressCity: addrCity,
        addressUf: addrUf,
      }),
    onSuccess: (res) => {
      setSession({ id: res.client.id, token: res.token });
      setFormError(null);
      setStep(4);
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Não foi possível criar a conta. Confira os dados."),
  });

  const myAppts = useQuery({
    queryKey: ["client-appts", session?.id],
    queryFn: () => api.listClientAppointments({ clientId: session!.id, token: session!.token }),
    enabled: session != null,
  });

  const [receiptError, setReceiptError] = useState<string | null>(null);
  const fetchReceipt = useMutation({
    mutationFn: (id: number) => api.getReceipt({ appointmentId: id, token: session!.token }),
    onSuccess: (res) => {
      setReceiptError(null);
      downloadReceipt(res.receipt);
    },
    onError: (e) => setReceiptError(e instanceof Error ? e.message : "Recibo indisponível."),
  });

  const slots = useQuery({
    queryKey: ["slots", lawyer?.id, date],
    queryFn: () => api.getSlots({ lawyerId: lawyer!.id, date: date! }),
    enabled: lawyer != null && date != null,
  });

  const create = useMutation({
    mutationFn: (args: CreateArgs) => api.createAppointment(args),
    onSuccess: (res) => {
      setCreatedId(res.id);
      setStep(5);
      void queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Não foi possível concluir o agendamento."),
  });

  const cancel = useMutation({
    mutationFn: (id: number) => api.cancelAppointment({ id, token: session!.token }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["client-appts"] });
      void queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });

  const days = useMemo(() => {
    const t = todayStr();
    return Array.from({ length: 14 }, (_, i) => addDays(t, i));
  }, []);

  const lawyersForSpecialty = useMemo(() => {
    if (!catalog.data || !specialty) return [];
    return catalog.data.lawyers.filter((l) => l.specialties.includes(specialty));
  }, [catalog.data, specialty]);

  function resetFlow() {
    setStep(0);
    setSpecialty(null);
    setLawyer(null);
    setDate(null);
    setTime(null);
    setDocuments([]);
    setReceipt([]);
    setLgpd(false);
    setCreatedId(null);
    setFormError(null);
    setCaseDescription("");
  }

  function submitBooking() {
    if (!lawyer || !specialty || !date || !time) return;
    setFormError(null);
    create.mutate({
      lawyerId: lawyer.id,
      clientId: client?.id ?? null,
      specialty,
      date,
      time,
      clientName,
      clientEmail,
      clientPhone,
      clientCpf,
      caseDescription,
      paymentMethod: method,
      lgpdAccepted: true,
      attachments: [...documents, ...receipt],
    });
  }

  if (catalog.isPending) return <p className="py-10 text-center text-[var(--dim)]">Carregando advogados…</p>;
  if (catalog.error || !catalog.data)
    return <p className="py-10 text-center text-[var(--danger)]">Não foi possível carregar os advogados. Tente recarregar a página.</p>;

  return (
    <div>
      <p className="font-[family-name:var(--font-display)] text-2xl font-semibold leading-snug text-[var(--text)]">
        Encontre o advogado ideal para o seu caso
      </p>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Agende sua consulta em poucos passos. Consulta de {lawyer?.durationMin ?? 50} minutos, cancelamento grátis até 24h antes, e o pagamento vai direto ao advogado.
      </p>

      {/* Indicador de etapas */}
      <ol className="mt-5 flex flex-wrap gap-1.5" aria-label="Etapas do agendamento">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              i === step
                ? "bg-[var(--accent)] text-[var(--accent-text)]"
                : i < step
                  ? "bg-[var(--ok-soft)] text-[var(--ok)]"
                  : "bg-[var(--surface-alt)] text-[var(--dim)]"
            }`}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      <div className="mt-5">
        {step === 0 && (
          <section aria-label="Escolha a especialidade">
            <h2 className="mb-3 text-base font-semibold text-[var(--text)]">Qual é a área do seu caso?</h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {catalog.data.specialties.map((s) => {
                const count = catalog.data.lawyers.filter((l) => l.specialties.includes(s.name)).length;
                if (count === 0) {
                  return (
                    <div
                      key={s.name}
                      className="flex min-h-14 items-center justify-between gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3 opacity-70"
                    >
                      <span>
                        <span className="block font-medium text-[var(--text)]">{s.name}</span>
                        <span className="block text-xs text-[var(--dim)]">Nenhum advogado disponível no momento</span>
                      </span>
                    </div>
                  );
                }
                return (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => {
                      setSpecialty(s.name);
                      setLawyer(null);
                      setStep(1);
                    }}
                    className="flex min-h-14 items-center justify-between gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
                  >
                    <span>
                      <span className="block font-medium text-[var(--text)]">{s.name}</span>
                      <span className="block text-xs text-[var(--dim)]">
                        {count} advogado(s) · consulta a partir de {fmtBRL(s.suggestedPriceCents)}
                      </span>
                    </span>
                    <ArrowRight size={18} className="shrink-0 text-[var(--gold)]" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 1 && specialty && (
          <section aria-label="Escolha o advogado">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text)]">Advogados de {specialty}</h2>
              <button type="button" className={`${btnGhost} min-h-9 px-3 py-1 text-xs`} onClick={() => setStep(0)}>
                <ArrowLeft size={14} /> Especialidade
              </button>
            </div>
            {lawyersForSpecialty.length === 0 && (
              <p className="rounded-[var(--radius)] bg-[var(--surface-alt)] p-4 text-sm text-[var(--dim)]">
                Nenhum advogado ativo nesta especialidade no momento.
              </p>
            )}
            <div className="space-y-3">
              {lawyersForSpecialty.map((l) => (
                <article
                  key={l.id}
                  className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--text)]">{l.name}</h3>
                      <p className="text-xs text-[var(--dim)]">
                        OAB {l.oab}/{l.uf} · {l.city} · {l.modality === "ambos" ? "Online e presencial" : l.modality === "online" ? "Online" : "Presencial"}
                      </p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--text)]">
                      <Star size={15} className="text-[var(--gold)]" fill="currentColor" />
                      {l.rating.toFixed(1).replace(".", ",")}
                      <span className="font-normal text-[var(--dim)]">({l.reviewsCount})</span>
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[var(--dim)]">{l.bio}</p>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-sm">
                      <span className="font-[family-name:var(--font-display)] text-xl font-bold text-[var(--text)]">{fmtBRL(l.priceCents)}</span>{" "}
                      <span className="text-[var(--dim)]">/ {l.durationMin} min</span>
                    </p>
                    <button
                      type="button"
                      className={`${btnPrimary} min-h-10 px-4 py-1.5`}
                      onClick={() => {
                        setLawyer(l);
                        setDate(null);
                        setTime(null);
                        setStep(2);
                      }}
                    >
                      Agendar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {step === 2 && lawyer && (
          <section aria-label="Escolha data e horário">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
                <CalendarDays size={18} className="text-[var(--gold)]" /> Data e horário com {lawyer.name}
              </h2>
              <button type="button" className={`${btnGhost} min-h-9 px-3 py-1 text-xs`} onClick={() => setStep(1)}>
                <ArrowLeft size={14} /> Advogados
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Escolha o dia">
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDate(d);
                    setTime(null);
                  }}
                  aria-pressed={date === d}
                  className={`flex min-h-14 w-14 flex-col items-center justify-center rounded-[var(--radius)] border px-1 py-1 ${
                    date === d
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                  }`}
                >
                  <span className="text-[10px] font-semibold uppercase">{weekdayShort(d)}</span>
                  <span className="font-[family-name:var(--font-display)] text-lg font-bold leading-none">{dayNum(d)}</span>
                  <span className="text-[10px]">{monthShort(d)}</span>
                </button>
              ))}
            </div>
            {date && (
              <div className="mt-4">
                <p className="mb-2 flex items-center gap-2 text-sm font-medium text-[var(--text)]">
                  <Clock size={16} className="text-[var(--gold)]" /> Horários de {fmtDateShort(date)} · consulta de {lawyer.durationMin} min
                </p>
                {slots.isPending && <p className="text-sm text-[var(--dim)]">Carregando horários…</p>}
                {slots.data && slots.data.slots.length === 0 && (
                  <p className="rounded-[var(--radius)] bg-[var(--surface-alt)] p-3 text-sm text-[var(--dim)]">
                    O advogado não atende neste dia. Escolha outra data.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {slots.data?.slots.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      disabled={s.state !== "livre"}
                      onClick={() => setTime(s.time)}
                      aria-pressed={time === s.time}
                      className={`min-h-11 rounded-[var(--radius)] border px-4 py-2 text-sm font-semibold ${
                        s.state !== "livre"
                          ? "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--dim)] line-through opacity-60"
                          : time === s.time
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                      }`}
                    >
                      {s.time}
                    </button>
                  ))}
                </div>
                {time && (
                  <button type="button" className={`${btnPrimary} mt-5 w-full sm:w-auto`} onClick={() => setStep(3)}>
                    Continuar <ArrowRight size={16} />
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {step === 3 && lawyer && date && time && (
          <section aria-label="Seus dados">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
                <UserRound size={18} className="text-[var(--gold)]" /> Seus dados
              </h2>
              <button type="button" className={`${btnGhost} min-h-9 px-3 py-1 text-xs`} onClick={() => setStep(2)}>
                <ArrowLeft size={14} /> Horários
              </button>
            </div>
            <p className="mb-4 rounded-[var(--radius)] bg-[var(--surface-alt)] p-3 text-sm text-[var(--text)]">
              {lawyer.name} · {specialty} · {fmtDate(date)} às {time} · {fmtBRL(lawyer.priceCents)}
            </p>
            {client ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-sm text-[var(--text)]">
                <p className="flex items-center gap-2">
                  <BadgeCheck size={17} className="shrink-0 text-[var(--ok)]" />
                  Você está logado como <strong>{client.name}</strong> ({client.email}). Seus dados de identificação vêm do seu cadastro.
                </p>
                <button type="button" className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)]" onClick={() => setSession(null)}>
                  <LogOut size={14} /> Sair da conta
                </button>
              </div>
            ) : (
              <div className="mb-4">
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Sua conta JurisAgenda">
                  <button
                    type="button"
                    aria-pressed={accountMode === "criar"}
                    onClick={() => setAccountMode("criar")}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] border px-3 py-2 text-sm font-semibold ${
                      accountMode === "criar" ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                    }`}
                  >
                    <KeyRound size={16} /> Criar minha conta
                  </button>
                  <button
                    type="button"
                    aria-pressed={accountMode === "entrar"}
                    onClick={() => setAccountMode("entrar")}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] border px-3 py-2 text-sm font-semibold ${
                      accountMode === "entrar" ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                    }`}
                  >
                    <LogIn size={16} /> Já tenho conta
                  </button>
                </div>
                <p className="mt-2 text-xs text-[var(--dim)]">
                  Para agendar, você cria um login e uma senha (o login é o seu e-mail). Com a conta, você volta quando quiser para ver suas consultas em "Minhas consultas", cancelar e baixar recibos.
                </p>
              </div>
            )}

            {!client && accountMode === "entrar" ? (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!loginEmail.trim() || !loginPassword) {
                    setLoginError("Digite seu e-mail e sua senha.");
                    return;
                  }
                  setLoginError(null);
                  doLogin.mutate();
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="E-mail (seu login) *">
                    <input aria-label="E-mail de login" type="email" className={inputCls} value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} {...FIELDS.clientLogin.email} />
                  </Field>
                  <Field label="Senha *">
                    <input aria-label="Senha de login" type="password" className={inputCls} value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} {...FIELDS.clientLogin.password} />
                  </Field>
                </div>
                {loginError && <p className="text-sm text-[var(--danger)]">{loginError}</p>}
                <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} disabled={doLogin.isPending}>
                  {doLogin.isPending ? "Entrando…" : "Entrar e continuar o agendamento"} <LogIn size={16} />
                </button>
                <p className="text-xs text-[var(--dim)]">Ao entrar, seus dados de identificação do cadastro preenchem o agendamento automaticamente.</p>
              </form>
            ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!lgpd) {
                  setFormError("É necessário aceitar o Termo de Consentimento LGPD para continuar.");
                  return;
                }
                if (client) {
                  setFormError(null);
                  setStep(4);
                  return;
                }
                if (
                  !clientName.trim() || !clientCpf.trim() || !birthDate || !clientPhone.trim() || !clientEmail.trim() ||
                  !addrZip.trim() || !addrStreet.trim() || !addrNumber.trim() || !addrDistrict.trim() || !addrCity.trim() ||
                  addrUf.trim().length !== 2
                ) {
                  setFormError("Preencha todos os dados de identificação: nome completo, CPF, data de nascimento, WhatsApp, e-mail e endereço completo.");
                  return;
                }
                if (password.length < 6) {
                  setFormError("Crie uma senha com pelo menos 6 caracteres.");
                  return;
                }
                if (password !== passwordConfirm) {
                  setFormError("A confirmação da senha não confere. Digite a mesma senha nos dois campos.");
                  return;
                }
                setFormError(null);
                doRegister.mutate();
              }}
            >
              {client ? (
                <dl className="grid gap-x-6 gap-y-1.5 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm sm:grid-cols-2">
                  <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Nome completo</dt><dd className="text-right font-medium text-[var(--text)]">{client.name}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">CPF</dt><dd className="text-right font-medium text-[var(--text)]">{client.cpf}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Data de nascimento</dt><dd className="text-right font-medium text-[var(--text)]">{client.birthDate ? fmtDateShort(client.birthDate) : "—"}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">WhatsApp</dt><dd className="text-right font-medium text-[var(--text)]">{client.phone}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">E-mail</dt><dd className="text-right font-medium text-[var(--text)]">{client.email}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Endereço</dt><dd className="text-right font-medium text-[var(--text)]">{[`${client.addressStreet}, ${client.addressNumber}`, client.addressComplement, client.addressDistrict, `${client.addressCity}/${client.addressUf}`, `CEP ${client.addressZip}`].filter(Boolean).join(" · ")}</dd></div>
                </dl>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nome completo *">
                      <input aria-label="Nome completo" className={inputCls} value={clientName} onChange={(e) => setClientName(e.target.value)} {...FIELDS.registerClient.name} />
                    </Field>
                    <Field label="CPF *">
                      <input aria-label="CPF" className={inputCls} value={clientCpf} onChange={(e) => setClientCpf(e.target.value)} {...FIELDS.registerClient.cpf} placeholder="000.000.000-00" />
                    </Field>
                    <Field label="Data de nascimento *">
                      <input aria-label="Data de nascimento" type="date" className={inputCls} value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
                    </Field>
                    <Field label="WhatsApp *">
                      <input aria-label="WhatsApp" className={inputCls} value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} {...FIELDS.registerClient.phone} placeholder="(14) 98801-0000" />
                    </Field>
                    <Field label="E-mail (será o seu login) *">
                      <input aria-label="E-mail" type="email" className={inputCls} value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} {...FIELDS.registerClient.email} />
                    </Field>
                  </div>
                  <fieldset className="space-y-3">
                    <legend className="text-sm font-medium text-[var(--text)]">Endereço completo *</legend>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="CEP *">
                        <input aria-label="CEP" className={inputCls} value={addrZip} onChange={(e) => setAddrZip(e.target.value)} {...FIELDS.registerClient.addressZip} placeholder="17012-000" />
                      </Field>
                      <Field label="Rua / avenida *">
                        <input aria-label="Rua ou avenida" className={inputCls} value={addrStreet} onChange={(e) => setAddrStreet(e.target.value)} {...FIELDS.registerClient.addressStreet} />
                      </Field>
                      <Field label="Número *">
                        <input aria-label="Número do endereço" className={inputCls} value={addrNumber} onChange={(e) => setAddrNumber(e.target.value)} {...FIELDS.registerClient.addressNumber} />
                      </Field>
                      <Field label="Complemento">
                        <input aria-label="Complemento do endereço" className={inputCls} value={addrComplement} onChange={(e) => setAddrComplement(e.target.value)} {...FIELDS.registerClient.addressComplement} placeholder="Apto, bloco, sala…" />
                      </Field>
                      <Field label="Bairro *">
                        <input aria-label="Bairro" className={inputCls} value={addrDistrict} onChange={(e) => setAddrDistrict(e.target.value)} {...FIELDS.registerClient.addressDistrict} />
                      </Field>
                      <Field label="Cidade *">
                        <input aria-label="Cidade" className={inputCls} value={addrCity} onChange={(e) => setAddrCity(e.target.value)} {...FIELDS.registerClient.addressCity} />
                      </Field>
                      <Field label="UF *">
                        <input aria-label="UF do endereço" className={inputCls} value={addrUf} onChange={(e) => setAddrUf(e.target.value)} {...FIELDS.registerClient.addressUf} placeholder="SP" />
                      </Field>
                    </div>
                  </fieldset>
                  <div className="grid gap-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2">
                    <Field label="Crie uma senha *">
                      <input aria-label="Crie uma senha" type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} {...FIELDS.registerClient.password} placeholder="Mínimo de 6 caracteres" />
                    </Field>
                    <Field label="Confirme a senha *">
                      <input aria-label="Confirme a senha" type="password" className={inputCls} value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} />
                    </Field>
                    <p className="text-xs text-[var(--dim)] sm:col-span-2">
                      A senha fica guardada de forma criptografada e nunca aparece para o advogado. O advogado vê apenas os seus dados de identificação acima.
                    </p>
                  </div>
                </>
              )}
              <Field label="Descreva resumidamente o seu caso">
                <textarea aria-label="Descrição do caso" className={`${inputCls} min-h-24`} value={caseDescription} onChange={(e) => setCaseDescription(e.target.value)} {...FIELDS.createAppointment.caseDescription} />
              </Field>
              <AttachmentPicker
                label="Anexar documentos do caso (opcional)"
                hint="PDF, JPG ou PNG, até 10 MB cada, máximo 5 arquivos. Os documentos são compartilhados apenas com o advogado escolhido."
                kind="documento"
                files={documents}
                onChange={setDocuments}
              />
              <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={lgpd}
                    onChange={(e) => setLgpd(e.target.checked)}
                    className="mt-1 h-5 w-5 shrink-0"
                    aria-label="Aceitar o Termo de Consentimento LGPD"
                  />
                  <span className="text-sm text-[var(--text)]">
                    Li e concordo com o Termo de Consentimento e a Política de Privacidade da JurisAgenda (LGPD). *
                  </span>
                </label>
                <button type="button" className="mt-2 flex items-center gap-1 text-sm font-medium text-[var(--gold)] underline" onClick={() => setShowLgpd(true)}>
                  <ShieldCheck size={15} /> Ler o termo completo
                </button>
                <p className="mt-1 text-xs text-[var(--dim)]">O aceite é registrado com data, hora e versão do termo.</p>
              </div>
              {formError && <p className="text-sm text-[var(--danger)]">{formError}</p>}
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} disabled={doRegister.isPending}>
                {doRegister.isPending ? "Criando sua conta…" : client ? "Avançar para o pagamento" : "Criar conta e avançar para o pagamento"} <ArrowRight size={16} />
              </button>
            </form>
            )}
          </section>
        )}

        {step === 4 && lawyer && date && time && (
          <section aria-label="Pagamento">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text)]">Pagamento da consulta</h2>
              <button type="button" className={`${btnGhost} min-h-9 px-3 py-1 text-xs`} onClick={() => setStep(3)}>
                <ArrowLeft size={14} /> Seus dados
              </button>
            </div>
            <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Advogado</dt><dd className="font-medium text-[var(--text)]">{lawyer.name}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Especialidade</dt><dd className="font-medium text-[var(--text)]">{specialty}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Data e hora</dt><dd className="font-medium text-[var(--text)]">{fmtDateShort(date)} às {time}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-[var(--dim)]">Duração</dt><dd className="font-medium text-[var(--text)]">{lawyer.durationMin} minutos</dd></div>
                <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-2"><dt className="font-medium text-[var(--text)]">Valor da consulta</dt><dd className="font-[family-name:var(--font-display)] text-lg font-bold text-[var(--text)]">{fmtBRL(lawyer.priceCents)}</dd></div>
              </dl>
              <p className="mt-3 rounded-[var(--radius)] bg-[var(--gold-soft)] p-3 text-xs text-[var(--text)]">
                O pagamento vai <strong>direto ao advogado</strong> — a JurisAgenda não recebe nem retém esse valor. Recebedor: <strong>{lawyer.pixHolder}</strong>
                {method === "pix" && <> · Chave Pix: <strong>{lawyer.pixKey}</strong> (mascarada por segurança; a chave completa aparece após a confirmação do agendamento)</>}
                {lawyer.bankName && method !== "pix" && <> · {lawyer.bankName}, ag. {lawyer.bankAgency}, conta {lawyer.bankAccount}</>}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Forma de pagamento">
              {(
                [
                  { id: "pix", label: "Pix", icon: QrCode },
                  { id: "cartao", label: "Cartão", icon: CreditCard },
                  { id: "boleto", label: "Boleto", icon: Landmark },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={method === m.id}
                  onClick={() => setMethod(m.id)}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-[var(--radius)] border px-2 py-2 text-sm font-semibold ${
                    method === m.id
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                  }`}
                >
                  <m.icon size={19} /> {m.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-[var(--dim)]">
              {method === "pix"
                ? "Faça o Pix no app do seu banco para a chave do advogado e anexe o comprovante abaixo."
                : method === "cartao"
                  ? "O pagamento por cartão é combinado diretamente com o advogado; anexe o comprovante, se já tiver pago."
                  : "O boleto é emitido pelo advogado; anexe o comprovante após o pagamento."}
            </p>

            <div className="mt-4">
              <AttachmentPicker
                label="Anexar comprovante de pagamento"
                hint="PDF, JPG ou PNG, até 10 MB. A consulta entra como 'aguardando confirmação' até o advogado confirmar o recebimento."
                kind="comprovante"
                files={receipt}
                onChange={setReceipt}
                maxFiles={2}
              />
            </div>

            {formError && <p className="mt-3 text-sm text-[var(--danger)]">{formError}</p>}
            <button
              type="button"
              className={`${btnPrimary} mt-5 w-full sm:w-auto`}
              disabled={create.isPending}
              onClick={submitBooking}
            >
              {create.isPending ? "Confirmando…" : "Confirmar agendamento"} <Check size={16} />
            </button>
            <p className="mt-2 text-xs text-[var(--dim)]">Cancelamento grátis até 24 horas antes da consulta.</p>
          </section>
        )}

        {step === 5 && lawyer && date && time && (
          <section aria-label="Confirmação" className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 text-center">
            <BadgeCheck size={44} className="mx-auto text-[var(--ok)]" />
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--text)]">Consulta agendada!</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--dim)]">
              {clientName.split(" ")[0]}, sua consulta com <strong className="text-[var(--text)]">{lawyer.name}</strong> ({specialty}) está marcada para{" "}
              <strong className="text-[var(--text)]">{fmtDate(date)} às {time}</strong>, por {fmtBRL(lawyer.priceCents)} via {METHOD_LABEL[method]}.
            </p>
            <p className="mx-auto mt-3 max-w-md rounded-[var(--radius)] bg-[var(--gold-soft)] p-3 text-sm text-[var(--text)]">
              Status: <strong>aguardando confirmação de pagamento</strong>. Assim que o advogado confirmar o recebimento, sua consulta fica confirmada. Você receberá um lembrete 1 hora antes.
            </p>
            {createdId != null && <p className="mt-2 text-xs text-[var(--dim)]">Protocolo nº {createdId} · Termo LGPD aceito e registrado</p>}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" className={btnPrimary} onClick={resetFlow}>
                Agendar outra consulta
              </button>
              <button
                type="button"
                className={btnGhost}
                onClick={() => document.getElementById("minhas-consultas")?.scrollIntoView({ behavior: "smooth" })}
              >
                Ver minhas consultas
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Minhas consultas */}
      <section id="minhas-consultas" aria-label="Minhas consultas" className="mt-10 border-t border-[var(--border)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text)]">
            <UserRound size={18} className="text-[var(--gold)]" /> Minhas consultas
          </h2>
          {client && (
            <button type="button" className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)]" onClick={() => setSession(null)}>
              <LogOut size={14} /> Sair da conta
            </button>
          )}
        </div>
        {!client ? (
          <>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Entre com o login e a senha que você criou no agendamento para ver suas consultas, cancelar e baixar recibos. Ainda não tem conta? Ela é criada na etapa "Seus dados" do agendamento.
            </p>
            <form
              className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
              onSubmit={(e) => {
                e.preventDefault();
                if (!loginEmail.trim() || !loginPassword) {
                  setLoginError("Digite seu e-mail e sua senha.");
                  return;
                }
                setLoginError(null);
                doLogin.mutate();
              }}
            >
              <input
                aria-label="E-mail de login"
                type="email"
                className={inputCls}
                placeholder="seu@email.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                {...FIELDS.clientLogin.email}
              />
              <input
                aria-label="Senha de login"
                type="password"
                className={inputCls}
                placeholder="Sua senha"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                {...FIELDS.clientLogin.password}
              />
              <button type="submit" className={btnPrimary} disabled={doLogin.isPending}>
                <LogIn size={16} /> {doLogin.isPending ? "Entrando…" : "Entrar"}
              </button>
            </form>
            {loginError && <p className="mt-2 text-sm text-[var(--danger)]">{loginError}</p>}
          </>
        ) : (
          <p className="mt-1 text-sm text-[var(--dim)]">
            Olá, <strong className="text-[var(--text)]">{client.name.split(" ")[0]}</strong> — estas são as consultas da sua conta ({client.email}).
          </p>
        )}
        {client && myAppts.isPending && <p className="mt-3 text-sm text-[var(--dim)]">Buscando suas consultas…</p>}
        {client && myAppts.data && myAppts.data.appointments.length === 0 && (
          <p className="mt-3 text-sm text-[var(--dim)]">Você ainda não tem consultas nesta conta.</p>
        )}
        {receiptError && <p className="mt-3 text-sm text-[var(--danger)]">{receiptError}</p>}
        <div className="mt-3 space-y-3">
          {myAppts.data?.appointments.map((a) => (
            <article key={a.id} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium text-[var(--text)]">{a.lawyerName} · {a.specialty}</h3>
                  <p className="text-sm text-[var(--dim)]">
                    {fmtDate(a.date)} às {a.time} · {fmtBRL(a.priceCents)} · {METHOD_LABEL[a.paymentMethod] ?? a.paymentMethod}
                  </p>
                  <p className="text-xs text-[var(--dim)]">{PAYMENT_LABEL[a.paymentStatus] ?? a.paymentStatus}</p>
                  {a.attachments.length > 0 && (
                    <p className="mt-1 text-xs text-[var(--dim)]">
                      Anexos: {a.attachments.map((x) => x.fileName).join(", ")}
                    </p>
                  )}
                </div>
                <StatusBadge status={a.status} />
              </div>
              {(a.status === "agendada" || a.status === "confirmada") && (
                <div className="mt-3">
                  {cancel.data && cancel.variables === a.id ? (
                    <p className={`flex items-start gap-2 text-sm ${cancel.data.ok ? "text-[var(--ok)]" : "text-[var(--danger)]"}`}>
                      {cancel.data.ok ? <Check size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />}
                      {cancel.data.message}
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="min-h-9 rounded-[var(--radius)] border border-[var(--danger)] px-3 py-1 text-sm font-semibold text-[var(--danger)]"
                      disabled={cancel.isPending}
                      onClick={() => cancel.mutate(a.id)}
                    >
                      Cancelar consulta (grátis até 24h antes)
                    </button>
                  )}
                </div>
              )}
              {a.receiptNumber != null && (
                <div className="mt-3">
                  <button
                    type="button"
                    className="flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-[var(--gold)] px-3 py-1 text-sm font-semibold text-[var(--gold)]"
                    disabled={fetchReceipt.isPending}
                    onClick={() => fetchReceipt.mutate(a.id)}
                  >
                    <ReceiptText size={15} /> Baixar recibo nº {String(a.receiptNumber).padStart(4, "0")}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {showLgpd && (
        <Modal title="Termo de Consentimento — LGPD" onClose={() => setShowLgpd(false)} wide>
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text)]">{LGPD_TEXT}</pre>
        </Modal>
      )}
    </div>
  );
}
