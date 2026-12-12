import { useState } from "react";
import { Building2, Scale, ShieldCheck, UserRound } from "lucide-react";
import { SafeAreaTopScrim, setFailureNoticeText } from "@hatch/space-sdk/client";
import { ClientView } from "./ClientView";
import { LawyerView } from "./LawyerView";
import { MatrixView } from "./MatrixView";
import { Modal } from "./components";
import { LGPD_TEXT } from "./lib";

setFailureNoticeText((_error, message) => `Algo não saiu como esperado: ${message}. Tente novamente.`);

type Perspective = "cliente" | "advogado" | "matriz";

export function App() {
  const [perspective, setPerspective] = useState<Perspective>("cliente");
  const [showLgpd, setShowLgpd] = useState(false);

  const tabs: { id: Perspective; label: string; icon: typeof UserRound; hint: string }[] = [
    { id: "cliente", label: "Cliente", icon: UserRound, hint: "Agenda e paga a consulta" },
    { id: "advogado", label: "Advogado", icon: Scale, hint: "Painel do assinante" },
    { id: "matriz", label: "Matriz", icon: Building2, hint: "Dono do produto" },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      <div className="mx-auto w-full max-w-4xl px-4 pb-10">
        <div className="mt-3 rounded-[var(--radius)] border border-[var(--gold)] bg-[var(--gold-soft)] px-3 py-2 text-center text-xs font-semibold text-[var(--text)]">
          Modelo de demonstração para testes — todos os advogados, clientes, valores e consultas exibidos são fictícios.
        </div>

        <header className="pt-5">
          <p className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-[var(--text)]">
            Juris<span className="text-[var(--gold)]">Agenda</span>
          </p>
          <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--dim)]">
            Consultoria jurídica inteligente
          </p>
        </header>

        <nav className="mt-5 grid grid-cols-3 gap-2" aria-label="Escolha a perspectiva para testar">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={perspective === t.id}
              onClick={() => setPerspective(t.id)}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-[var(--radius)] border px-2 py-2 ${
                perspective === t.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <t.icon size={17} /> {t.label}
              </span>
              <span className={`text-[11px] ${perspective === t.id ? "opacity-80" : "text-[var(--dim)]"}`}>{t.hint}</span>
            </button>
          ))}
        </nav>

        <main className="mt-6">
          {perspective === "cliente" && <ClientView />}
          {perspective === "advogado" && <LawyerView />}
          {perspective === "matriz" && <MatrixView />}
        </main>

        <footer className="mt-12 border-t border-[var(--border)] pt-4 text-center">
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-[var(--dim)] underline"
            onClick={() => setShowLgpd(true)}
          >
            <ShieldCheck size={15} /> Termo de Consentimento e Privacidade (LGPD)
          </button>
          <p className="mt-1 text-xs text-[var(--dim)]">
            Assinatura para advogados: mensal {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(99.9)} ou semestral{" "}
            {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(539.46)} (10% de desconto), com 7 dias de teste grátis.
          </p>
        </footer>
      </div>

      {showLgpd && (
        <Modal title="Termo de Consentimento — LGPD" onClose={() => setShowLgpd(false)} wide>
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text)]">{LGPD_TEXT}</pre>
        </Modal>
      )}
    </div>
  );
}
