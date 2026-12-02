# Integração MEDKON → MEDKON FINANCE (contrato v1.1)

## Endpoint
`POST /api/public/medkon-sync` — `Authorization: Bearer <MEDKON_SYNC_SECRET>` (comparação em tempo constante).

## Payload
Campos v1 (inalterados): externalId (`medkon:sale:{order_id}` | `medkon:refund:{order_id}`), orderNo, kind, amountCents (negativo no estorno), date (data real AAAA-MM-DD), description, sublabel, category, accountLabel, status (`posted`|`pending`).
Opcionais v1.1: `settled` (boolean, padrão **false**) — recebimento efetivamente confirmado (Pix/dinheiro confirmados, cartão liquidado); `paymentMethod` (`pix|cash|credit_card|debit_card|other`).
Emissor v1 que não envia `settled` continua funcionando: os lançamentos são gravados, mas **não alteram saldo** até a homologação.

## Respostas
| Situação | HTTP | Corpo |
|---|---|---|
| Novo lançamento | 201 | `{ok:true, transactionId, balanceApplied, pendingAccount}` |
| Reenvio equivalente | 200 | `{ok:true, duplicate:true, transactionId}` |
| Mesmo externalId com dados diferentes | 409 | `{ok:false, error:"Conflict", transactionId}` (original preservado, ocorrência registrada) |
| Estorno sem venda / acima da venda | 422 | `{ok:false, error:"sale_not_found"|"refund_exceeds_sale"}` — manter na fila e reenviar |
| Segredo inválido | 401 | — |
| Payload inválido | 400 | — |
Compatibilidade: o emissor atual trata 409 como confirmação; o 200 de reenvio também é sucesso. Conflitos ficam visíveis no monitor.

## Saldo (fonte oficial)
Estratégia B: saldo armazenado em `talvo_accounts.balance`, alterado apenas pela função transacional `medkon_ingest` (lançamento + saldo + auditoria na mesma transação, com lock por externalId).
Entra no caixa somente se `settled=true` **e** `status=posted` **e** a conta foi identificada de forma única. Estorno só tira do caixa se a venda original entrou; caso contrário é cancelamento de recebível. `balance_applied` impede aplicação dupla. Saldos históricos não foram alterados.

## Conta
Correspondência única (sem diferenciar maiúsculas/espaços) pelo nome em `accountLabel`. Ausente/ambígua → lançamento sem conta, `integration_issue`, sem efeito no saldo. Contas nunca são criadas automaticamente.

## Implantação / rollback
Implantação: definir `MEDKON_WORKSPACE_ID`, publicar após homologação conjunta; MEDKON passa a enviar `settled`/`paymentMethod`.
Rollback: republicar a versão anterior do app; as colunas novas e a tabela `talvo_integration_events` são aditivas e podem permanecer.
