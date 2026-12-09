import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Avatar, Badge, EmptyState, ErrorState, Input, ListItem, Loading, Screen } from "@/components/ui";
import { fromNow, ROLE_LABEL } from "@/lib/format";
import { useChatContacts } from "@/lib/queries";

export default function ChatContactsScreen() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const { data, isLoading, error, refetch, isRefetching } = useChatContacts(debounced || undefined);

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Input placeholder="Search people" value={search} onChangeText={setSearch} />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState title="No contacts" description="People you can message appear here." />
      ) : (
        data.map((c) => (
          <ListItem
            key={c.user.id}
            title={c.user.full_name}
            subtitle={`${ROLE_LABEL[c.user.role]}${c.last_message_at ? ` · ${fromNow(c.last_message_at)}` : ""}`}
            left={<Avatar name={c.user.full_name} src={c.user.profile_pic} />}
            right={c.unseen_count ? <Badge label={String(c.unseen_count)} tone="red" /> : undefined}
            onPress={() => router.push(`/chat/${c.user.id}`)}
          />
        ))
      )}
    </Screen>
  );
}
