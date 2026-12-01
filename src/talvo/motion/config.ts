/**
 * Centralized GSAP Motion Vocabulary & Choreography Helpers
 * Based on the extracted CRM/Dashboard GSAP motion specification.
 */
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(Flip, useGSAP);

export { gsap, Flip, useGSAP };

export type MotionIntensity = "subtle" | "default" | "expressive";

export const MOTION_EASE = {
  archOut: "expo.out",
  uiOut: "power3.out",
  splitOut: "power4.out",
  flipInOut: "power3.inOut",
  morphInOut: "expo.inOut",
  drawInOut: "power2.inOut",
  fastIn: "power2.in",
  panelIn: "power3.in",
  springTile: "back.out(1.4)",
  springModal: "back.out(1.5)",
  springSnap: "back.out(1.7)",
  springToast: "back.out(1.8)",
  springThumb: "back.out(2.2)",
  springPop: "back.out(3)",
  elasticSnap: "elastic.out(1, 0.5)",
  ambientSine: "sine.inOut",
  viewTransition: "cubic-bezier(0.65, 0, 0.35, 1)",
} as const;

export const MOTION_DURATION = {
  micro: 0.15,
  drawerChildDelay: 0.12,
  routeExit: 0.18,
  modalClose: 0.2,
  toastExit: 0.25,
  scrimIn: 0.3,
  drawerClose: 0.32,
  pillLead: 0.36,
  errorShake: 0.42,
  pillCross: 0.45,
  flip: 0.5,
  rowEnter: 0.55,
  drawerOpen: 0.6,
  routeEnter: 0.7,
  barMorph: 0.75,
  cardEnter: 0.8,
  splitHeading: 0.85,
  barEnter: 0.9,
  counter: 1.1,
  themeRevealMs: 450,
  loadGateWindow: 0.85,
  toastHold: 3.6,
  toastHoldWithAction: 5.5,
} as const;

export const MOTION_STAGGER = {
  flipEnter: 0.02,
  barUpdate: 0.02,
  splitChar: 0.022,
  barCol: 0.03,
  row: 0.035,
  card: 0.055,
  tile: 0.07,
  maxTableRows: 14,
  maxCards: 12,
} as const;

export const MOTION_OFFSET = {
  splitYPercent: 115,
  splitRotation: 6,
  cardY: 24,
  cardScale: 0.985,
  rowY: 12,
  drawerChildY: 14,
  hoverLiftY: -3,
  shakeKeyframesX: [0, -8, 7, -5, 3, 0] as readonly number[],
} as const;

export function isReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function q(seconds: number): number {
  return isReducedMotion() ? 0 : seconds;
}

export const loadGate = {
  ready: false,
};

/**
 * Splits a heading's text into accessible character spans for GSAP power4.out stagger reveal.
 */
export function splitHeadingChars(heading: HTMLElement | null): HTMLElement[] {
  if (!heading) return [];
  const rawText = heading.dataset.rawText ?? heading.textContent?.trim() ?? "";
  if (!rawText) return [];
  heading.dataset.rawText = rawText;
  heading.setAttribute("aria-label", rawText);
  heading.textContent = "";

  const chars: HTMLElement[] = [];
  const words = rawText.split(/\s+/);
  words.forEach((word, wordIdx) => {
    const wordSpan = document.createElement("span");
    wordSpan.className = "word";
    wordSpan.setAttribute("aria-hidden", "true");
    for (const ch of word) {
      const charSpan = document.createElement("span");
      charSpan.className = "ch";
      charSpan.textContent = ch;
      wordSpan.appendChild(charSpan);
      chars.push(charSpan);
    }
    heading.appendChild(wordSpan);
    if (wordIdx < words.length - 1) {
      heading.appendChild(document.createTextNode(" "));
    }
  });
  return chars;
}

interface PillState {
  t: number;
  r: number;
  b: number;
  l: number;
}

const pillStates = new WeakMap<HTMLElement, PillState>();

/**
 * Asymmetric liquid clip-path pill animation (`Eo` pattern from GSAP CRM repo).
 */
export function animateClipPathPill(
  container: HTMLElement | null,
  pill: HTMLElement | null,
  activeTarget: HTMLElement | null,
  radiusPx = 999,
  immediate = false,
): void {
  if (!container || !pill || !activeTarget) return;
  const cRect = container.getBoundingClientRect();
  const tRect = activeTarget.getBoundingClientRect();
  if (cRect.width === 0 || tRect.width === 0) return;

  const next: PillState = {
    t: Math.max(0, tRect.top - cRect.top),
    r: Math.max(0, cRect.right - tRect.right),
    b: Math.max(0, cRect.bottom - tRect.bottom),
    l: Math.max(0, tRect.left - cRect.left),
  };

  const apply = (s: PillState) => {
    pill.style.clipPath = `inset(${s.t.toFixed(1)}px ${s.r.toFixed(1)}px ${s.b.toFixed(1)}px ${s.l.toFixed(1)}px round ${radiusPx}px)`;
  };

  const prev = pillStates.get(pill);
  if (!prev || immediate || isReducedMotion()) {
    const state = { ...next };
    pillStates.set(pill, state);
    apply(state);
    return;
  }

  const movingRight = next.l > prev.l;
  gsap.killTweensOf(prev);

  gsap.to(prev, {
    l: next.l,
    duration: movingRight ? MOTION_DURATION.pillCross : MOTION_DURATION.pillLead,
    ease: movingRight ? MOTION_EASE.flipInOut : MOTION_EASE.uiOut,
    onUpdate: () => apply(prev),
  });
  gsap.to(prev, {
    r: next.r,
    duration: movingRight ? MOTION_DURATION.pillLead : MOTION_DURATION.pillCross,
    ease: movingRight ? MOTION_EASE.uiOut : MOTION_EASE.flipInOut,
    onUpdate: () => apply(prev),
  });
  gsap.to(prev, {
    t: next.t,
    b: next.b,
    duration: MOTION_DURATION.pillCross,
    ease: MOTION_EASE.uiOut,
    onUpdate: () => apply(prev),
  });
}

/**
 * Circular View Transition API theme switch (`an` pattern from GSAP CRM repo).
 */
export function triggerCircularThemeTransition(
  nextTheme: "light" | "dark",
  applyTheme: (theme: "light" | "dark") => void,
  triggerEl?: HTMLElement | null,
): void {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (!doc.startViewTransition || isReducedMotion()) {
    applyTheme(nextTheme);
    return;
  }

  const rect = triggerEl?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 60;
  const y = rect ? rect.top + rect.height / 2 : 32;
  const maxR = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const transition = doc.startViewTransition(() => {
    applyTheme(nextTheme);
  });

  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${maxR}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: MOTION_DURATION.themeRevealMs,
        easing: MOTION_EASE.viewTransition,
        pseudoElement: "::view-transition-new(root)",
      },
    );
  }).catch(() => {
    // Fallback already applied
  });
}

/**
 * Horizontal error shake animation (`bo` pattern).
 */
export function shakeElement(el: HTMLElement | null): void {
  if (!el || isReducedMotion()) return;
  gsap.fromTo(
    el,
    { x: 0 },
    {
      keyframes: { x: [...MOTION_OFFSET.shakeKeyframesX] },
      duration: MOTION_DURATION.errorShake,
      ease: "power2.out",
      clearProps: "transform",
    },
  );
}
