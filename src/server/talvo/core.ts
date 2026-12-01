// Shared Deno Edge runtime utilities for Talvo CRM
// Strictly Deno-native (no Node APIs, native fetch + @supabase/supabase-js).
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

export interface AuthContext {
  user: User;
  workspaceId: string;
  role: "admin" | "controller" | "member" | "viewer";
  memberName: string;
  memberInitials: string;
  adminClient: SupabaseClient;
}

export function buildCorsHeaders(_req: Request): HeadersInit {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Content-Type": "application/json; charset=utf-8",
  };
}

export function jsonResponse(req: Request, status: number, data: unknown, error: string | null = null): Response {
  return new Response(JSON.stringify({ data, error }), {
    status,
    headers: buildCorsHeaders(req),
  });
}

export function getAdminClient(): SupabaseClient {
  const supabaseUrl = process.env["SUPABASE_URL"];
  const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Configuração do servidor ausente.");
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function verifyUserFromRequest(req: Request): Promise<{ user: User; adminClient: SupabaseClient } | null> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return null;

  const adminClient = getAdminClient();
  const { data, error } = await adminClient.auth.getUser(token);
  if (error || !data?.user) return null;
  return { user: data.user, adminClient };
}

/**
 * Extracts tenant_id strictly from verified JWT app_metadata.talvo_workspace_id
 * and re-validates membership in talvo_memberships. Never reads workspace_id from request body.
 */
export async function requireTenantAuth(req: Request): Promise<{ ctx?: AuthContext; errorResponse?: Response }> {
  const verified = await verifyUserFromRequest(req);
  if (!verified) {
    return { errorResponse: jsonResponse(req, 401, null, "Sessão inválida ou expirada. Faça login novamente.") };
  }

  const { user, adminClient } = verified;
  const jwtWorkspaceId = typeof user.app_metadata?.talvo_workspace_id === "string"
    ? user.app_metadata.talvo_workspace_id
    : null;

  let membershipQuery = adminClient
    .from("talvo_memberships")
    .select("workspace_id, role, full_name")
    .eq("user_id", user.id)
    .eq("status", "active");

  if (jwtWorkspaceId) {
    membershipQuery = membershipQuery.eq("workspace_id", jwtWorkspaceId);
  }

  const { data: memberships, error: memErr } = await membershipQuery.limit(1);
  if (memErr) {
    return { errorResponse: jsonResponse(req, 500, null, "Não foi possível validar o acesso ao workspace.") };
  }

  const membership = memberships?.[0];
  if (!membership) {
    return { errorResponse: jsonResponse(req, 403, null, "Nenhum workspace ativo vinculado à sua conta.") };
  }

  // If JWT lacked the claim but membership exists, synchronize app_metadata securely server-side
  if (jwtWorkspaceId !== membership.workspace_id) {
    await adminClient.auth.admin.updateUserById(user.id, {
      app_metadata: {
        ...(user.app_metadata ?? {}),
        talvo_workspace_id: membership.workspace_id,
      },
    });
  }

  return {
    ctx: {
      user,
      workspaceId: membership.workspace_id,
      role: membership.role,
      memberName: membership.full_name,
      memberInitials: toInitials(membership.full_name),
      adminClient,
    },
  };
}

export function sanitizeText(value: unknown, maxLen = 160): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F<>]/g, "").trim().slice(0, maxLen);
}

export function toPositiveNumber(value: unknown): number | null {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 1_000_000_000) return null;
  return Math.round(num * 100) / 100;
}

export function toSignedNumber(value: unknown): number | null {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || Math.abs(num) > 1_000_000_000) return null;
  return Math.round(num * 100) / 100;
}

export function toInitials(name: string): string {
  const parts = sanitizeText(name, 80).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isValidUuid(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export async function logWorkspaceActivity(
  ctx: AuthContext,
  message: string,
  targetRoute: string,
): Promise<void> {
  await ctx.adminClient.from("talvo_activity_log").insert({
    workspace_id: ctx.workspaceId,
    actor_name: ctx.memberName,
    actor_initials: ctx.memberInitials,
    message: sanitizeText(message, 220),
    target_route: sanitizeText(targetRoute, 120),
  });
}
