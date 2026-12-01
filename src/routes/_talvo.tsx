import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CrmProvider } from "@/talvo/App";

export const Route = createFileRoute("/_talvo")({ component: TalvoLayout });

// The workspace session lives in the browser, so the app renders after hydration.
function TalvoLayout() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="min-h-screen" />;
  return (
    <CrmProvider>
      <Outlet />
    </CrmProvider>
  );
}
