import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Switch } from "react-native";
import { Select } from "@/components/forms";
import { cleanProfile, emptyProfile, StudentProfileForm } from "@/components/StudentProfileForm";
import { Button, Card, Input, Row, Screen, Section, Text } from "@/components/ui";
import { toApiError } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { useUserMutations, useUsers } from "@/lib/queries";
import { colors } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { Role, StudentProfileInput } from "@/lib/types";
import { useMe } from "@/store/auth";

const CREATABLE: Partial<Record<Role, Role[]>> = {
  ADMIN: ["STUDENT", "TUTOR", "SALES", "COORDINATOR", "ADMIN"],
  SALES: ["STUDENT"],
};

export default function NewUserScreen() {
  const me = useMe();
  const params = useLocalSearchParams<{ role?: string }>();
  const roles = CREATABLE[me.role] ?? [];
  const [role, setRole] = useState<Role | null>(roles.includes(params.role as Role) ? (params.role as Role) : (roles[0] ?? null));
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [sendInvite, setSendInvite] = useState(true);
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<StudentProfileInput>(emptyProfile);
  const [tutorIds, setTutorIds] = useState<number[]>([]);
  const [subjects, setSubjects] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const tutors = useUsers({ role: "TUTOR", blocked: false, page_size: 200 }, role === "STUDENT");
  const { create } = useUserMutations();

  if (!roles.length) return <Text style={{ padding: 16 }}>You can't create accounts.</Text>;

  const save = async () => {
    const e: Record<string, string> = {};
    if (!role) e.role = "Choose a role";
    if (!firstName.trim()) e.first_name = "Required";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = "Enter a valid email";
    if (!sendInvite && password.length < 8) e.password = "At least 8 characters";
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      const user = await create.mutateAsync({
        role: role!,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim().toLowerCase(),
        phone_number: phone.trim() || null,
        password: sendInvite ? null : password,
        student_profile: role === "STUDENT" ? cleanProfile(profile) : null,
        tutor_ids: role === "STUDENT" ? tutorIds : [],
        subjects: role === "TUTOR" ? subjects.split(",").map((s) => s.trim()).filter(Boolean) : [],
      });
      toast.success(sendInvite ? `Account created. Invite sent to ${user.email}.` : "Account created.");
      router.replace(`/users/${user.id}`);
    } catch (err) {
      const fe = toApiError(err).fieldErrors;
      setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v.join(" ")])));
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: roles.length === 1 ? `New ${ROLE_LABEL[roles[0]!].toLowerCase()}` : "New account" }} />
      <Card style={{ gap: 12 }}>
        {roles.length > 1 ? <Select label="Role" value={role} onChange={setRole} options={roles.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} error={errors.role} /> : null}
        <Input label="First name" value={firstName} onChangeText={setFirstName} error={errors.first_name} />
        <Input label="Last name" value={lastName} onChangeText={setLastName} />
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={errors.email} />
        <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={errors.phone_number} />
        <Row style={{ justifyContent: "space-between" }}>
          <Text style={{ flex: 1 }}>Email an invite so they set their own password</Text>
          <Switch value={sendInvite} onValueChange={setSendInvite} trackColor={{ true: colors.brand }} />
        </Row>
        {!sendInvite ? <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry error={errors.password} /> : null}
      </Card>
      {role === "STUDENT" ? (
        <>
          <Section title="Tutors">
            <Select multiple label="Assign tutors (optional)" value={tutorIds} onChange={setTutorIds} searchable options={(tutors.data?.items ?? []).map((t) => ({ value: t.id, label: t.full_name, hint: t.subjects.map((s) => s.name).join(", ") }))} />
          </Section>
          <Section title="Student details">
            <Card style={{ gap: 12 }}>
              <StudentProfileForm value={profile} onChange={setProfile} />
            </Card>
          </Section>
        </>
      ) : null}
      {role === "TUTOR" ? <Input label="Subjects" hint="Comma separated, e.g. Maths, Physics" value={subjects} onChangeText={setSubjects} /> : null}
      <Button title="Create account" onPress={save} loading={create.isPending} />
    </Screen>
  );
}
