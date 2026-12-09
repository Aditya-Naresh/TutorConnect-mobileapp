import { router, Stack } from "expo-router";
import { View } from "react-native";
import { Avatar, Badge, EmptyState, ErrorState, ListItem, Loading, Screen, Text } from "@/components/ui";
import { CATEGORY_LABEL, fmtPct } from "@/lib/format";
import { useMyStudents } from "@/lib/queries";
import { CATEGORY_TONE } from "@/lib/theme";

export default function MyStudentsScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useMyStudents();
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: "My students" }} />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState title="No students assigned yet" description="The centre assigns students to you." />
      ) : (
        data.map((s) => (
          <ListItem
            key={s.id}
            title={s.full_name}
            subtitle={`${s.grade ? `Grade ${s.grade} · ` : ""}${s.subjects.join(", ") || "All subjects"}`}
            left={<Avatar name={s.full_name} src={s.profile_pic} />}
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
