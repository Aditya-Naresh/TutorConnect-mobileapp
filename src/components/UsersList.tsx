import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Avatar, Badge, Button, EmptyState, ErrorState, Input, ListItem, Loading, Screen, Segmented, Text } from "@/components/ui";
import { CATEGORY_LABEL, ROLE_LABEL } from "@/lib/format";
import { useUsers, type UserFilters } from "@/lib/queries";
import { CATEGORY_TONE } from "@/lib/theme";
import type { User } from "@/lib/types";

export type UsersView = "STUDENT" | "TUTOR" | "STAFF";
const PAGE = 30;

function subtitle(u: User, view: UsersView) {
  if (view === "STUDENT") {
    const tutors = u.tutors.map((t) => t.full_name).join(", ");
    return `${u.student_profile?.grade ? `Grade ${u.student_profile.grade} · ` : ""}${tutors || "No tutor yet"}`;
  }
  if (view === "TUTOR") return `${u.student_count} student${u.student_count === 1 ? "" : "s"}${u.subjects.length ? ` · ${u.subjects.map((s) => s.name).join(", ")}` : ""}`;
  return `${ROLE_LABEL[u.role]} · ${u.email}`;
}

/** Paged, searchable list of students, tutors or staff (managers only). */
export function UsersList({ view, header }: { view: UsersView; header?: React.ReactNode }) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState<"all" | "unassigned" | "blocked">("all");
  const [pages, setPages] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPages(1), [debounced, filter, view]);

  const filters: UserFilters = {
    ...(view === "STAFF" ? { staff: true } : { role: view }),
    search: debounced || undefined,
    unassigned: filter === "unassigned" || undefined,
    blocked: filter === "blocked" || undefined,
    page: 1,
    page_size: PAGE * pages,
  };
  const { data, isLoading, isFetching, error, refetch, isRefetching } = useUsers(filters);

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {header}
      <Input placeholder={`Search ${view === "STAFF" ? "staff" : view === "TUTOR" ? "tutors" : "students"}`} value={search} onChangeText={setSearch} autoCapitalize="none" />
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          ...(view === "STUDENT" ? [{ value: "unassigned" as const, label: "No tutor" }] : []),
          { value: "blocked", label: "Blocked" },
        ]}
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.items.length ? (
        <EmptyState title="Nobody here" />
      ) : (
        <>
          <Text variant="small">{data.count} total</Text>
          {data.items.map((u) => (
            <ListItem
              key={u.id}
              title={u.full_name}
              subtitle={subtitle(u, view)}
              left={<Avatar name={u.full_name} src={u.profile_pic} />}
              right={
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  {u.is_blocked ? <Badge label="Blocked" tone="red" /> : !u.is_verified ? <Badge label="Invited" tone="amber" /> : null}
                  {view === "STUDENT" && u.student_profile ? <Badge label={CATEGORY_LABEL[u.student_profile.category]} tone={CATEGORY_TONE[u.student_profile.category]} /> : null}
                </View>
              }
              onPress={() => router.push(`/users/${u.id}`)}
            />
          ))}
          {data.items.length < data.count ? <Button variant="secondary" title="Load more" loading={isFetching} onPress={() => setPages((p) => p + 1)} /> : null}
        </>
      )}
    </Screen>
  );
}
