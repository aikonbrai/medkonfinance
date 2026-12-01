import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/talvo/head";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Definir nova senha", "Defina uma nova senha para acessar sua conta Talvo."),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (err) return setError(err.message);
    void navigate({ to: "/overview" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-[26px] bg-[var(--surface)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] p-7 space-y-4"
      >
        <h1 className="text-[22px] font-bold text-[var(--text)] tracking-[-0.02em]">Defina sua nova senha</h1>
        <p className="text-[13px] text-[var(--muted)]">Escolha uma senha com pelo menos 6 caracteres.</p>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nova senha"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[14px] text-[var(--text)]"
        />
        {error && (
          <div className="p-3 rounded-xl bg-[var(--bad-bg)] text-[var(--bad)] text-[12.5px] font-medium">{error}</div>
        )}
        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-full bg-[var(--ink)] text-[var(--citron)] text-[14px] font-bold hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Salvar senha"}
        </button>
      </form>
    </div>
  );
}
