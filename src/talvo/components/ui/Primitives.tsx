import React, { useEffect, useLayoutEffect, useRef } from "react";
import { X } from "lucide-react";
import {
  animateClipPathPill,
  gsap,
  isReducedMotion,
  loadGate,
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_OFFSET,
  MOTION_STAGGER,
  q,
  splitHeadingChars,
  useGSAP,
} from "../../motion/config";

/**
 * Animated Split Heading (`co` pattern from GSAP CRM repo)
 */
export const SplitHeading: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className = "" }) => {
  const ref = useRef<HTMLHeadingElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.rawText = text;
    if (isReducedMotion()) {
      el.textContent = text;
      return;
    }
    const chars = splitHeadingChars(el);
    if (chars.length === 0) return;
    const tween = gsap.fromTo(
      chars,
      { yPercent: MOTION_OFFSET.splitYPercent, rotation: MOTION_OFFSET.splitRotation },
      {
        yPercent: 0,
        rotation: 0,
        duration: q(MOTION_DURATION.splitHeading),
        ease: MOTION_EASE.splitOut,
        stagger: MOTION_STAGGER.splitChar,
        clearProps: "transform",
      },
    );
    return () => {
      tween.kill();
    };
  }, [text]);

  return (
    <h1 ref={ref} className={`split-heading text-[28px] sm:text-[32px] font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text)] ${className}`}>
      {text}
    </h1>
  );
};

/**
 * Animated KPI tabular counter (`vo` pattern)
 */
export const KpiNumber: React.FC<{
  value: number;
  formatter: (n: number) => string;
  className?: string;
}> = ({ value, formatter, className = "" }) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const proxyRef = useRef<{ v: number }>({ v: 0 });
  const formatterRef = useRef(formatter);
  formatterRef.current = formatter;

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    if (isReducedMotion()) {
      proxyRef.current.v = value;
      el.textContent = formatterRef.current(value);
      return;
    }
    const tween = gsap.to(proxyRef.current, {
      v: value,
      duration: q(MOTION_DURATION.counter),
      ease: MOTION_EASE.uiOut,
      onUpdate: () => {
        if (spanRef.current) {
          spanRef.current.textContent = formatterRef.current(proxyRef.current.v);
        }
      },
    });
    return () => {
      tween.kill();
    };
  }, [value]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {formatter(value)}
    </span>
  );
};

/**
 * Page container with coordinated GSAP card & table row entrance choreography
 */
export const PageStage: React.FC<{
  children: React.ReactNode;
  routeKey: string;
}> = ({ children, routeKey }) => {
  const scopeRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      loadGate.ready = false;
      const cards = scopeRef.current?.querySelectorAll("[data-anim='card']");
      if (cards && cards.length > 0 && !isReducedMotion()) {
        gsap.fromTo(
          Array.from(cards).slice(0, MOTION_STAGGER.maxCards),
          { opacity: 0, y: MOTION_OFFSET.cardY, scale: MOTION_OFFSET.cardScale },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: q(MOTION_DURATION.cardEnter),
            ease: MOTION_EASE.archOut,
            stagger: MOTION_STAGGER.card,
            clearProps: "transform,opacity",
          },
        );
      }

      const rows = scopeRef.current?.querySelectorAll("[data-anim='row']");
      if (rows && rows.length > 0 && !isReducedMotion()) {
        gsap.fromTo(
          Array.from(rows).slice(0, MOTION_STAGGER.maxTableRows),
          { opacity: 0, y: MOTION_OFFSET.rowY },
          {
            opacity: 1,
            y: 0,
            duration: q(MOTION_DURATION.rowEnter),
            ease: MOTION_EASE.uiOut,
            stagger: MOTION_STAGGER.row,
            clearProps: "transform,opacity",
          },
        );
      }

      const gateTimer = gsap.delayedCall(MOTION_DURATION.loadGateWindow, () => {
        loadGate.ready = true;
      });

      return () => {
        gateTimer.kill();
        loadGate.ready = true;
      };
    },
    { scope: scopeRef, dependencies: [routeKey] },
  );

  return (
    <div ref={scopeRef} className="space-y-4">
      {children}
    </div>
  );
};

/**
 * Liquid asymmetric clip-path segmented control (`Eo` pattern)
 */
export const SegmentedControl: React.FC<{
  options: Array<{ id: string; label: string; count?: number }>;
  value: string;
  onChange: (id: string) => void;
  tone?: "citron" | "ink";
  ariaLabel: string;
}> = ({ options, value, onChange, tone = "citron", ariaLabel }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const mountedRef = useRef(false);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return;
    const activeBtn = container.querySelector<HTMLElement>(`[data-seg-id="${value}"]`);
    animateClipPathPill(container, pill, activeBtn, 999, !mountedRef.current);
    mountedRef.current = true;
  }, [value, options]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className="relative inline-flex items-center p-1 rounded-full bg-[var(--well)] border border-[var(--line)] select-none"
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-none ${
          tone === "citron" ? "bg-[var(--citron)]" : "bg-[var(--ink)] dark:bg-[var(--citron)]"
        }`}
      />
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            data-seg-id={opt.id}
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold rounded-full whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              active
                ? tone === "citron"
                  ? "text-[var(--on-citron)]"
                  : "text-[var(--on-ink)] dark:text-[var(--on-citron)]"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className="font-mono-num text-[11px] opacity-80">{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

/**
 * Clean Empty State for newly created workspaces (zero mock data)
 */
export const EmptyStateBox: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[18px] bg-[var(--surface-2)] border border-dashed border-[var(--line-2)]">
    <div className="w-11 h-11 rounded-2xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)] mb-3">
      {icon}
    </div>
    <h3 className="text-[15px] font-bold text-[var(--text)]">{title}</h3>
    <p className="text-[13px] text-[var(--muted)] max-w-md mt-1 leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--citron)] dark:bg-[var(--citron)] dark:text-[var(--on-citron)] text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

/**
 * GSAP Spring Modal Dialog (`Al` pattern)
 */
export const TalvoModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!open || !panelRef.current || isReducedMotion()) return;
    gsap.fromTo(
      panelRef.current,
      { scale: 0.92, opacity: 0, y: 12 },
      {
        scale: 1,
        opacity: 1,
        y: 0,
        duration: q(MOTION_DURATION.flip),
        ease: MOTION_EASE.springModal,
        clearProps: "transform,opacity",
      },
    );
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="w-full max-w-lg rounded-[22px] bg-[var(--surface)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-[var(--line)]">
          <div>
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[var(--text)]">{title}</h2>
            {subtitle && <p className="text-[13px] text-[var(--muted)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--well)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
