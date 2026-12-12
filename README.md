# JurisAgenda

Aplicativo de agendamento para escritórios de advocacia. Clientes agendam e pagam consultas jurídicas online; advogados gerenciam agenda, horários, especialidades, valores e recebimentos em um painel próprio.

## O que o app faz

- Página de agendamento para clientes, com escolha de advogado, especialidade, data e horário.
- Conta do cliente com login próprio, histórico de consultas, cancelamento e recibos.
- Painel do advogado com agenda, configurações de horários e duração, valor da consulta e chave Pix para recebimento.
- Painel de gestão de assinantes do escritório.
- Senhas guardadas com hash PBKDF2 e sessões com token opaco.

## Estrutura

- `client/` — interface em React e TypeScript (visão do cliente, do advogado e de gestão).
- `server/` — ações do servidor e esquema do banco de dados.
- `drizzle/` — migrações SQL do banco.

Os dados de demonstração incluídos no código (advogados, e-mails, telefones e chaves Pix de exemplo) são fictícios.

## Aviso

Projeto em desenvolvimento. O nome JurisAgenda está em revisão por possível conflito de marca.
