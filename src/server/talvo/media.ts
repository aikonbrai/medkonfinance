// Edge Function: talvo-media
// Handles authenticated media uploads to Supabase Storage bucket `talvo-media`
// with strict MIME allowlist, 5 MB limit, tenant-prefixed paths, and signed URLs.
import {
  buildCorsHeaders,
  isValidUuid,
  jsonResponse,
  logWorkspaceActivity,
  requireTenantAuth,
  sanitizeText,
} from "./core";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const ALLOWED_FOLDERS = new Set(["receipts", "bills", "invoices", "logos", "avatars"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function matchesMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  if (mimeType === "application/pdf") {
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  }
  return false;
}

export async function handleTalvo_media(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: buildCorsHeaders(req) });
  }

  try {
    const { ctx, errorResponse } = await requireTenantAuth(req);
    if (errorResponse || !ctx) return errorResponse!;

    const contentType = req.headers.get("content-type") ?? "";

    // Signed URL retrieval for existing tenant media
    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      const action = sanitizeText(body?.action, 40);

      if (action === "get_signed_url") {
        const path = sanitizeText(body?.path, 260);
        // Enforce strict tenant confinement
        if (!path.startsWith(`${ctx.workspaceId}/`) || path.includes("..")) {
          return jsonResponse(req, 403, null, "Acesso negado ao arquivo solicitado.");
        }
        const { data, error } = await ctx.adminClient.storage
          .from("talvo-media")
          .createSignedUrl(path, 3600);

        if (error || !data) return jsonResponse(req, 404, null, "Arquivo não encontrado.");
        return jsonResponse(req, 200, { signedUrl: data.signedUrl, path });
      }

      if (action === "list_media") {
        const folder = ALLOWED_FOLDERS.has(body?.folder) ? body.folder : "receipts";
        const prefix = `${ctx.workspaceId}/${folder}`;
        const { data, error } = await ctx.adminClient.storage
          .from("talvo-media")
          .list(prefix, { limit: 50, sortBy: { column: "created_at", order: "desc" } });

        if (error) return jsonResponse(req, 500, null, "Erro ao listar arquivos.");
        return jsonResponse(req, 200, { files: data ?? [], prefix });
      }

      return jsonResponse(req, 400, null, "Ação de mídia inválida.");
    }

    // Multipart FormData upload — enforce write permissions
    if (ctx.role === "viewer") {
      return jsonResponse(req, 403, null, "Seu perfil é somente leitura e não permite enviar arquivos.");
    }
    if (!contentType.includes("multipart/form-data")) {
      return jsonResponse(req, 400, null, "Envie o arquivo no formato de envio de formulário.");
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const folder = sanitizeText(formData.get("folder") ?? "receipts", 30);
    const entityType = sanitizeText(formData.get("entityType") ?? "", 30);
    const entityId = sanitizeText(formData.get("entityId") ?? "", 60);

    if (entityType === "workspace_logo" && !["admin", "controller"].includes(ctx.role)) {
      return jsonResponse(req, 403, null, "Apenas administradores ou controllers podem alterar a marca da empresa.");
    }

    if (!(file instanceof File)) {
      return jsonResponse(req, 400, null, "Arquivo ausente.");
    }
    if (!ALLOWED_FOLDERS.has(folder)) {
      return jsonResponse(req, 400, null, "Pasta de destino inválida.");
    }
    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return jsonResponse(req, 400, null, "Tipo de arquivo não permitido. Use JPG, PNG, WebP ou PDF.");
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      return jsonResponse(req, 400, null, "O arquivo deve ter no máximo 5 MB.");
    }

    const fileId = crypto.randomUUID();
    const storagePath = `${ctx.workspaceId}/${folder}/${fileId}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    if (!matchesMagicBytes(bytes, file.type)) {
      return jsonResponse(req, 400, null, "O conteúdo do arquivo não corresponde ao formato declarado (JPG, PNG, WebP ou PDF).");
    }

    const { error: uploadErr } = await ctx.adminClient.storage
      .from("talvo-media")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return jsonResponse(req, 500, null, "Não foi possível salvar o arquivo agora.");
    }

    const { data: signed } = await ctx.adminClient.storage
      .from("talvo-media")
      .createSignedUrl(storagePath, 3600);

    const signedUrl = signed?.signedUrl ?? null;

    // Bind uploaded asset to target entity (scoped by workspace_id)
    if (entityType === "transaction" && isValidUuid(entityId)) {
      await ctx.adminClient
        .from("talvo_transactions")
        .update({ receipt_path: storagePath, receipt_url: signedUrl, receipt_status: "attached" })
        .eq("id", entityId)
        .eq("workspace_id", ctx.workspaceId);
      await logWorkspaceActivity(ctx, "anexou comprovante em uma transação", "/accounts/transactions");
    } else if (entityType === "bill" && isValidUuid(entityId)) {
      await ctx.adminClient
        .from("talvo_bills")
        .update({ attachment_path: storagePath, attachment_url: signedUrl })
        .eq("id", entityId)
        .eq("workspace_id", ctx.workspaceId);
      await logWorkspaceActivity(ctx, "anexou documento em uma conta a pagar", "/payments/bills");
    } else if (entityType === "workspace_logo") {
      await ctx.adminClient
        .from("talvo_workspaces")
        .update({ logo_path: storagePath, logo_url: signedUrl })
        .eq("id", ctx.workspaceId);
      await logWorkspaceActivity(ctx, "atualizou a marca da empresa", "/settings");
    }

    return jsonResponse(req, 201, {
      path: storagePath,
      signedUrl,
      fileName: sanitizeText(file.name, 120),
      mimeType: file.type,
      size: file.size,
    });
  } catch {
    return jsonResponse(req, 500, null, "Erro interno ao processar upload.");
  }
}
