// Edge Function: talvo-workspace
// Manages multi-tenant workspace creation (clean, ZERO mock data), switching, profile updates, and team invites.
import {
  buildCorsHeaders,
  isValidUuid,
  jsonResponse,
  requireTenantAuth,
  sanitizeText,
  toPositiveNumber,
  verifyUserFromRequest,
} from "./core";

export async function handleTalvo_workspace(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: buildCorsHeaders(req) });
  }

  try {
    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));
    const action = sanitizeText(body?.action, 60);

    // Actions that only need an authenticated user (before a workspace exists)
    if (action === "list_workspaces" || action === "create_workspace" || action === "switch_workspace") {
      const verified = await verifyUserFromRequest(req);
      if (!verified) {
        return jsonResponse(req, 401, null, "Autenticação obrigatória.");
      }
      const { user, adminClient } = verified;

      // Link any invited memberships matching user's email
      if (user.email) {
        await adminClient
          .from("talvo_memberships")
          .update({ user_id: user.id, status: "active" })
          .eq("email", user.email.toLowerCase())
          .is("user_id", null);
      }

      if (action === "list_workspaces") {
        const { data: memberships, error } = await adminClient
          .from("talvo_memberships")
          .select("workspace_id, role, full_name, job_title, avatar_url, talvo_workspaces(*)")
          .eq("user_id", user.id)
          .eq("status", "active");

        if (error) return jsonResponse(req, 500, null, "Erro ao listar workspaces.");

        const activeWorkspaceId = typeof user.app_metadata?.talvo_workspace_id === "string"
          ? user.app_metadata.talvo_workspace_id
          : memberships?.[0]?.workspace_id ?? null;

        return jsonResponse(req, 200, {
          activeWorkspaceId,
          workspaces: (memberships ?? []).map((m) => ({
            id: m.workspace_id,
            role: m.role,
            memberName: m.full_name,
            jobTitle: m.job_title,
            avatarUrl: m.avatar_url,
            workspace: m.talvo_workspaces,
          })),
        });
      }

      if (action === "create_workspace") {
        const name = sanitizeText(body?.name, 100);
        const legalName = sanitizeText(body?.legalName || name, 140);
        const cnpj = sanitizeText(body?.cnpj, 24);
        const fullName = sanitizeText(body?.fullName || user.user_metadata?.full_name || user.email?.split("@")[0] || "Administrador", 100);
        const jobTitle = sanitizeText(body?.jobTitle || "Diretor Financeiro", 80);
        const currency = ["BRL", "USD", "EUR", "GBP"].includes(body?.currency) ? body.currency : "BRL";
        const bufferAmount = toPositiveNumber(body?.bufferAmount) ?? 50000;

        if (name.length < 2) {
          return jsonResponse(req, 400, null, "Informe um nome válido para o workspace (mínimo 2 caracteres).");
        }

        // Create CLEAN workspace — ZERO mock financial records inserted!
        const { data: workspace, error: wsErr } = await adminClient
          .from("talvo_workspaces")
          .insert({
            name,
            legal_name: legalName,
            cnpj,
            billing_email: sanitizeText(body?.billingEmail || user.email || "", 120),
            currency,
            buffer_amount: bufferAmount,
            created_by: user.id,
          })
          .select("*")
          .single();

        if (wsErr || !workspace) {
          return jsonResponse(req, 500, null, "Não foi possível criar o workspace.");
        }

        const { error: memErr } = await adminClient
          .from("talvo_memberships")
          .insert({
            workspace_id: workspace.id,
            user_id: user.id,
            email: (user.email ?? "").toLowerCase(),
            full_name: fullName,
            job_title: jobTitle,
            role: "admin",
            status: "active",
          });

        if (memErr) {
          await adminClient.from("talvo_workspaces").delete().eq("id", workspace.id);
          return jsonResponse(req, 500, null, "Erro ao vincular usuário ao workspace.");
        }

        // Stamp tenant_id in JWT app_metadata (server-authoritative)
        await adminClient.auth.admin.updateUserById(user.id, {
          app_metadata: {
            ...(user.app_metadata ?? {}),
            talvo_workspace_id: workspace.id,
          },
        });

        return jsonResponse(req, 201, {
          workspace,
          activeWorkspaceId: workspace.id,
          requiresTokenRefresh: true,
        });
      }

      if (action === "switch_workspace") {
        const targetWorkspaceId = body?.workspaceId;
        if (!isValidUuid(targetWorkspaceId)) {
          return jsonResponse(req, 400, null, "Identificador de workspace inválido.");
        }

        const { data: membership } = await adminClient
          .from("talvo_memberships")
          .select("workspace_id")
          .eq("user_id", user.id)
          .eq("workspace_id", targetWorkspaceId)
          .eq("status", "active")
          .maybeSingle();

        if (!membership) {
          return jsonResponse(req, 403, null, "Você não possui acesso a este workspace.");
        }

        await adminClient.auth.admin.updateUserById(user.id, {
          app_metadata: {
            ...(user.app_metadata ?? {}),
            talvo_workspace_id: targetWorkspaceId,
          },
        });

        return jsonResponse(req, 200, { activeWorkspaceId: targetWorkspaceId, requiresTokenRefresh: true });
      }
    }

    // Tenant-scoped workspace management actions
    const { ctx, errorResponse } = await requireTenantAuth(req);
    if (errorResponse || !ctx) return errorResponse!;

    if (action === "update_company") {
      if (!["admin", "controller"].includes(ctx.role)) {
        return jsonResponse(req, 403, null, "Permissão insuficiente para alterar dados da empresa.");
      }

      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (body.name !== undefined) patch.name = sanitizeText(body.name, 100);
      if (body.legalName !== undefined) patch.legal_name = sanitizeText(body.legalName, 140);
      if (body.cnpj !== undefined) patch.cnpj = sanitizeText(body.cnpj, 24);
      if (body.phone !== undefined) patch.phone = sanitizeText(body.phone, 40);
      if (body.address !== undefined) patch.address = sanitizeText(body.address, 220);
      if (body.billingEmail !== undefined) patch.billing_email = sanitizeText(body.billingEmail, 120);
      if (body.fiscalYearStart !== undefined) {
        const fy = Number(body.fiscalYearStart);
        if (Number.isInteger(fy) && fy >= 1 && fy <= 12) patch.fiscal_year_start = fy;
      }
      if (body.currency && ["BRL", "USD", "EUR", "GBP"].includes(body.currency)) {
        patch.currency = body.currency;
      }
      if (body.bufferAmount !== undefined) {
        const buf = toPositiveNumber(body.bufferAmount);
        if (buf !== null) patch.buffer_amount = buf;
      }
      if (body.approvalThreshold !== undefined) {
        const thr = toPositiveNumber(body.approvalThreshold);
        if (thr !== null) patch.approval_threshold = thr;
      }

      const { data, error } = await ctx.adminClient
        .from("talvo_workspaces")
        .update(patch)
        .eq("id", ctx.workspaceId)
        .select("*")
        .single();

      if (error) return jsonResponse(req, 500, null, "Erro ao atualizar dados da empresa.");
      return jsonResponse(req, 200, data);
    }

    if (action === "invite_member") {
      if (!["admin", "controller"].includes(ctx.role)) {
        return jsonResponse(req, 403, null, "Apenas administradores podem convidar membros.");
      }
      const email = sanitizeText(body.email, 120).toLowerCase();
      const fullName = sanitizeText(body.fullName, 100);
      const jobTitle = sanitizeText(body.jobTitle || "Analista Financeiro", 80);
      const role = ["admin", "controller", "member", "viewer"].includes(body.role) ? body.role : "member";

      if (role === "admin" && ctx.role !== "admin") {
        return jsonResponse(req, 403, null, "Apenas administradores podem atribuir o perfil de administrador.");
      }

      if (!email.includes("@") || fullName.length < 2) {
        return jsonResponse(req, 400, null, "Informe nome completo e e-mail válidos.");
      }

      const { data, error } = await ctx.adminClient
        .from("talvo_memberships")
        .insert({
          workspace_id: ctx.workspaceId,
          email,
          full_name: fullName,
          job_title: jobTitle,
          role,
          status: "invited",
        })
        .select("*")
        .single();

      if (error) return jsonResponse(req, 400, null, "Não foi possível convidar este e-mail (pode já estar cadastrado).");
      return jsonResponse(req, 201, data);
    }

    return jsonResponse(req, 400, null, "Ação não reconhecida.");
  } catch {
    return jsonResponse(req, 500, null, "Erro interno ao processar a solicitação.");
  }
}
