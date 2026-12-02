import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { canonicalFinancial, isRealDate, MAX_ABS_CENTS, toHttp, type IngestResult } from "@/server/medkon/rules";

const text = (max: number) => z.string().trim().max(max);
// v1 contract unchanged; `settled` and `paymentMethod` are optional v1.1 additions.
const Body = z.object({
  externalId: text(120).min(1).regex(/^medkon:(sale|refund):[A-Za-z0-9_-]+$/),
  orderNo: z.number().int().positive(),
  kind: z.enum(["sale", "refund"]),
  amountCents: z.number().int().refine((n) => n !== 0 && Math.abs(n) <= MAX_ABS_CENTS),
  date: z.string().refine(isRealDate),
  description: text(200).min(1),
  sublabel: text(200).default(""),
  category: text(80).min(1),
  accountLabel: text(120).min(1),
  status: z.enum(["posted", "pending"]),
  settled: z.boolean().default(false),
  paymentMethod: z.enum(["pix", "cash", "credit_card", "debit_card", "other"]).optional(),
});

const json = (status: number, body: unknown) => Response.json(body, { status });

async function authorized(request: Request): Promise<boolean> {
  const secret = process.env["MEDKON_SYNC_SECRET"];
  if (!secret) return false;
  const m = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "");
  if (!m?.[1]) return false;
  const { createHash, timingSafeEqual } = await import("node:crypto");
  const d = (v: string) => createHash("sha256").update(v, "utf8").digest();
  return timingSafeEqual(d(m[1]), d(secret));
}

export const Route = createFileRoute("/api/public/medkon-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await authorized(request))) return json(401, { ok: false, error: "Unauthorized" });

        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json(400, { ok: false, error: "Invalid body" });
        const b = parsed.data;
        if ((b.kind === "refund") !== (b.amountCents < 0)) return json(400, { ok: false, error: "Invalid amount sign" });
        if (!b.externalId.startsWith(`medkon:${b.kind}:`)) return json(400, { ok: false, error: "externalId does not match kind" });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { createHash } = await import("node:crypto");

        let workspaceId = process.env["MEDKON_WORKSPACE_ID"] || null;
        if (workspaceId) {
          const { data } = await supabaseAdmin.from("talvo_workspaces").select("id").eq("id", workspaceId).maybeSingle();
          if (!data) return json(500, { ok: false, error: "Workspace not configured" });
        } else {
          const { data, error } = await supabaseAdmin.from("talvo_workspaces").select("id").limit(2);
          if (error) return json(500, { ok: false, error: "Server error" });
          if (!data || data.length !== 1) return json(500, { ok: false, error: "Workspace not configured" });
          workspaceId = data[0].id;
        }

        const hash = createHash("sha256").update(canonicalFinancial(b)).digest("hex");
        const { data, error } = await supabaseAdmin.rpc("medkon_ingest", {
          p_workspace: workspaceId, p_external_id: b.externalId, p_order_no: b.orderNo, p_kind: b.kind,
          p_amount_cents: b.amountCents, p_date: b.date, p_description: b.description, p_sublabel: b.sublabel,
          p_category: b.category, p_account_label: b.accountLabel, p_status: b.status, p_settled: b.settled,
          p_payment_method: b.paymentMethod ?? null, p_hash: hash,
        } as never);
        if (error || !data) {
          console.error("medkon_ingest failed", error?.code);
          return json(500, { ok: false, error: "Server error" });
        }
        const { status, body } = toHttp(data as unknown as IngestResult);
        return json(status, body);
      },
    },
  },
});
