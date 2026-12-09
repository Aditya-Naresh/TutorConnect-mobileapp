import { Tabs } from "expo-router/js-tabs";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SessionCard } from "@/components/SessionCard";
import { SessionForm } from "@/components/SessionForm";
import { EmptyState, ErrorState, Loading, Screen, Segmented, Text } from "@/components/ui";
import { dayjs } from "@/lib/format";
import { useSessions, type SessionFilters } from "@/lib/queries";
import { colors } from "@/lib/theme";
import type { Session } from "@/lib/types";
import { useMe } from "@/store/auth";

type View_ = "upcoming" | "past" | "cancelled";

const FILTERS: Record<View_, SessionFilters> = {
  upcoming: { upcoming: true },
  past: { past: true },
  cancelled: { status: "CANCELLED" },
};

/** Groups sessions by calendar day, preserving the API's order. */
function byDay(sessions: Session[]) {
  const groups: { day: string; items: Session[] }[] = [];
  for (const s of sessions) {
    const day = dayjs(s.start_time).format("YYYY-MM-DD");
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(s);
    else groups.push({ day, items: [s] });
  }
  return groups;
}

const dayLabel = (day: string) => {
  const d = dayjs(day);
  if (d.isSame(dayjs(), "day")) return "Today";
  if (d.isSame(dayjs().add(1, "day"), "day")) return "Tomorrow";
  if (d.isSame(dayjs().subtract(1, "day"), "day")) return "Yesterday";
  return d.format("dddd, D MMM");
};

export default function SessionsScreen() {
  const me = useMe();
  const [view, setView] = useState<View_>("upcoming");
  const [creating, setCreating] = useState(false);
  const { data, isLoading, error, refetch, isRefetching } = useSessions(FILTERS[view]);

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Tabs.Screen
        options={{
          headerRight:
            me.role === "TUTOR"
              ? () => (
                  <Pressable onPress={() => setCreating(true)} hitSlop={10} style={{ marginRight: 16 }} accessibilityLabel="Schedule a session">
                    <Plus size={24} color={colors.brand} />
                  </Pressable>
                )
              : undefined,
        }}
      />
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
          { value: "cancelled", label: "Cancelled" },
        ]}
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState title={view === "upcoming" ? "Nothing scheduled" : "No sessions here"} description={me.role === "TUTOR" && view === "upcoming" ? "Tap + to schedule a session." : undefined} />
      ) : (
        byDay(data).map((g) => (
          <View key={g.day} style={{ gap: 8 }}>
            <Text variant="small" style={{ fontWeight: "600", marginTop: 4 }}>
              {dayLabel(g.day).toUpperCase()}
            </Text>
            {g.items.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </View>
        ))
      )}
      <SessionForm open={creating} onClose={() => setCreating(false)} />
    </Screen>
  );
}
