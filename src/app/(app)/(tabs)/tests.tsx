import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Badge, EmptyState, ErrorState, ListItem, Loading, Screen, Segmented, Text } from "@/components/ui";
import { fmtDateTime, fmtPct } from "@/lib/format";
import { useTests } from "@/lib/queries";
import { colors } from "@/lib/theme";
import type { TestSummary } from "@/lib/types";
import { useMe } from "@/store/auth";

type State = "pending" | "completed" | "all";

function status(t: TestSummary) {
  if (!t.is_published) return <Badge label="Draft" />;
  if (t.attempt?.submitted_at) return <Text variant="label">{fmtPct(t.attempt.percentage)}</Text>;
  if (t.attempt) return <Badge label="In progress" tone="blue" />;
  return <Badge label="Not taken" tone="amber" />;
}

export default function TestsScreen() {
  const me = useMe();
  const isStudent = me.role === "STUDENT";
  const [state, setState] = useState<State>(isStudent ? "pending" : "all");
  const { data, isLoading, error, refetch, isRefetching } = useTests(state === "all" ? {} : { state });

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Tabs.Screen
        options={{
          headerRight:
            me.role === "TUTOR"
              ? () => (
                  <Pressable onPress={() => router.push("/tests/new")} hitSlop={10} style={{ marginRight: 16 }} accessibilityLabel="New test">
                    <Plus size={24} color={colors.brand} />
                  </Pressable>
                )
              : undefined,
        }}
      />
      <Segmented
        value={state}
        onChange={setState}
        options={[
          { value: "pending", label: isStudent ? "To take" : "Pending" },
          { value: "completed", label: "Completed" },
          { value: "all", label: "All" },
        ]}
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState title={state === "pending" && isStudent ? "No tests to take" : "No tests yet"} description={me.role === "TUTOR" ? "Create a test after a session to check understanding." : undefined} />
      ) : (
        data.map((t) => (
          <ListItem
            key={t.id}
            title={t.title}
            subtitle={
              <View style={{ gap: 2 }}>
                <Text variant="small" numberOfLines={1}>
                  {[t.subject, t.topic].filter(Boolean).join(" · ") || "—"}
                </Text>
                <Text variant="small" numberOfLines={1}>
                  {isStudent ? t.tutor.full_name : t.student.full_name} · {t.question_count} questions{t.due_at ? ` · due ${fmtDateTime(t.due_at)}` : ""}
                </Text>
              </View>
            }
            right={status(t)}
            onPress={() => router.push(`/tests/${t.id}`)}
          />
        ))
      )}
    </Screen>
  );
}
