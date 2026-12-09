import { Stack } from "expo-router";
import { Pressable, View } from "react-native";
import { openLink } from "@/components/Realtime";
import { Button, Card, EmptyState, ErrorState, Loading, Row, Screen, Text } from "@/components/ui";
import { fromNow } from "@/lib/format";
import { useNotificationMutations, useNotifications } from "@/lib/queries";
import { colors } from "@/lib/theme";

export default function NotificationsScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useNotifications();
  const { markRead, markAll } = useNotificationMutations();

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: "Notifications", headerRight: () => (data?.unread_count ? <Button small variant="ghost" title="Mark all read" onPress={() => markAll.mutate()} /> : null) }} />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.results.length ? (
        <EmptyState title="You're all caught up" />
      ) : (
        data.results.map((n) => (
          <Pressable
            key={n.id}
            onPress={() => {
              if (!n.is_read) markRead.mutate(n.id);
              if (n.link) openLink(n.link);
            }}
          >
            <Card style={{ backgroundColor: n.is_read ? colors.card : colors.brandSoft }}>
              <Row style={{ alignItems: "flex-start" }}>
                {!n.is_read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand, marginTop: 6 }} /> : null}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text>{n.message}</Text>
                  <Text variant="small">{fromNow(n.timestamp)}</Text>
                </View>
              </Row>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
