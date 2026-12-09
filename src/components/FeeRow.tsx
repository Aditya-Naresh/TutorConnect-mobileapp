import { router } from "expo-router";
import { View } from "react-native";
import { fmtDate, fmtMoney } from "@/lib/format";
import type { Fee } from "@/lib/types";
import { Badge, ListItem, Text } from "./ui";

export function FeeBadge({ fee }: { fee: Fee }) {
  if (fee.status === "PAID") return <Badge label="Paid" tone="green" />;
  if (fee.status === "WAIVED") return <Badge label="Waived" />;
  if (fee.is_overdue) return <Badge label={`${fee.days_overdue}d overdue`} tone="red" />;
  return <Badge label="Pending" tone="amber" />;
}

export function FeeRow({ fee: f, showStudent }: { fee: Fee; showStudent?: boolean }) {
  return (
    <ListItem
      title={showStudent ? f.student.full_name : f.title}
      subtitle={`${showStudent ? `${f.title} · ` : ""}${f.status === "PAID" ? `Paid ${fmtDate(f.paid_on)}` : `Due ${fmtDate(f.due_date)}`}${
        f.flip_count > 0 && f.status === "PENDING" ? ` · moved from ${fmtDate(f.original_due_date)}` : ""
      }`}
      right={
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <Text variant="label">{fmtMoney(f.amount)}</Text>
          <FeeBadge fee={f} />
        </View>
      }
      onPress={() => router.push(`/fees/${f.id}`)}
    />
  );
}
