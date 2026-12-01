/**
 * Auth runs through the Lovable Cloud client; every data read/write and media
 * upload goes through the app's own server endpoints (/api/public/talvo/*),
 * which verify the caller's session and enforce workspace isolation.
 */
import { supabase } from "@/integrations/supabase/client";

export const isSupabaseConfigured = true;

export function getSupabaseAuthClient() {
  return supabase;
}

export interface EdgeResponse<T> {
  data: T | null;
  error: string | null;
}

type TalvoFn = "talvo-workspace" | "talvo-api" | "talvo-media";

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function invokeTalvoEdge<T>(functionName: TalvoFn, payload: Record<string, unknown>): Promise<EdgeResponse<T>> {
  const token = await accessToken();
  if (!token) return { data: null, error: "Sessão expirada. Faça login novamente." };

  const res = await fetch(`/api/public/talvo/${functionName}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const parsed = await res.json().catch(() => ({ data: null, error: "Resposta inválida do servidor." }));
  if (!res.ok || parsed.error) return { data: null, error: parsed.error || `Erro HTTP ${res.status}` };
  return { data: parsed.data as T, error: null };
}

export async function uploadTalvoMedia(params: {
  file: File;
  folder: "receipts" | "bills" | "invoices" | "logos" | "avatars";
  entityType?: "transaction" | "bill" | "workspace_logo";
  entityId?: string;
}): Promise<EdgeResponse<{ path: string; signedUrl: string | null; fileName: string; mimeType: string; size: number }>> {
  const token = await accessToken();
  if (!token) return { data: null, error: "Entre na conta da sua empresa para enviar arquivos com segurança." };

  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("folder", params.folder);
  if (params.entityType) formData.append("entityType", params.entityType);
  if (params.entityId) formData.append("entityId", params.entityId);

  const res = await fetch(`/api/public/talvo/talvo-media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const parsed = await res.json().catch(() => ({ data: null, error: "Erro no upload." }));
  if (!res.ok || parsed.error) return { data: null, error: parsed.error || `Erro HTTP ${res.status}` };
  return { data: parsed.data, error: null };
}
