import { useRef, useState, type ReactNode } from "react";
import { FileUp, Paperclip, X } from "lucide-react";
import {
fileToAttachment,
type AttachmentInput,
} from "./lib";

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-[var(--surface)] p-5 shadow-xl sm:rounded-2xl ${
          wide ? "sm:max-w-2xl" : "sm:max-w-lg"
        }`}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--text)]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)]"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    confirmada: "bg-[var(--ok-soft)] text-[var(--ok)]",
    concluida: "bg-[var(--surface-alt)] text-[var(--dim)]",
    agendada: "bg-[var(--gold-soft)] text-[var(--gold)]",
    cancelada: "bg-[var(--danger-soft)] text-[var(--danger)]",
    nao_compareceu: "bg-[var(--danger-soft)] text-[var(--danger)]",
  };
  const labels: Record<string, string> = {
    confirmada: "Confirmada",
    concluida: "Concluída",
    agendada: "Agendada",
    cancelada: "Cancelada",
    nao_compareceu: "Não compareceu",
  };
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status] ?? "bg-[var(--surface-alt)] text-[var(--dim)]"}`}
    >
      {labels[status] ?? status}
    </span>
  );
}

export function SubBadge({ status, daysOverdue, trialDay }: { status: string; daysOverdue?: number; trialDay?: number | null }) {
  const styles: Record<string, string> = {
    ativa: "bg-[var(--ok-soft)] text-[var(--ok)]",
    teste: "bg-[var(--gold-soft)] text-[var(--gold)]",
    inadimplente: "bg-[var(--gold-soft)] text-[var(--danger)]",
    suspensa: "bg-[var(--danger-soft)] text-[var(--danger)]",
    cancelada: "bg-[var(--surface-alt)] text-[var(--dim)]",
  };
  const labels: Record<string, string> = {
    ativa: "Ativa",
    teste: trialDay ? `Teste grátis · dia ${trialDay} de 7` : "Em teste grátis",
    inadimplente: daysOverdue ? `Vencida há ${daysOverdue} dia(s)` : "Inadimplente",
    suspensa: "Suspensa",
    cancelada: "Cancelada",
  };
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status] ?? ""}`}
    >
      {labels[status] ?? status}
    </span>
  );
}

const ACCEPTED = ".pdf,.jpg,.jpeg,.png";
const MAX_SIZE = 10 * 1024 * 1024;

export function AttachmentPicker({
  label,
  hint,
  kind,
  files,
  onChange,
  maxFiles = 5,
}: {
  label: string;
  hint: string;
  kind: "documento" | "comprovante";
  files: AttachmentInput[];
  onChange: (files: AttachmentInput[]) => void;
  maxFiles?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePick(list: FileList | null) {
    if (!list) return;
    setError(null);
    const next = [...files];
    for (const file of Array.from(list)) {
      if (next.length >= maxFiles) {
        setError(`Máximo de ${maxFiles} arquivos por consulta.`);
        break;
      }
      const okType = /\.(pdf|jpe?g|png)$/i.test(file.name);
      if (!okType) {
        setError("O arquivo deve ser PDF, JPG ou PNG.");
        continue;
      }
      if (file.size > MAX_SIZE) {
        setError("Cada arquivo deve ter no máximo 10 MB.");
        continue;
      }
      next.push(await fileToAttachment(file, kind));
    }
    onChange(next);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-[var(--text)]">{label}</span>
      <p className="mb-2 text-xs text-[var(--dim)]">{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED}
        multiple
        className="hidden"
        aria-label={label}
        onChange={(e) => void handlePick(e.target.files)}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--accent)]"
      >
        <FileUp size={17} /> Selecionar arquivos
      </button>
      {error && <p className="mt-1 text-xs text-[var(--danger)]">{error}</p>}
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li
              key={`${f.fileName}-${i}`}
              className="flex items-center gap-2 rounded-[var(--radius)] bg-[var(--surface-alt)] px-3 py-2 text-sm"
            >
              <Paperclip size={15} className="shrink-0 text-[var(--dim)]" />
              <span className="min-w-0 flex-1 truncate text-[var(--text)]">{f.fileName}</span>
              <span className="shrink-0 text-xs text-[var(--dim)]">
                {(f.sizeBytes / 1024).toFixed(0)} KB
              </span>
              <button
                type="button"
                aria-label={`Remover ${f.fileName}`}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                className="flex h-8 w-8 shrink-0 items-center justify-center text-[var(--danger)]"
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-[var(--text)]">{label}</span>
      {children}
    </label>
  );
}

export const inputCls =
  "w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] outline-none focus:border-[var(--gold)]";

export const btnPrimary =
  "flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-text)] disabled:opacity-50";

export const btnGhost =
  "flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] disabled:opacity-50";
