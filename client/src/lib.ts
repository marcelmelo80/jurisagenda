import type { ApiResponse } from "./api";
import type { api } from "./api";

export type ClientProfile = ApiResponse<typeof api, "registerClient">["client"];
export type Lawyer = ApiResponse<typeof api, "getCatalog">["lawyers"][number];
export type Appointment = ApiResponse<typeof api, "getLawyerPanel">["appointments"][number];
export type Subscriber = ApiResponse<typeof api, "getMatrix">["subscribers"][number];
export type Slot = { time: string; state: "livre" | "ocupado" | "bloqueado" | "passado" };

export type AttachmentInput = {
  kind: "documento" | "comprovante";
  fileName: string;
  contentType: string;
  sizeBytes: number;
  dataBase64?: string;
};

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function fmtBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function fmtDate(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

export function fmtDateShort(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export function todayStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function weekdayShort(dateStr: string): string {
  return WEEKDAYS_SHORT[new Date(`${dateStr}T12:00:00`).getDay()] ?? "";
}

export function dayNum(dateStr: string): string {
  return String(new Date(`${dateStr}T12:00:00`).getDate());
}

export function monthShort(dateStr: string): string {
  const m = MONTHS[new Date(`${dateStr}T12:00:00`).getMonth()] ?? "";
  return m.slice(0, 3);
}

import { fileToBase64 } from "@hatch/space-sdk/client";

export async function fileToAttachment(
  file: File,
  kind: "documento" | "comprovante",
): Promise<AttachmentInput> {
  const { dataBase64 } = await fileToBase64(file);
  return {
    kind,
    fileName: file.name,
    contentType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    dataBase64,
  };
}

export const STATUS_LABEL: Record<string, string> = {
  agendada: "Agendada",
  confirmada: "Confirmada",
  concluida: "Concluída",
  cancelada: "Cancelada",
  nao_compareceu: "Não compareceu",
};

export const PAYMENT_LABEL: Record<string, string> = {
  aguardando: "Aguardando confirmação",
  confirmado: "Pagamento confirmado",
  recusado: "Pagamento não identificado",
};

export const SUB_STATUS_LABEL: Record<string, string> = {
  ativa: "Ativa",
  teste: "Em teste grátis",
  inadimplente: "Inadimplente",
  suspensa: "Suspensa",
  cancelada: "Cancelada",
};

export const METHOD_LABEL: Record<string, string> = {
  pix: "Pix",
  cartao: "Cartão",
  boleto: "Boleto",
};

export const LGPD_TEXT = `TERMO DE CONSENTIMENTO — LGPD (Lei nº 13.709/2018)
Versão 1.0 — 05/12/2026

1. DADOS COLETADOS
Para criar a sua conta e realizar o seu agendamento, coletamos: nome completo, CPF, data de nascimento, e-mail, telefone/WhatsApp, endereço completo, a descrição do seu caso, os documentos que você anexar e o comprovante de pagamento da consulta. A sua senha é guardada de forma criptografada (hash) e nunca é exibida a ninguém, nem ao advogado.

2. FINALIDADE
Seus dados são usados exclusivamente para: (a) agendar e confirmar a sua consulta; (b) permitir o contato do advogado com você; (c) enviar lembretes do horário marcado; (d) registrar o pagamento feito diretamente ao advogado; (e) dar suporte ao agendamento, quando necessário.

3. COMPARTILHAMENTO
Seus dados e documentos são compartilhados apenas com o advogado que você escolheu. A JurisAgenda acessa os dados somente para suporte técnico, com registro de acesso. Seus dados nunca são vendidos a terceiros.

4. PAGAMENTO DIRETO
O valor da consulta é pago por você diretamente ao advogado (Pix ou conta cadastrada por ele). A JurisAgenda não recebe, não retém e não repassa esse valor, e não emite o recibo da consulta — o recibo é emitido pelo advogado após a conclusão do atendimento.

5. RETENÇÃO
Seus dados e anexos são mantidos enquanto a consulta existir e por até 90 dias após a conclusão ou o cancelamento, salvo obrigação legal de guarda por prazo maior.

6. SEUS DIREITOS
Você pode solicitar, a qualquer momento: acesso aos seus dados, correção, exclusão, portabilidade e revogação deste consentimento. A revogação não cancela automaticamente consultas já realizadas, mas impede novos usos dos seus dados.

7. ENCARREGADO DE DADOS (DPO)
Para exercer seus direitos, contate o encarregado de dados da JurisAgenda pelo canal de suporte da plataforma.

Ao marcar "Li e concordo", você registra seu consentimento livre e informado, com data, hora e versão do termo arquivados pela JurisAgenda.`;

export const CONTRACT_TEXT = `CONTRATO DE PRESTAÇÃO DE SERVIÇOS — JURISAGENDA
Versão 1.0 — 05/12/2026

CLÁUSULA 1ª — DO OBJETO
A JurisAgenda disponibiliza ao advogado ou escritório contratante uma plataforma de agendamento de consultas jurídicas, com agenda online, página de agendamento para clientes e painel de gestão, mediante assinatura mensal de R$ 99,90 ou semestral de R$ 539,46 (10% de desconto), com 7 dias de teste grátis para novos contratantes. O acesso ao painel se dá por login e senha individuais, criados e liberados pela JurisAgenda ao contratante após a confirmação do pagamento da assinatura; a guarda e o sigilo das credenciais são de responsabilidade do contratante.

CLÁUSULA 2ª — DO VALOR DA CONSULTA
O valor da consulta exibido na plataforma é definido exclusivamente pelo advogado ou escritório contratante, ainda que a JurisAgenda apresente um valor sugerido. A responsabilidade pelo valor colocado no app, por sua cobrança e por sua adequação às normas da OAB é integralmente do contratante. A JurisAgenda apenas exibe o valor informado e não se responsabiliza por ele.

CLÁUSULA 3ª — DO PAGAMENTO DIRETO
O valor da consulta é pago pelo cliente diretamente ao contratante, na chave Pix ou conta cadastrada por ele na plataforma. A JurisAgenda não intermedia, não retém, não garante e não repassa valores de consultas.

CLÁUSULA 4ª — DAS RESPONSABILIDADES DO CONTRATANTE
O contratante responde: (a) pela veracidade de nome, OAB, especialidades, biografia, horários e dados de recebimento cadastrados; (b) pela realização e qualidade das consultas agendadas; (c) pela emissão do recibo da consulta após a sua conclusão; (d) pelo tratamento dos dados pessoais de seus clientes conforme a LGPD, na qualidade de controlador desses dados.

CLÁUSULA 5ª — DAS NORMAS DA OAB
O contratante compromete-se a observar o Código de Ética e Disciplina da OAB e o Provimento 205/2021 do Conselho Federal da OAB, abstendo-se de mercantilização da profissão, captação indevida de clientela e publicidade comparativa. O conteúdo do perfil do contratante é de sua exclusiva responsabilidade.

CLÁUSULA 6ª — DA SUSPENSÃO POR ATRASO
Em caso de atraso no pagamento da assinatura, serão enviados avisos no vencimento e aos 3 e 7 dias de atraso. Após 10 (dez) dias de atraso, o sistema será suspenso automaticamente: o acesso ao painel é bloqueado e novos agendamentos são interrompidos, sem cancelamento automático das consultas já marcadas. A conta é reativada automaticamente após a regularização do pagamento. Suspensões superiores a 30 dias podem ensejar o cancelamento da conta, com aviso prévio.

CLÁUSULA 7ª — DO CANCELAMENTO
O contratante pode cancelar a assinatura a qualquer momento, sem multa, mantendo o acesso até o fim do ciclo já pago.

A assinatura digital deste contrato (aceite eletrônico com registro de data, hora e versão) é obrigatória antes da ativação da conta e do início do teste grátis.`;
