import { router, Stack, useLocalSearchParams } from "expo-router";
import { BarChart3, Ban, FileText, Mail, MessageSquare, Pencil, Plus, Trash2, Wallet } from "lucide-react-native";
import { useEffect, useState } from "react";
import { confirm, Select, Sheet } from "@/components/forms";
import { cleanProfile, emptyProfile, StudentProfileForm } from "@/components/StudentProfileForm";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Input, KeyValue, ListItem, Loading, Row, Screen, Section, Text } from "@/components/ui";
import { CATEGORY_LABEL, fmtDate, fmtMoney, fmtPct, fromNow, ROLE_LABEL } from "@/lib/format";
import { useAssignmentMutations, useAssignments, useUser, useUserMutations, useUsers } from "@/lib/queries";
import { CATEGORY_TONE } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { StudentProfileInput, User } from "@/lib/types";
import { View } from "react-native";
import { useMe } from "@/store/auth";

export default function UserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const { data: user, isLoading, error, refetch, isRefetching } = useUser(Number(id));
  const { update, remove, resendInvite } = useUserMutations();
  const [editing, setEditing] = useState(false);

  if (isLoading) return <Loading />;
  if (error || !user) return <ErrorState error={error} onRetry={refetch} />;

  const isAdmin = me.role === "ADMIN";
  const canEditAccount = isAdmin || (me.role === "SALES" && user.role === "STUDENT");
  const canEditProfile = user.role === "STUDENT" && me.role !== "TUTOR";
  const canInvite = isAdmin || (me.role === "SALES" && user.role === "STUDENT");
  const p = user.student_profile;

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: user.full_name }} />
      <Card style={{ alignItems: "center", gap: 6 }}>
        <Avatar name={user.full_name} src={user.profile_pic} size={72} />
        <Text variant="title">{user.full_name}</Text>
        <Text variant="muted">{user.email}</Text>
        <Row>
          <Badge label={ROLE_LABEL[user.role]} tone="blue" />
          {user.is_blocked ? <Badge label="Blocked" tone="red" /> : null}
          {!user.is_verified ? <Badge label="Invite pending" tone="amber" /> : null}
        </Row>
      </Card>

      <Row style={{ flexWrap: "wrap" }}>
        <Button small variant="secondary" icon={MessageSquare} title="Message" onPress={() => router.push(`/chat/${user.id}`)} />
        {canEditAccount || canEditProfile ? <Button small variant="secondary" icon={Pencil} title="Edit" onPress={() => setEditing(true)} /> : null}
        {canInvite && !user.is_verified ? <Button small variant="secondary" icon={Mail} title="Resend invite" loading={resendInvite.isPending} onPress={() => resendInvite.mutate(user.id)} /> : null}
        {isAdmin && user.id !== me.id ? (
          <>
            <Button
              small
              variant="secondary"
              icon={Ban}
              title={user.is_blocked ? "Unblock" : "Block"}
              onPress={() =>
                confirm({
                  title: user.is_blocked ? `Unblock ${user.full_name}?` : `Block ${user.full_name}?`,
                  message: user.is_blocked ? undefined : "They'll be signed out and won't be able to sign in.",
                  confirmLabel: user.is_blocked ? "Unblock" : "Block",
                  danger: !user.is_blocked,
                  onConfirm: () => update.mutateAsync({ id: user.id, is_blocked: !user.is_blocked }),
                })
              }
            />
            <Button
              small
              variant="ghost"
              icon={Trash2}
              title="Delete"
              onPress={() =>
                confirm({
                  title: `Delete ${user.full_name}?`,
                  message: "This permanently removes the account and its data.",
                  confirmLabel: "Delete",
                  danger: true,
                  onConfirm: async () => {
                    await remove.mutateAsync(user.id);
                    toast.success("Account deleted");
                    router.back();
                  },
                })
              }
            />
          </>
        ) : null}
      </Row>

      <Card>
        <KeyValue label="Phone" value={user.phone_number || "—"} />
        <KeyValue label="Joined" value={fmtDate(user.date_joined)} />
        <KeyValue label="Last sign-in" value={user.last_login ? fromNow(user.last_login) : "Never"} />
        {user.created_by ? <KeyValue label="Added by" value={user.created_by.full_name} /> : null}
        {user.role === "TUTOR" && user.subjects.length ? <KeyValue label="Subjects" value={user.subjects.map((s) => s.name).join(", ")} /> : null}
      </Card>

      {p ? (
        <Section title="Student details">
          <Card>
            <KeyValue label="Performance" value={<Badge label={`${CATEGORY_LABEL[p.category]} · ${fmtPct(p.performance_score)}`} tone={CATEGORY_TONE[p.category]} />} />
            <KeyValue label="Grade" value={p.grade || "—"} />
            <KeyValue label="Board" value={p.board || "—"} />
            <KeyValue label="School" value={p.school || "—"} />
            <KeyValue label="Parent" value={[p.parent_name, p.parent_phone].filter(Boolean).join(" · ") || "—"} />
            {p.parent_email ? <KeyValue label="Parent email" value={p.parent_email} /> : null}
            <KeyValue label="Monthly fee" value={fmtMoney(p.monthly_fee)} />
            {p.address ? <KeyValue label="Address" value={p.address} /> : null}
            {p.notes && me.role !== "STUDENT" ? <KeyValue label="Notes" value={p.notes} /> : null}
          </Card>
          <Row style={{ flexWrap: "wrap" }}>
            {me.role !== "SALES" ? <Button small variant="secondary" icon={BarChart3} title="Performance" onPress={() => router.push(`/performance/${user.id}`)} /> : null}
            {me.role === "ADMIN" || me.role === "COORDINATOR" ? (
              <>
                <Button small variant="secondary" icon={Wallet} title="Fees" onPress={() => router.push(`/fees?student=${user.id}`)} />
                <Button small variant="secondary" icon={FileText} title="Exam papers" onPress={() => router.push(`/exam-papers?student=${user.id}`)} />
              </>
            ) : null}
          </Row>
        </Section>
      ) : null}

      {user.role === "STUDENT" ? <StudentAssignments user={user} canManage={me.role === "ADMIN" || me.role === "SALES"} /> : null}
      {user.role === "TUTOR" ? <TutorStudents user={user} canManage={me.role === "ADMIN" || me.role === "SALES"} /> : null}

      <EditUser user={user} open={editing} onClose={() => setEditing(false)} accountFields={canEditAccount} profileFields={canEditProfile} />
    </Screen>
  );
}

