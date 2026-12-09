import { router, Stack, useLocalSearchParams } from "expo-router";
import { UserPlus } from "lucide-react-native";
import { Pressable } from "react-native";
import { UsersList, type UsersView } from "@/components/UsersList";
import { colors } from "@/lib/theme";
import { useMe } from "@/store/auth";

const TITLES: Record<UsersView, string> = { STUDENT: "Students", TUTOR: "Tutors", STAFF: "Staff" };

/** /users?role=STUDENT|TUTOR|STAFF (staff is admin-only). */
export default function UsersScreen() {
  const me = useMe();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const raw = (role?.toUpperCase() ?? "STUDENT") as UsersView;
  const view: UsersView = raw === "STAFF" && me.role !== "ADMIN" ? "STUDENT" : TITLES[raw] ? raw : "STUDENT";
  const canCreate = me.role === "ADMIN" || (me.role === "SALES" && view === "STUDENT");
  const newRole = view === "STAFF" ? "COORDINATOR" : view;

  return (
    <>
      <Stack.Screen
        options={{
          title: TITLES[view],
          headerRight: canCreate
            ? () => (
                <Pressable onPress={() => router.push(`/users/new?role=${newRole}`)} hitSlop={10} accessibilityLabel="Add">
                  <UserPlus size={22} color={colors.brand} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <UsersList view={view} />
    </>
  );
}
