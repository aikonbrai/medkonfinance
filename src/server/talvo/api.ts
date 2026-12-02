// Edge Function: talvo-api
// Hardened multi-tenant REST dispatcher for all Talvo CRM financial operations.
// Enforces JWT verification, server-side tenant_id isolation, input validation, and audit logging.
import {
  buildCorsHeaders,
  isValidUuid,
  jsonResponse,
  logWorkspaceActivity,
  requireTenantAuth,
  sanitizeText,
  toInitials,
  toPositiveNumber,
  toSignedNumber,
} from "./core";

export async function handleTalvo_api(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: buildCorsHeaders(req) });
  }

  try {
    const { ctx, errorResponse } = await requireTenantAuth(req);
    if (errorResponse || !ctx) return errorResponse!;

    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));
    const action = sanitizeText(body?.action, 60);
    const ws = ctx.workspaceId;
    const db = ctx.adminClient;

    // 1. Full Workspace State Snapshot
    if (action === "get_snapshot") {
      const [
        workspaceRes,
        membersRes,
        accountsRes,
        cardsRes,
        txRes,
        billsRes,
        invoicesRes,
        payeesRes,
        budgetsRes,
        loansRes,
        peopleRes,
        runsRes,
        tasksRes,
        reportsRes,
        activityRes,
      ] = await Promise.all([
        db.from("talvo_workspaces").select("*").eq("id", ws).single(),
        db.from("talvo_memberships").select("*").eq("workspace_id", ws).order("created_at", { ascending: true }),
        db.from("talvo_accounts").select("*").eq("workspace_id", ws).order("created_at", { ascending: true }),
        db.from("talvo_cards").select("*").eq("workspace_id", ws).order("created_at", { ascending: true }),
        db.from("talvo_transactions").select("*").eq("workspace_id", ws).order("tx_date", { ascending: false }).limit(250),
        db.from("talvo_bills").select("*").eq("workspace_id", ws).order("due_date", { ascending: true }),
        db.from("talvo_invoices").select("*").eq("workspace_id", ws).order("due_date", { ascending: true }),
        db.from("talvo_payees").select("*").eq("workspace_id", ws).order("name", { ascending: true }),
        db.from("talvo_budgets").select("*").eq("workspace_id", ws).order("monthly_limit", { ascending: false }),
        db.from("talvo_loans").select("*").eq("workspace_id", ws).order("created_at", { ascending: true }),
        db.from("talvo_payroll_people").select("*").eq("workspace_id", ws).order("full_name", { ascending: true }),
        db.from("talvo_payroll_runs").select("*").eq("workspace_id", ws).order("pay_date", { ascending: false }),
        db.from("talvo_close_tasks").select("*").eq("workspace_id", ws).order("created_at", { ascending: true }),
        db.from("talvo_saved_reports").select("*").eq("workspace_id", ws).order("created_at", { ascending: false }),
        db.from("talvo_activity_log").select("*").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(25),
      ]);

      return jsonResponse(req, 200, {
        workspace: workspaceRes.data,
        members: membersRes.data ?? [],
        accounts: accountsRes.data ?? [],
        cards: cardsRes.data ?? [],
        transactions: txRes.data ?? [],
        bills: billsRes.data ?? [],
        invoices: invoicesRes.data ?? [],
        payees: payeesRes.data ?? [],
        budgets: budgetsRes.data ?? [],
        loans: loansRes.data ?? [],
        payrollPeople: peopleRes.data ?? [],
        payrollRuns: runsRes.data ?? [],
        closeTasks: tasksRes.data ?? [],
        savedReports: reportsRes.data ?? [],
        activity: activityRes.data ?? [],
      });
    }

    // Enforce write permissions: read-only viewers cannot execute mutations
    if (ctx.role === "viewer") {
      return jsonResponse(req, 403, null, "Seu perfil é somente leitura e não permite alterar dados financeiros.");
    }

    // 2. Accounts & Transfers
    if (action === "create_account") {
      const name = sanitizeText(body.name, 80);
      const institution = sanitizeText(body.institution || "Banco Principal", 80);
      const mask = sanitizeText(body.mask || String(Math.floor(1000 + Math.random() * 9000)), 8);
      const accountType = ["operating", "tax_reserve", "treasury"].includes(body.accountType) ? body.accountType : "operating";
      const balance = toSignedNumber(body.balance) ?? 0;
      const apy = toSignedNumber(body.apy) ?? (accountType === "treasury" ? 10.65 : 0);

      if (name.length < 2) return jsonResponse(req, 400, null, "Informe o nome da conta.");

      const { data, error } = await db
        .from("talvo_accounts")
        .insert({ workspace_id: ws, name, institution, mask, account_type: accountType, balance, apy })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao criar conta.");
      await logWorkspaceActivity(ctx, `criou a conta ${name}`, "/accounts/balances");
      return jsonResponse(req, 201, data);
    }

    if (action === "transfer_money") {
      const fromAccountId = body.fromAccountId;
      const toAccountId = body.toAccountId;
      const amount = toPositiveNumber(body.amount);
      const memo = sanitizeText(body.memo || "Transferência entre contas", 140);

      if (!isValidUuid(fromAccountId) || !isValidUuid(toAccountId) || fromAccountId === toAccountId || !amount) {
        return jsonResponse(req, 400, null, "Selecione contas distintas e informe um valor válido.");
      }

      const { data: accounts } = await db
        .from("talvo_accounts")
        .select("*")
        .eq("workspace_id", ws)
        .in("id", [fromAccountId, toAccountId]);

      const fromAcc = accounts?.find((a) => a.id === fromAccountId);
      const toAcc = accounts?.find((a) => a.id === toAccountId);
      if (!fromAcc || !toAcc) return jsonResponse(req, 404, null, "Conta não encontrada nesta empresa.");
      if (Number(fromAcc.balance) < amount) {
        return jsonResponse(req, 400, null, "Saldo insuficiente na conta de origem para realizar esta transferência.");
      }

      await Promise.all([
        db.from("talvo_accounts").update({ balance: Number(fromAcc.balance) - amount }).eq("id", fromAcc.id).eq("workspace_id", ws),
        db.from("talvo_accounts").update({ balance: Number(toAcc.balance) + amount }).eq("id", toAcc.id).eq("workspace_id", ws),
        db.from("talvo_transactions").insert([
          {
            workspace_id: ws,
            account_id: fromAcc.id,
            account_label: `${fromAcc.name} ••${fromAcc.mask}`,
            description: `Transferência para ${toAcc.name}`,
            sublabel: memo,
            category: "Transferência",
            amount: -amount,
            status: "posted",
            receipt_status: "not_required",
          },
          {
            workspace_id: ws,
            account_id: toAcc.id,
            account_label: `${toAcc.name} ••${toAcc.mask}`,
            description: `Transferência de ${fromAcc.name}`,
            sublabel: memo,
            category: "Transferência",
            amount,
            status: "posted",
            receipt_status: "not_required",
          },
        ]),
      ]);

      await logWorkspaceActivity(ctx, `transferiu R$ ${amount.toFixed(2)} de ${fromAcc.name} para ${toAcc.name}`, "/accounts/transfers");
      return jsonResponse(req, 200, { transferred: amount });
    }

    // 3. Cards
    if (action === "create_card") {
      const label = sanitizeText(body.label, 60);
      const holderName = sanitizeText(body.holderName, 80);
      const cardType = body.cardType === "physical" ? "physical" : "virtual";
      const theme = ["ink", "citron", "lavender", "sky", "teal", "rose"].includes(body.theme) ? body.theme : "ink";
      const monthlyLimit = toPositiveNumber(body.monthlyLimit) ?? 5000;
      const description = sanitizeText(body.description || "Despesas corporativas", 120);

      if (label.length < 2 || holderName.length < 2) {
        return jsonResponse(req, 400, null, "Informe rótulo e portador do cartão.");
      }

      const last4 = String(Math.floor(1000 + Math.random() * 9000));
      const { data, error } = await db
        .from("talvo_cards")
        .insert({
          workspace_id: ws,
          label,
          holder_name: holderName,
          holder_initials: toInitials(holderName),
          last4,
          card_type: cardType,
          theme,
          monthly_limit: monthlyLimit,
          description,
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao emitir cartão.");
      await logWorkspaceActivity(ctx, `emitiu cartão ${label} ••${last4} para ${holderName}`, "/accounts/cards");
      return jsonResponse(req, 201, data);
    }

    if (action === "update_card") {
      if (!isValidUuid(body.id)) return jsonResponse(req, 400, null, "Cartão inválido.");
      const patch: Record<string, unknown> = {};
      if (typeof body.frozen === "boolean") patch.frozen = body.frozen;
      if (body.monthlyLimit !== undefined) {
        const lim = toPositiveNumber(body.monthlyLimit);
        if (lim === null) return jsonResponse(req, 400, null, "Limite mensal inválido.");
        patch.monthly_limit = lim;
      }

      const { data, error } = await db
        .from("talvo_cards")
        .update(patch)
        .eq("id", body.id)
        .eq("workspace_id", ws)
        .select("*")
        .single();

      if (error || !data) return jsonResponse(req, 404, null, "Cartão não encontrado.");
      return jsonResponse(req, 200, data);
    }

    // 4. Transactions
    if (action === "create_transaction") {
      const description = sanitizeText(body.description, 120);
      const sublabel = sanitizeText(body.sublabel, 120);
      const category = sanitizeText(body.category || "Operacional", 60);
      const amount = toSignedNumber(body.amount);
      const txDate = sanitizeText(body.txDate || new Date().toISOString().slice(0, 10), 10);
      const status = body.status === "pending" ? "pending" : "posted";
      const accountId = isValidUuid(body.accountId) ? body.accountId : null;
      const accountLabel = sanitizeText(body.accountLabel || "Conta Operacional", 80);

      if (description.length < 2 || amount === null || amount === 0) {
        return jsonResponse(req, 400, null, "Informe descrição e valor diferente de zero.");
      }

      const { data, error } = await db
        .from("talvo_transactions")
        .insert({
          workspace_id: ws,
          account_id: accountId,
          account_label: accountLabel,
          tx_date: txDate,
          description,
          sublabel,
          category,
          amount,
          status,
          receipt_status: amount < 0 ? "missing" : "not_required",
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao lançar transação.");

      if (accountId) {
        const { data: acc } = await db
          .from("talvo_accounts")
          .select("balance")
          .eq("id", accountId)
          .eq("workspace_id", ws)
          .maybeSingle();
        if (acc) {
          await db.from("talvo_accounts").update({ balance: Number(acc.balance) + amount }).eq("id", accountId).eq("workspace_id", ws);
        }
      }

      await logWorkspaceActivity(ctx, `lançou ${description}`, "/accounts/transactions");
      return jsonResponse(req, 201, data);
    }

    // 5. Bills
    if (action === "create_bill") {
      const vendorName = sanitizeText(body.vendorName, 100);
      const description = sanitizeText(body.description, 160);
      const category = sanitizeText(body.category || "Fornecedores", 60);
      const dueDate = sanitizeText(body.dueDate, 10);
      const payOn = body.payOn ? sanitizeText(body.payOn, 10) : null;
      const amount = toPositiveNumber(body.amount);

      if (vendorName.length < 2 || !dueDate || !amount) {
        return jsonResponse(req, 400, null, "Preencha fornecedor, vencimento e valor.");
      }

      const { data: wsRow } = await db.from("talvo_workspaces").select("approval_threshold").eq("id", ws).single();
      const threshold = Number(wsRow?.approval_threshold ?? 10000);
      const status = amount >= threshold ? "needs_approval" : "to_review";
      const code = `CP-${Math.floor(4200 + Math.random() * 5000)}`;

      const { data, error } = await db
        .from("talvo_bills")
        .insert({
          workspace_id: ws,
          code,
          vendor_name: vendorName,
          vendor_initials: toInitials(vendorName),
          description,
          category,
          due_date: dueDate,
          pay_on: payOn,
          status,
          amount,
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao cadastrar conta a pagar.");
      await logWorkspaceActivity(ctx, `cadastrou ${code} de ${vendorName}`, "/payments/bills");
      return jsonResponse(req, 201, data);
    }

    if (action === "update_bill") {
      if (!isValidUuid(body.id)) return jsonResponse(req, 400, null, "Conta a pagar inválida.");
      const patch: Record<string, unknown> = {};
      if (["to_review", "needs_approval", "scheduled", "overdue", "paid"].includes(body.status)) {
        patch.status = body.status;
      }
      if (body.payOn !== undefined) {
        patch.pay_on = body.payOn ? sanitizeText(body.payOn, 10) : null;
      }

      const { data: existingBill } = await db
        .from("talvo_bills")
        .select("id, status, amount")
        .eq("id", body.id)
        .eq("workspace_id", ws)
        .maybeSingle();

      if (!existingBill) return jsonResponse(req, 404, null, "Conta a pagar não encontrada.");

      const approvingRestrictedBill =
        existingBill.status === "needs_approval" &&
        (patch.status === "scheduled" || patch.status === "paid");

      if (approvingRestrictedBill && !["admin", "controller"].includes(ctx.role)) {
        return jsonResponse(req, 403, null, "Apenas administradores ou controllers podem aprovar esta conta.");
      }

      const { data, error } = await db
        .from("talvo_bills")
        .update(patch)
        .eq("id", body.id)
        .eq("workspace_id", ws)
        .select("*")
        .single();

      if (error || !data) return jsonResponse(req, 404, null, "Conta a pagar não encontrada.");
      await logWorkspaceActivity(ctx, `atualizou ${data.code} (${data.vendor_name}) para ${data.status}`, "/payments/bills");
      return jsonResponse(req, 200, data);
    }

    // 6. Invoices
    if (action === "create_invoice") {
      const customerName = sanitizeText(body.customerName, 100);
      const description = sanitizeText(body.description, 160);
      const dueDate = sanitizeText(body.dueDate, 10);
      const amount = toPositiveNumber(body.amount);

      if (customerName.length < 2 || !dueDate || !amount) {
        return jsonResponse(req, 400, null, "Preencha cliente, vencimento e valor.");
      }

      const code = `FT-${Math.floor(1200 + Math.random() * 8000)}`;
      const { data, error } = await db
        .from("talvo_invoices")
        .insert({
          workspace_id: ws,
          code,
          customer_name: customerName,
          customer_initials: toInitials(customerName),
          description,
          due_date: dueDate,
          status: "sent",
          amount,
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao emitir fatura.");
      await logWorkspaceActivity(ctx, `emitiu fatura ${code} para ${customerName}`, "/payments/invoices");
      return jsonResponse(req, 201, data);
    }

    if (action === "update_invoice") {
      if (!isValidUuid(body.id)) return jsonResponse(req, 400, null, "Fatura inválida.");
      const patch: Record<string, unknown> = {};
      if (["draft", "sent", "overdue", "paid"].includes(body.status)) patch.status = body.status;
      if (body.remind === true) patch.last_reminded_at = new Date().toISOString();

      const { data, error } = await db
        .from("talvo_invoices")
        .update(patch)
        .eq("id", body.id)
        .eq("workspace_id", ws)
        .select("*")
        .single();

      if (error || !data) return jsonResponse(req, 404, null, "Fatura não encontrada.");
      return jsonResponse(req, 200, data);
    }

    // 7. Payees
    if (action === "create_payee") {
      const name = sanitizeText(body.name, 100);
      const kind = body.kind === "customer" ? "customer" : "vendor";
      const category = sanitizeText(body.category || "Geral", 60);
      const email = sanitizeText(body.email, 120);
      const phone = sanitizeText(body.phone, 40);
      const paymentMethod = sanitizeText(body.paymentMethod || "PIX / TED", 40);

      if (name.length < 2) return jsonResponse(req, 400, null, "Informe o nome do contato.");

      const { data, error } = await db
        .from("talvo_payees")
        .insert({
          workspace_id: ws,
          name,
          initials: toInitials(name),
          kind,
          category,
          email,
          phone,
          payment_method: paymentMethod,
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao salvar favorecido/cliente.");
      return jsonResponse(req, 201, data);
    }

    // 8. Budgets
    if (action === "upsert_budget") {
      const monthKey = sanitizeText(body.monthKey || new Date().toISOString().slice(0, 7), 7);
      const category = sanitizeText(body.category, 60);
      const groupName = sanitizeText(body.groupName || "Operação", 60);
      const monthlyLimit = toPositiveNumber(body.monthlyLimit);
      const spentAmount = toSignedNumber(body.spentAmount) ?? 0;

      if (category.length < 2 || monthlyLimit === null) {
        return jsonResponse(req, 400, null, "Informe categoria e limite mensal válido.");
      }

      const { data, error } = await db
        .from("talvo_budgets")
        .upsert(
          {
            workspace_id: ws,
            month_key: monthKey,
            category,
            group_name: groupName,
            monthly_limit: monthlyLimit,
            spent_amount: Math.max(0, spentAmount),
          },
          { onConflict: "workspace_id,month_key,category" },
        )
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao salvar orçamento.");
      return jsonResponse(req, 200, data);
    }

    // 9. Financing (Loans / Credit Line)
    if (action === "create_loan") {
      const name = sanitizeText(body.name, 100);
      const lender = sanitizeText(body.lender, 100);
      const description = sanitizeText(body.description, 160);
      const kind = body.kind === "credit_line" ? "credit_line" : "loan";
      const borrowedAmount = toPositiveNumber(body.borrowedAmount) ?? 0;
      const balanceLeft = toSignedNumber(body.balanceLeft) ?? borrowedAmount;
      const creditLimit = toSignedNumber(body.creditLimit) ?? borrowedAmount;
      const ratePct = toSignedNumber(body.ratePct) ?? 0;
      const monthlyPayment = toSignedNumber(body.monthlyPayment) ?? 0;
      const totalPayments = Math.max(1, Math.min(360, Number(body.totalPayments) || 36));

      if (name.length < 2 || lender.length < 2) {
        return jsonResponse(req, 400, null, "Informe nome do contrato e instituição financeira.");
      }

      const { data, error } = await db
        .from("talvo_loans")
        .insert({
          workspace_id: ws,
          name,
          lender,
          description,
          kind,
          borrowed_amount: borrowedAmount,
          balance_left: Math.max(0, balanceLeft),
          credit_limit: Math.max(0, creditLimit),
          rate_pct: ratePct,
          monthly_payment: Math.max(0, monthlyPayment),
          total_payments: totalPayments,
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao cadastrar financiamento.");
      return jsonResponse(req, 201, data);
    }

    // 10. Payroll
    if (action === "create_person") {
      const fullName = sanitizeText(body.fullName, 100);
      const roleTitle = sanitizeText(body.roleTitle, 80);
      const payType = body.payType === "hourly" ? "hourly" : "salary";
      const annualSalary = toSignedNumber(body.annualSalary) ?? 0;
      const hourlyRate = toSignedNumber(body.hourlyRate) ?? 0;
      const defaultHours = toSignedNumber(body.defaultHours) ?? 0;

      if (fullName.length < 2 || roleTitle.length < 2) {
        return jsonResponse(req, 400, null, "Informe nome e cargo do colaborador.");
      }

      const { data, error } = await db
        .from("talvo_payroll_people")
        .insert({
          workspace_id: ws,
          full_name: fullName,
          initials: toInitials(fullName),
          role_title: roleTitle,
          pay_type: payType,
          annual_salary: Math.max(0, annualSalary),
          hourly_rate: Math.max(0, hourlyRate),
          default_hours: Math.max(0, defaultHours),
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao adicionar colaborador.");
      return jsonResponse(req, 201, data);
    }

    if (action === "approve_payroll_run") {
      if (!["admin", "controller"].includes(ctx.role)) {
        return jsonResponse(req, 403, null, "Apenas administradores ou controllers podem aprovar a folha de pagamento.");
      }
      if (!isValidUuid(body.id)) return jsonResponse(req, 400, null, "Folha inválida.");
      const { data, error } = await db
        .from("talvo_payroll_runs")
        .update({ status: "approved" })
        .eq("id", body.id)
        .eq("workspace_id", ws)
        .select("*")
        .single();

      if (error || !data) return jsonResponse(req, 404, null, "Rodada de folha não encontrada.");
      await logWorkspaceActivity(ctx, `aprovou a folha de pagamento ${data.period_label}`, "/payroll/runs");
      return jsonResponse(req, 200, data);
    }

    // 11. Month-End Close Tasks
    if (action === "create_close_task") {
      const monthKey = sanitizeText(body.monthKey || new Date().toISOString().slice(0, 7), 7);
      const groupName = sanitizeText(body.groupName || "Bancos e cartões", 60);
      const title = sanitizeText(body.title, 140);
      const ownerName = sanitizeText(body.ownerName || ctx.memberName, 80);
      const dueLabel = sanitizeText(body.dueLabel || "Em breve", 40);

      if (title.length < 2) return jsonResponse(req, 400, null, "Informe o título da tarefa.");

      const { data, error } = await db
        .from("talvo_close_tasks")
        .insert({
          workspace_id: ws,
          month_key: monthKey,
          group_name: groupName,
          title,
          owner_name: ownerName,
          owner_initials: toInitials(ownerName),
          due_label: dueLabel,
          done: false,
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao criar tarefa de fechamento.");
      return jsonResponse(req, 201, data);
    }

    if (action === "toggle_close_task") {
      if (!isValidUuid(body.id) || typeof body.done !== "boolean") {
        return jsonResponse(req, 400, null, "Dados da tarefa inválidos.");
      }
      const { data, error } = await db
        .from("talvo_close_tasks")
        .update({ done: body.done, done_at: body.done ? new Date().toISOString() : null })
        .eq("id", body.id)
        .eq("workspace_id", ws)
        .select("*")
        .single();

      if (error || !data) return jsonResponse(req, 404, null, "Tarefa não encontrada.");
      return jsonResponse(req, 200, data);
    }

    // 12. Saved Reports
    if (action === "save_report") {
      const name = sanitizeText(body.name, 80);
      const metric = sanitizeText(body.metric, 40);
      const rangeKey = sanitizeText(body.rangeKey, 40);
      if (name.length < 2) return jsonResponse(req, 400, null, "Informe o nome da visualização.");

      const { data, error } = await db
        .from("talvo_saved_reports")
        .insert({ workspace_id: ws, name, metric, range_key: rangeKey })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao salvar visualização.");
      return jsonResponse(req, 201, data);
    }

    // MEDKON integration monitor (aggregates over all rows, not the 250-row snapshot)
    if (action === "medkon_monitor") {
      if (ctx.role !== "admin" && ctx.role !== "controller") return jsonResponse(req, 403, null, "Acesso restrito a administradores.");
      const [txRes, evRes] = await Promise.all([
        db.from("talvo_transactions")
          .select("id, external_id, order_no, event_kind, amount_cents, tx_date, settled_at, account_label, account_id, status, payment_method, balance_applied, integration_issue, created_at")
          .eq("workspace_id", ws).eq("source", "medkon").order("created_at", { ascending: false }).limit(5000),
        db.from("talvo_integration_events")
          .select("id, external_id, order_no, event_kind, amount_cents, result, detail, transaction_id, created_at")
          .eq("workspace_id", ws).order("created_at", { ascending: false }).limit(500),
      ]);
      if (txRes.error || evRes.error) return jsonResponse(req, 500, null, "Erro ao carregar a integração.");
      return jsonResponse(req, 200, { transactions: txRes.data ?? [], events: evRes.data ?? [] });
    }

    return jsonResponse(req, 400, null, "Ação não suportada.");
  } catch {
    return jsonResponse(req, 500, null, "Erro interno no servidor.");
  }
}