function StudentAssignments({ user, canManage }: { user: User; canManage: boolean }) {
  const { data, isLoading } = useAssignments({ student: user.id });
  const { end } = useAssignmentMutations();
  const [assigning, setAssigning] = useState(false);
  return (
    <Section title="Tutors" action={canManage ? <Button small variant="ghost" icon={Plus} title="Assign" onPress={() => setAssigning(true)} /> : undefined}>
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <EmptyState title="No tutor assigned" />
      ) : (
        data.map((a) => (
          <ListItem
            key={a.id}
            title={a.tutor.full_name}
            subtitle={`${a.subject?.name ?? "All subjects"} · since ${fmtDate(a.created_at)}`}
            left={<Avatar name={a.tutor.full_name} src={a.tutor.profile_pic} />}
            right={
              canManage ? (
                <Button small variant="ghost" title="End" onPress={() => confirm({ title: `Unassign ${a.tutor.full_name}?`, confirmLabel: "Unassign", danger: true, onConfirm: () => end.mutateAsync(a.id) })} />
              ) : undefined
            }
          />
        ))
      )}
      {canManage ? <AssignTutor studentId={user.id} open={assigning} onClose={() => setAssigning(false)} /> : null}
    </Section>
  );
}

function AssignTutor({ studentId, open, onClose }: { studentId: number; open: boolean; onClose: () => void }) {
  const { data } = useUsers({ role: "TUTOR", blocked: false, page_size: 200 }, open);
  const { create } = useAssignmentMutations();
  const [tutor, setTutor] = useState<number | null>(null);
  const [subject, setSubject] = useState<number | null>(null);
  useEffect(() => {
    if (open) {
      setTutor(null);
      setSubject(null);
    }
  }, [open]);
  const subjects = data?.items.find((t) => t.id === tutor)?.subjects ?? [];
  return (
    <Sheet
      visible={open}
      onClose={onClose}
      title="Assign a tutor"
      footer={
        <Button
          title="Assign"
          disabled={!tutor}
          loading={create.isPending}
          onPress={async () => {
            await create.mutateAsync({ student: studentId, tutor: tutor!, subject });
            toast.success("Tutor assigned");
            onClose();
          }}
        />
      }
    >
      <Select label="Tutor" value={tutor} onChange={(t) => { setTutor(t); setSubject(null); }} searchable options={(data?.items ?? []).map((t) => ({ value: t.id, label: t.full_name, hint: `${t.student_count} students` }))} />
      <Select label="Subject" value={subject} onChange={setSubject} clearable placeholder="All subjects" options={subjects.map((s) => ({ value: s.id, label: s.name }))} />
    </Sheet>
  );
}

