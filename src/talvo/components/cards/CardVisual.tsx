import React, { useLayoutEffect, useRef } from "react";
import type { CardTheme, CorporateCard } from "../../types/crm";
import { gsap, isReducedMotion, MOTION_EASE, q } from "../../motion/config";

const THEME_STYLES: Record<CardTheme, { bg: string; text: string; muted: string }> = {
  ink: {
    bg: "linear-gradient(135deg, #0d1b53 0%, #070d1b 58%, #101738 100%)",
    text: "#f4f6fc",
    muted: "rgba(231,236,250,0.68)",
  },
  citron: {
    bg: "linear-gradient(135deg, #ff526e 0%, #ff2044 55%, #ed0039 100%)",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.82)",
  },
  lavender: {
    bg: "linear-gradient(135deg, #334bc0 0%, #172483 60%, #0d1b53 100%)",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.76)",
  },
  sky: {
    bg: "linear-gradient(135deg, #5da4ef 0%, #377fd2 60%, #2464b0 100%)",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.72)",
  },
  teal: {
    bg: "linear-gradient(135deg, #2cb9a9 0%, #129182 60%, #0c6f64 100%)",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.72)",
  },
  rose: {
    bg: "linear-gradient(135deg, #eb6c83 0%, #d34660 60%, #b32f48 100%)",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.75)",
  },
};

export const CorporateCardVisual: React.FC<{
  card: CorporateCard;
  revealNumber?: boolean;
  compact?: boolean;
  className?: string;
}> = ({ card, revealNumber = false, compact = false, className = "" }) => {
  const palette = THEME_STYLES[card.theme] ?? THEME_STYLES.ink;

  return (
    <div
      style={{ background: palette.bg, color: palette.text }}
      className={`relative rounded-[18px] overflow-hidden select-none shadow-[0_14px_30px_-14px_rgba(0,0,0,0.4)] ${
        compact ? "p-4 min-h-[156px]" : "p-5 min-h-[184px]"
      } flex flex-col justify-between ${card.frozen ? "grayscale-[0.65] opacity-80" : ""} ${className}`}
    >
      {/* Subtle diagonal glass sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full opacity-20"
        style={{ background: "radial-gradient(circle, #ffffff 0%, transparent 70%)" }}
      />

      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center text-[10px] font-bold">
            t
          </span>
          <span className="text-[14px] font-extrabold tracking-tight">talvo</span>
        </div>
        <span
          style={{ color: palette.muted }}
          className="text-[10px] font-mono-num font-semibold tracking-[0.14em] uppercase"
        >
          {card.frozen ? "CONGELADO" : card.card_type === "virtual" ? "VIRTUAL" : "DÉBITO"}
        </span>
      </div>

      {/* Gold EMV chip */}
      <div className="my-2 relative z-10">
        <div className="w-9 h-7 rounded-[6px] bg-gradient-to-br from-[#e7cf7a] via-[#d3b154] to-[#a78630] border border-black/15 relative overflow-hidden">
          <div className="absolute inset-x-0 top-1/2 h-[1px] bg-black/20" />
          <div className="absolute inset-y-0 left-1/3 w-[1px] bg-black/20" />
          <div className="absolute inset-y-0 right-1/3 w-[1px] bg-black/20" />
        </div>
      </div>

      <div className="relative z-10 space-y-2.5">
        <div className="font-mono-num text-[15px] tracking-[0.18em] font-semibold">
          {revealNumber ? `4532 8910 3412 ${card.last4}` : `••••  ${card.last4}`}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <div
              style={{ color: palette.muted }}
              className="text-[9px] font-mono-num uppercase tracking-[0.12em] truncate"
            >
              {card.label}
            </div>
            <div className="text-[13px] font-bold truncate">{card.holder_name}</div>
          </div>
          <div className="text-right shrink-0">
            <div style={{ color: palette.muted }} className="text-[9px] font-mono-num uppercase tracking-[0.12em]">
              VAL
            </div>
            <div className="text-[12px] font-mono-num font-semibold">{card.exp_date}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Interactive Stacked Card Deck for Overview (click to bring next card forward with GSAP spring)
 */
export const InteractiveCardDeck: React.FC<{
  cards: CorporateCard[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
}> = ({ cards, activeIndex, onSelectIndex }) => {
  const deckRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!deckRef.current || isReducedMotion()) return;
    const front = deckRef.current.querySelector("[data-front-card='true']");
    if (front) {
      gsap.fromTo(
        front,
        { y: 10, scale: 0.96 },
        { y: 0, scale: 1, duration: q(0.42), ease: MOTION_EASE.springModal, clearProps: "transform" },
      );
    }
  }, [activeIndex]);

  if (cards.length === 0) return null;

  const visibleCount = Math.min(4, cards.length);
  const ordered = Array.from({ length: visibleCount }, (_, layer) => {
    const idx = (activeIndex + layer) % cards.length;
    return { card: cards[idx], idx, layer };
  }).reverse();

  return (
    <div ref={deckRef} className="relative h-[186px] w-full pt-3">
      {ordered.map(({ card, idx, layer }) => {
        const isFront = layer === 0;
        return (
          <button
            key={card.id}
            type="button"
            data-front-card={isFront ? "true" : "false"}
            onClick={() => onSelectIndex(isFront ? (activeIndex + 1) % cards.length : idx)}
            aria-label={`Selecionar cartão ${card.label} final ${card.last4}`}
            style={{
              transform: `translate(${layer * 11}px, ${-layer * 6}px) scale(${1 - layer * 0.045})`,
              zIndex: 10 - layer,
              opacity: isFront ? 1 : Math.max(0.55, 0.92 - layer * 0.14),
            }}
            className="absolute inset-x-0 top-3 w-[88%] text-left transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--citron)] rounded-[18px]"
          >
            <CorporateCardVisual card={card} compact />
          </button>
        );
      })}
    </div>
  );
};
