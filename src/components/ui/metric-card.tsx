import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number | React.ReactNode;
  subtitle?: string;
  icon: LucideIcon;
  badge?: {
    label: string;
    sentiment?: "positive" | "negative" | "neutral" | "info";
  };
  accentColor?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  onClick?: () => void;
  isActive?: boolean;
  actionHint?: string;
  className?: string;
  children?: React.ReactNode;
}

const ACCENT_THEMES = {
  cyan: {
    iconGrad: "linear-gradient(135deg, #0F2B7B 0%, #2563EB 55%, #00D2FF 100%)",
    glow: "rgba(0, 210, 255, 0.22)",
  },
  violet: {
    iconGrad: "linear-gradient(135deg, #0A2463 0%, #3730A3 55%, #818CF8 100%)",
    glow: "rgba(99, 102, 241, 0.22)",
  },
  emerald: {
    iconGrad: "linear-gradient(135deg, #0F766E 0%, #0D9488 55%, #2DD4BF 100%)",
    glow: "rgba(45, 212, 191, 0.24)",
  },
  amber: {
    iconGrad: "linear-gradient(135deg, #B45309 0%, #D97706 55%, #F59E0B 100%)",
    glow: "rgba(245, 158, 11, 0.2)",
  },
  rose: {
    iconGrad: "linear-gradient(135deg, #9F1239 0%, #E11D48 55%, #FB7185 100%)",
    glow: "rgba(244, 63, 94, 0.2)",
  },
} as const;

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  accentColor = "cyan",
  onClick,
  isActive,
  actionHint,
  className,
  children,
}: MetricCardProps) {
  const theme = ACCENT_THEMES[accentColor];

  const badgeClass =
    badge?.sentiment === "positive"
      ? "border-teal-400/45 bg-teal-500/12 text-teal-900"
      : badge?.sentiment === "negative"
        ? "border-rose-400/45 bg-rose-500/12 text-rose-900"
        : badge?.sentiment === "info"
          ? "border-blue-400/45 bg-blue-500/12 text-blue-950"
          : "border-slate-300/65 bg-white/65 text-[#4B5D82]";

  const badgeDot =
    badge?.sentiment === "positive"
      ? "bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.75)]"
      : badge?.sentiment === "negative"
        ? "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]"
        : badge?.sentiment === "info"
          ? "bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.75)]"
          : "bg-slate-400";

  const containerClass = cn(
    "glass-panel glass-panel-hover p-4 sm:p-5 relative overflow-hidden h-full flex flex-col justify-between min-w-0 text-left w-full transition-all duration-200",
    onClick && "cursor-pointer",
    onClick && isActive && "ring-2 ring-[#2563EB] border-[#2563EB]/70 shadow-[0_14px_30px_-10px_rgba(37,99,235,0.35)] bg-white/95 scale-[1.01]",
    onClick && !isActive && "opacity-90 hover:opacity-100 hover:border-[#2563EB]/50",
    className
  );

  const innerContent = (
    <>
      <div
        aria-hidden="true"
        style={{ background: theme.glow }}
        className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full blur-[48px]"
      />
      <div
        aria-hidden="true"
        style={{ background: theme.glow }}
        className="pointer-events-none absolute -bottom-12 left-8 h-28 w-44 rounded-full opacity-55 blur-[56px]"
      />

      <div className="relative z-10 w-full">
        <div className="flex items-center justify-between gap-2.5 mb-3">
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-[11px] uppercase tracking-[0.09em] leading-tight font-extrabold text-[#4B5D82]">
              {title}
            </span>
            {actionHint && (
              <span
                className={cn(
                  "text-[10px] font-extrabold uppercase tracking-wider",
                  isActive ? "text-[#2563EB]" : "text-[#64748B]"
                )}
              >
                {actionHint}
              </span>
            )}
          </div>
          <div
            style={{ background: theme.iconGrad }}
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-white shadow-[0_10px_22px_-6px_rgba(15,43,123,0.45)] ring-2 ring-white/80"
          >
            <Icon className="w-4 h-4 stroke-[2.3]" />
          </div>
        </div>

        {typeof value === "string" || typeof value === "number" ? (
          <div className="text-xl sm:text-2xl lg:text-[1.85rem] font-extrabold font-heading text-[#081940] mb-1.5 tracking-tight tabular-nums break-words">
            {value}
          </div>
        ) : (
          <div className="mb-1.5">{value}</div>
        )}

        {(subtitle || badge) && (
          <div className="flex flex-col items-start gap-1.5 pt-1">
            {badge && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-bold px-2.5 py-0.5 rounded-full text-[11px] border backdrop-blur-md",
                  badgeClass
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", badgeDot)} />
                <span>{badge.label}</span>
              </span>
            )}
            {subtitle && (
              <span className="text-xs text-[#52658B] font-semibold leading-snug">
                {subtitle}
              </span>
            )}
          </div>
        )}
      </div>

      {children && <div className="relative z-10 mt-3 w-full">{children}</div>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={Boolean(isActive)}
        className={containerClass}
      >
        {innerContent}
      </button>
    );
  }

  return <div className={containerClass}>{innerContent}</div>;
}
