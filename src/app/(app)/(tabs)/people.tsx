import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { UserPlus } from "lucide-react-native";
import { Pressable } from "react-native";
import { UsersList } from "@/components/UsersList";
import { colors } from "@/lib/theme";
import { useMe } from "@/store/auth";

/** Students tab for Admin, Sales and Coordinator. */
export default function PeopleScreen() {
  const me = useMe();
  const canCreate = me.role === "ADMIN" || me.role === "SALES";
  return (
    <>
      <Tabs.Screen
        options={{
          title: "Students",
          headerRight: canCreate
            ? () => (
                <Pressable onPress={() => router.push("/users/new?role=STUDENT")} hitSlop={10} style={{ marginRight: 16 }} accessibilityLabel="Add student">
                  <UserPlus size={22} color={colors.brand} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <UsersList view="STUDENT" />
    </>
  );
}
