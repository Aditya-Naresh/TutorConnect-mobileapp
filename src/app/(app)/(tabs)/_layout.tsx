import { Tabs } from "expo-router/js-tabs";
import { CalendarDays, ClipboardCheck, LayoutDashboard, Menu, MessageSquare, Users } from "lucide-react-native";
import { useRealtime } from "@/components/Realtime";
import { ACADEMIC_VIEWERS, can, MANAGERS } from "@/lib/roles";
import { colors } from "@/lib/theme";
import { useMe } from "@/store/auth";

export default function TabsLayout() {
  const me = useMe();
  const { unreadChats } = useRealtime();
  const hide = (allowed: boolean) => (allowed ? {} : { href: null });

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        headerTitleStyle: { color: colors.text },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} /> }} />
      <Tabs.Screen
        name="sessions"
        options={{ title: "Sessions", tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} />, ...hide(can(me.role, ACADEMIC_VIEWERS)) }}
      />
      <Tabs.Screen
        name="tests"
        options={{ title: "Tests", tabBarIcon: ({ color, size }) => <ClipboardCheck color={color} size={size} />, ...hide(me.role === "TUTOR" || me.role === "STUDENT") }}
      />
      <Tabs.Screen
        name="people"
        options={{ title: "Students", tabBarIcon: ({ color, size }) => <Users color={color} size={size} />, ...hide(can(me.role, MANAGERS)) }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Messages",
          tabBarIcon: ({ color, size }) => <MessageSquare color={color} size={size} />,
          tabBarBadge: unreadChats || undefined,
        }}
      />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }} />
    </Tabs>
  );
}