function TutorStudents({ user, canManage }: { user: User; canManage: boolean }) {
  const { data, isLoading } = useAssignments({ tutor: user.id });
  const { end } = useAssignmentMutations();
  return (
    <Section title={`Students (${data?.length ?? 0})`}>
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <EmptyState title="No students yet" />
      ) : (
        data.map((a) => (
          <ListItem
            key={a.id}
            title={a.student.full_name}
            subtitle={a.subject?.name ?? "All subjects"}
            left={<Avatar name={a.student.full_name} src={a.student.profile_pic} />}
            onPress={() => router.push(`/users/${a.student.id}`)}
            right={
              canManage ? (
                <Button small variant="ghost" title="End" onPress={() => confirm({ title: `Unassign ${a.student.full_name}?`, confirmLabel: "Unassign", danger: true, onConfirm: () => end.mutateAsync(a.id) })} />
              ) : undefined
            }
          />
        ))
      )}
    </Section>
  );
}

function EditUser({ user, open, onClose, accountFields, profileFields }: { user: User; open: boolean; onClose: () => void; accountFields: boolean; profileFields: boolean }) {
  const { update } = useUserMutations();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [profile, setProfile] = useState<StudentProfileInput>(emptyProfile);

  useEffect(() => {
    if (!open) return;
    setFirstName(user.first_name);
    setLastName(user.last_name);
    setPhone(user.phone_number ?? "");
    const p = user.student_profile;
    setProfile(p ? { grade: p.grade, board: p.board, school: p.school, parent_name: p.parent_name, parent_phone: p.parent_phone, parent_email: p.parent_email, monthly_fee: String(Number(p.monthly_fee)), address: p.address, notes: p.notes } : emptyProfile);
  }, [open, user]);

  const save = async () => {
    await update.mutateAsync({
      id: user.id,
      ...(accountFields ? { first_name: firstName.trim(), last_name: lastName.trim(), phone_number: phone.trim() || null } : {}),
      ...(profileFields ? { student_profile: cleanProfile(profile) } : {}),
    });
    toast.success("Saved");
    onClose();
  };

  return (
    <Sheet visible={open} onClose={onClose} title={`Edit ${user.full_name}`} footer={<Button title="Save" onPress={save} loading={update.isPending} />}>
      {accountFields ? (
        <View style={{ gap: 12 }}>
          <Input label="First name" value={firstName} onChangeText={setFirstName} />
          <Input label="Last name" value={lastName} onChangeText={setLastName} />
          <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        </View>
      ) : null}
      {profileFields ? <StudentProfileForm value={profile} onChange={setProfile} /> : null}
    </Sheet>
  );
}
