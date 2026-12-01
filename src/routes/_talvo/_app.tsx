import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ProtectedLayout } from "@/talvo/App";

export const Route = createFileRoute("/_talvo/_app")({
  component: () => (
    <ProtectedLayout>
      <Outlet />
    </ProtectedLayout>
  ),
});
