import { Stack } from "expo-router";
import { Camera, FileText, Plus, Trash2, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { confirm, FileField, pickImage, Sheet } from "@/components/forms";
import { Avatar, Badge, Button, Card, Input, KeyValue, ListItem, Row, Screen, Section, Text } from "@/components/ui";
import type { PickedFile } from "@/lib/api";
import { toApiError } from "@/lib/api";
import { openFile } from "@/lib/files";
import { CATEGORY_LABEL, fmtMoney, fmtPct, ROLE_LABEL } from "@/lib/format";
import { useCertificateMutations, useCertificates, useChangePassword, useMeQuery, useSubjectMutations, useSubjects, useUpdateMe } from "@/lib/queries";
import { CATEGORY_TONE, colors } from "@/lib/theme";
import { toast } from "@/lib/toast";
import { useAuth, useMe } from "@/store/auth";

export default function ProfileScreen() {
  const me = useMe();
  const setUser = useAuth((s) => s.setUser);
  const { data: fresh, refetch, isRefetching } = useMeQuery();
  const updateMe = useUpdateMe();
  const [firstName, setFirstName] = useState(me.first_name);
  const [lastName, setLastName] = useState(me.last_name);
  const [phone, setPhone] = useState(me.phone_number ?? "");
  const [pwOpen, setPwOpen] = useState(false);

  // Keep the stored user in sync with the server.
  useEffect(() => {
    if (fresh) setUser(fresh);
  }, [fresh, setUser]);

  const save = async (values: Parameters<typeof updateMe.mutateAsync>[0]) => {
    const user = await updateMe.mutateAsync(values);
    setUser(user);
    toast.success("Profile updated");
  };

  const p = me.student_profile;

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: "Profile" }} />
      <Card style={{ alignItems: "center", gap: 8 }}>
        <Pressable
          onPress={async () => {
            const img = await pickImage();
            if (img) save({ profile_pic: img });
          }}
          accessibilityLabel="Change photo"
        >
          <Avatar name={me.full_name} src={me.profile_pic} size={96} />
          <View style={{ position: "absolute", right: 0, bottom: 0, backgroundColor: colors.brand, borderRadius: 14, padding: 6 }}>
            <Camera size={16} color={colors.white} />
          </View>
        </Pressable>
        {me.profile_pic ? <Button small variant="ghost" title="Remove photo" onPress={() => save({ remove_profile_pic: true })} /> : null}
        <Text variant="title">{me.full_name}</Text>
        <Text variant="muted">{me.email}</Text>
        <Badge label={ROLE_LABEL[me.role]} tone="blue" />
      </Card>

      {me.role === "STUDENT" && p ? (
        <Card>
          <KeyValue label="Performance" value={<Badge label={`${CATEGORY_LABEL[p.category]} · ${fmtPct(p.performance_score)}`} tone={CATEGORY_TONE[p.category]} />} />
          <KeyValue label="Grade" value={p.grade || "—"} />
          <KeyValue label="School" value={p.school || "—"} />
          <KeyValue label="Monthly fee" value={fmtMoney(p.monthly_fee)} />
        </Card>
      ) : null}

      <Section title="Your details">
        <Card style={{ gap: 12 }}>
          <Input label="First name" value={firstName} onChangeText={setFirstName} />
          <Input label="Last name" value={lastName} onChangeText={setLastName} />
          <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <Button title="Save" loading={updateMe.isPending} onPress={() => save({ first_name: firstName.trim(), last_name: lastName.trim(), phone_number: phone.trim() })} />
        </Card>
      </Section>

      <Button title="Change password" variant="secondary" onPress={() => setPwOpen(true)} />

      {me.role === "TUTOR" ? (
        <>
          <Subjects />
          <Certificates />
        </>
      ) : null}

      <ChangePassword open={pwOpen} onClose={() => setPwOpen(false)} />
    </Screen>
  );
}

function Subjects() {
  const { data } = useSubjects();
  const { create, remove } = useSubjectMutations();
  const [name, setName] = useState("");
  return (
    <Section title="Subjects you teach">
      <Card style={{ gap: 10 }}>
        <Row style={{ flexWrap: "wrap" }}>
          {data?.length ? (
            data.map((s) => (
              <Pressable key={s.id} onPress={() => confirm({ title: `Remove ${s.name}?`, confirmLabel: "Remove", danger: true, onConfirm: () => remove.mutateAsync(s.id) })}>
                <Row gap={4} style={{ backgroundColor: colors.brandSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}>
                  <Text style={{ color: colors.brandDark }}>{s.name}</Text>
                  <X size={14} color={colors.brandDark} />
                </Row>
              </Pressable>
            ))
          ) : (
            <Text variant="muted">No subjects yet.</Text>
          )}
        </Row>
        <Row>
          <Input placeholder="Add a subject" value={name} onChangeText={setName} style={{ flex: 1 }} />
          <Button
            icon={Plus}
            loading={create.isPending}
            disabled={!name.trim()}
            onPress={async () => {
              await create.mutateAsync(name.trim());
              setName("");
            }}
          />
        </Row>
      </Card>
    </Section>
  );
}

function Certificates() {
  const { data } = useCertificates();
  const { upload, remove } = useCertificateMutations();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  return (
    <Section title="Certificates" action={<Button small variant="ghost" icon={Plus} title="Add" onPress={() => setOpen(true)} />}>
      {data?.length ? (
        data.map((c) => (
          <ListItem
            key={c.id}
            title={c.title}
            left={<FileText size={20} color={colors.brand} />}
            onPress={() => openFile(c.file)}
            right={
              <Pressable onPress={() => confirm({ title: `Delete ${c.title}?`, confirmLabel: "Delete", danger: true, onConfirm: () => remove.mutateAsync(c.id) })} hitSlop={10}>
                <Trash2 size={18} color={colors.danger} />
              </Pressable>
            }
          />
        ))
      ) : (
        <Text variant="muted">No certificates.</Text>
      )}
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Add certificate"
        footer={
          <Button
            title="Upload"
            disabled={!title.trim() || !file}
            loading={upload.isPending}
            onPress={async () => {
              await upload.mutateAsync({ title: title.trim(), file: file! });
              setTitle("");
              setFile(null);
              setOpen(false);
            }}
          />
        }
      >
        <Input label="Title" value={title} onChangeText={setTitle} />
        <FileField label="File" value={file} onChange={setFile} />
      </Sheet>
    </Section>
  );
}

function ChangePassword({ open, onClose }: { open: boolean; onClose: () => void }) {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = async () => {
    const e: Record<string, string> = {};
    if (!current) e.current = "Required";
    if (next.length < 8) e.next = "At least 8 characters";
    if (next !== confirmPw) e.confirm = "Passwords don't match";
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      await change.mutateAsync({ current_password: current, new_password: next });
      toast.success("Password changed");
      setCurrent("");
      setNext("");
      setConfirmPw("");
      onClose();
    } catch (err) {
      const fe = toApiError(err).fieldErrors;
      setErrors({ current: fe.current_password?.join(" ") ?? "", next: fe.new_password?.join(" ") ?? "" });
    }
  };

  return (
    <Sheet visible={open} onClose={onClose} title="Change password" footer={<Button title="Change password" onPress={save} loading={change.isPending} />}>
      <Input label="Current password" value={current} onChangeText={setCurrent} secureTextEntry error={errors.current || undefined} />
      <Input label="New password" value={next} onChangeText={setNext} secureTextEntry error={errors.next || undefined} />
      <Input label="Confirm new password" value={confirmPw} onChangeText={setConfirmPw} secureTextEntry error={errors.confirm} />
    </Sheet>
  );
}
