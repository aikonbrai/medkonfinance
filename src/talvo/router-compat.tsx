/**
 * Thin adapter exposing the small react-router-style API the Talvo screens use,
 * backed by TanStack Router. Paths are plain strings, so links are cast.
 */
import React, { useCallback, useMemo } from "react";
import {
  Link as TsLink,
  Navigate as TsNavigate,
  useNavigate as useTsNavigate,
  useRouterState,
} from "@tanstack/react-router";

type AnyProps = Record<string, unknown>;

export const Link = React.forwardRef<HTMLAnchorElement, { to: string; children?: React.ReactNode } & AnyProps>(
  function Link({ to, ...rest }, ref) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return <TsLink ref={ref} {...(rest as any)} to={to as any} />;
  },
);

export function useNavigate() {
  const nav = useTsNavigate();
  return useCallback(
    (to: string, opts?: { replace?: boolean }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      void nav({ href: to, replace: opts?.replace } as any);
    },
    [nav],
  );
}

export function useLocation() {
  const loc = useRouterState({ select: (s) => s.location });
  return { pathname: loc.pathname, search: loc.searchStr, hash: loc.hash };
}

export function useSearchParams(): [URLSearchParams, (next: URLSearchParams | Record<string, string>, opts?: { replace?: boolean }) => void] {
  const loc = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(loc.search), [loc.search]);
  const set = useCallback(
    (next: URLSearchParams | Record<string, string>) => {
      const sp = next instanceof URLSearchParams ? next : new URLSearchParams(next);
      const qs = sp.toString();
      navigate(`${loc.pathname}${qs ? `?${qs}` : ""}`, { replace: true });
    },
    [loc.pathname, navigate],
  );
  return [params, set];
}

export function Navigate({ to, replace }: { to: string; replace?: boolean }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return <TsNavigate to={to as any} replace={replace} />;
}
