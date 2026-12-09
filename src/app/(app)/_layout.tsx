import { Stack } from "expo-router";
import { RealtimeProvider } from "@/components/Realtime";
import { colors } from "@/lib/theme";

export default function AppLayout() {
  return (
    <RealtimeProvider>
      <Stack
        screenOptions={{
          headerTintColor: colors.brand,
          headerTitleStyle: { color: colors.text },
          headerStyle: { backgroundColor: colors.card },
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sessions/[id]/room" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack>
    </RealtimeProvider>
  );
}
