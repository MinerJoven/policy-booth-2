import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { LEGAL_DISCLAIMER } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface DisclaimerBannerProps {
  tone?: "neutral" | "warning" | "danger";
  children?: React.ReactNode;
  className?: string;
}

const TONE_MAP = {
  neutral: {
    wrap: "border-line bg-white text-sub",
    icon: Info,
    iconColor: "text-policy-green"
  },
  warning: {
    wrap: "border-amber-200 bg-policy-gold-soft text-amber-900",
    icon: AlertTriangle,
    iconColor: "text-policy-gold"
  },
  danger: {
    wrap: "border-red-200 bg-policy-red-soft text-red-900",
    icon: ShieldAlert,
    iconColor: "text-policy-red"
  }
} as const;

export function DisclaimerBanner({
  tone = "neutral",
  children,
  className
}: DisclaimerBannerProps) {
  const cfg = TONE_MAP[tone];
  const Icon = cfg.icon;

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-card border px-4 py-3 text-xs leading-6 sm:text-sm",
        cfg.wrap,
        className
      )}
    >
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", cfg.iconColor)} />
      <div>{children ?? LEGAL_DISCLAIMER}</div>
    </div>
  );
}
