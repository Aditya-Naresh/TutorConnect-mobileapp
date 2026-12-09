import { router, type Href } from "expo-router";
import { BarChart3, Bell, BookOpen, ChevronRight, ClipboardCheck, FileText, GraduationCap, LogOut, UserCog, UserRound, Users, Wallet } from "lucide-react-native";
import { View } from "react-native";
import { confirm } from "@/components/forms";
import { useRealtime } from "@/components/Realtime";
import { Avatar, Badge, Card, Divider, ListItem, Screen, Text, type IconType } from "@/components/ui";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { colors } from "@/lib/theme";
import type { Role } from "@/lib/types";
import { useAuth, useMe } from "@/store/auth";

interface Item {
  href: Href;
  label: string;
  icon: IconType;
}

const notes: Item = { href: "/notes", label: "Notes", icon: BookOpen };
const exams: Item = { href: "/exam-papers", label: "Exam papers", icon: FileText };
const fees: Item = { href: "/fees", label: "Fees", icon: Wallet };
const performance: Item = { href: "/performance", label: "Performance", icon: BarChart3 };
const tutors: Item = { href: "/users?role=TUTOR", label: "Tutors", icon: Users };

// Everything that isn't already a tab, per role (mirrors the web sidebar).
const MORE: Record<Role, Item[]> = {
  ADMIN: [tutors, { href: "/users?role=STAFF", label: "Staff", icon: UserCog }, performance, exams, fees, notes, { href: "/tests", label: "Tests", icon: ClipboardCheck }],
  SALES: [tutors],
  COORDINATOR: [fees, performance, exams, notes, { href: "/tests", label: "Tests", icon: ClipboardCheck }],
  TUTOR: [{ href: "/my-students", label: "My students", icon: GraduationCap }, notes, exams, performance],
  STUDENT: [notes, exams, { href: "/performance/me", label: "My progress", icon: BarChart3 }, fees],
};

export default function MoreScreen() {
  const me = useMe();
  const { unreadNotifications } = useRealtime();

  const signOut = () =>
    confirm({
      title: "Sign out?",
      confirmLabel: "Sign out",
      danger: true,
      onConfirm: () => {
        const { refresh, clear } = useAuth.getState();
        if (refresh) api.post("/accounts/logout/", { refresh }).catch(() => undefined);
        clear();
      },
    });

  const row = (item: Item, right?: React.ReactNode) => (
    <ListItem
      key={item.label}
      title={item.label}
      left={<item.icon size={20} color={colors.brand} />}
      right={right ?? <ChevronRight size={18} color={colors.faint} />}
      onPress={() => router.push(item.href)}
    />
  );

  return (
    <Screen>
      <Card onPress={() => router.push("/profile")} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar name={me.full_name} src={me.profile_pic} size={52} />
        <View style={{ flex: 1 }}>
          <Text variant="heading">{me.full_name}</Text>
          <Text variant="muted">{me.email}</Text>
        </View>
        <Badge label={ROLE_LABEL[me.role]} tone="blue" />
      </Card>
      {row(
        { href: "/notifications", label: "Notifications", icon: Bell },
        unreadNotifications ? <Badge label={String(unreadNotifications)} tone="red" /> : undefined,
      )}
      {MORE[me.role].map((item) => row(item))}
      <Divider />
      {row({ href: "/profile", label: "Profile & password", icon: UserRound })}
      <ListItem title="Sign out" left={<LogOut size={20} color={colors.danger} />} onPress={signOut} />
    </Screen>
  );
}
