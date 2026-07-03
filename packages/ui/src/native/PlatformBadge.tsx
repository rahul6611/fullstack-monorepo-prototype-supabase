import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "@repo/utils";

export interface PlatformBadgeProps {
  label: string;
}

/** Shared badge — React Native implementation */
export function PlatformBadge({ label }: PlatformBadgeProps) {
  return (
    <View style={styles.badge}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  text: {
    color: colors.text,
    fontSize: typography.fontSize.sm,
    fontWeight: "600",
  },
});
