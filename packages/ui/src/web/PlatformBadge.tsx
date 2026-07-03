import { colors, radius, typography } from "@repo/utils";

export interface PlatformBadgeProps {
  label: string;
}

/** Shared badge — web implementation */
export function PlatformBadge({ label }: PlatformBadgeProps) {
  return (
    <span
      style={{
        display: "inline-block",
        background: colors.primary,
        color: colors.text,
        padding: "2px 8px",
        borderRadius: radius.full,
        fontSize: typography.fontSize.sm,
        fontWeight: 600,
      }}
    >
      {label}
    </span>
  );
}
