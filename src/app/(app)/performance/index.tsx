import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { Badge, EmptyState, ErrorState, Input, ListItem, Loading, Screen, Segmented, Text } from "@/components/ui";
import { CATEGORY_LABEL, fmtPct, fromNow } from "@/lib/format";
import { usePerformanceOverview } from "@/lib/queries";
import { CATEGORY_TONE } from "@/lib/theme";
import { CATEGORIES, type Category } from "@/lib/types";
import { View } from "react-native";

export default function PerformanceOverviewScreen() {
  const [category, setCategory] = useState<Category | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  const { data, isLoading, error, refetch, isRefetching } = usePerformanceOverview({ category: category === "ALL" ? undefined : category, search: debounced || undefined });

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: "Performance" }} />
      <Input placeholder="Search students" value={search} onChangeText={setSearch} />
      <Segmented scroll value={category} onChange={setCategory} options={[{ value: "ALL" as const, label: "All" }, ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))]} />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState title="No students here" />
      ) : (
        data.map((s) => (
          <ListItem
            key={s.id}
            title={s.full_name}
            subtitle={`${s.grade ? `Grade ${s.grade} · ` : ""}${s.performance_updated_at ? `updated ${fromNow(s.performance_updated_at)}` : "not assessed yet"}`}
            right={
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <Text variant="label">{fmtPct(s.performance_score)}</Text>
                <Badge label={CATEGORY_LABEL[s.category]} tone={CATEGORY_TONE[s.category]} />
              </View>
            }
            onPress={() => router.push(`/performance/${s.id}`)}
          />
        ))
      )}
    </Screen>
  );
}
