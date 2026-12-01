import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { centsToDecimalString } from "@/server/medkon/amount";

const text = (max: number) => z.string().trim().max(max);
const Body = z.object({
  externalId: text(120).min(1),
  orderNo: z.number().int(),
  kind: z.enum(["sale", "refund"]),
  amountCents: z.number().int().refine((n) => Number.isSafeInteger(n) && n !== 0),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: text(200).min(1),
  sublabel: text(200).default(""),
  category: text(80).min(1),
  accountLabel: text(120).min(1),
  status: z.enum(["posted", "pending"]),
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

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let workspaceId = process.env["MEDKON_WORKSPACE_ID"] || null;
        if (!workspaceId) {
          const { data, error } = await supabaseAdmin.from("talvo_workspaces").select("id").limit(2);
          if (error) return json(500, { ok: false, error: "Server error" });
          if (!data || data.length !== 1) return json(500, { ok: false, error: "Workspace not configured" });
          workspaceId = data[0].id;
        }

        const { data: existing } = await supabaseAdmin.from("talvo_transactions").select("id")
          .eq("workspace_id", workspaceId).eq("external_id", b.externalId).maybeSingle();
        if (existing) return json(409, { ok: false, error: "Already exists" });

        const { data: acct } = await supabaseAdmin.from("talvo_accounts").select("id")
          .eq("workspace_id", workspaceId).eq("name", b.accountLabel).limit(1).maybeSingle();

        const { error: insErr } = await supabaseAdmin.from("talvo_transactions").insert({
          workspace_id: workspaceId,
          external_id: b.externalId,
          amount: centsToDecimalString(b.amountCents) as unknown as number,
          tx_date: b.date,
          description: b.description,
          sublabel: b.sublabel,
          category: b.category,
          account_label: b.accountLabel,
          account_id: acct?.id ?? null,
          status: b.status,
          receipt_status: "not_required",
        });
        if (insErr) {
          if (insErr.code === "23505") return json(409, { ok: false, error: "Already exists" });
          return json(500, { ok: false, error: "Server error" });
        }

        await supabaseAdmin.from("talvo_activity_log").insert({
          workspace_id: workspaceId,
          actor_name: "MEDKON",
          actor_initials: "MK",
          message: `${b.kind === "refund" ? "Estorno" : "Venda"} do pedido #${b.orderNo} sincronizado do MEDKON`,
          target_route: "/accounts",
        });

        return json(201, { ok: true });
      },
    },
  },
});
