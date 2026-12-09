import { Stack, useLocalSearchParams } from "expo-router";
import { ExternalLink, FileText, Pencil, Pin, Plus, Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Linking, Pressable, Switch } from "react-native";
import { confirm, FileField, Select, Sheet } from "@/components/forms";
import { Badge, Button, Card, EmptyState, ErrorState, Input, Loading, Row, Screen, Text } from "@/components/ui";
import type { PickedFile } from "@/lib/api";
import { openFile } from "@/lib/files";
import { fmtDateTime, fromNow } from "@/lib/format";
import { useNoteMutations, useNotes } from "@/lib/queries";
import { colors } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { Note } from "@/lib/types";
import { useStudentOptions } from "@/lib/useStudentOptions";
import { useMe } from "@/store/auth";

export default function NotesScreen() {
  const me = useMe();
  const params = useLocalSearchParams<{ new?: string; session?: string; student?: string }>();
  const canWrite = me.role === "TUTOR" || me.role === "ADMIN" || me.role === "COORDINATOR";
  const { data, isLoading, error, refetch, isRefetching } = useNotes();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Note | null>(null);
  const [form, setForm] = useState<{ note?: Note } | null>(params.new === "1" ? {} : null);

  const notes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? [])
      .filter((n) => !q || [n.title, n.subject, n.body].some((x) => x.toLowerCase().includes(q)))
      .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.created_at.localeCompare(a.created_at));
  }, [data, search]);

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen
        options={{
          title: "Notes",
          headerRight: canWrite
            ? () => (
                <Pressable onPress={() => setForm({})} hitSlop={10} accessibilityLabel="Share notes">
                  <Plus size={24} color={colors.brand} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <Input placeholder="Search notes" value={search} onChangeText={setSearch} />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !notes.length ? (
        <EmptyState title={data?.length ? "No notes match" : "No notes yet"} description={canWrite && !data?.length ? "Share worksheets, summaries or links with your students." : undefined} />
      ) : (
        notes.map((n) => (
          <Card key={n.id} onPress={() => setOpen(n)} style={{ gap: 6, borderColor: n.is_pinned ? "#fcd34d" : colors.border }}>
            <Row>
              {n.is_pinned ? <Pin size={14} color={colors.warning} /> : null}
              <Text variant="label" style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>
                {n.title}
              </Text>
              {n.file ? <FileText size={16} color={colors.muted} /> : null}
              {n.link ? <ExternalLink size={16} color={colors.muted} /> : null}
            </Row>
            {n.subject ? <Badge label={n.subject} tone="blue" /> : null}
            {n.body ? (
              <Text variant="muted" numberOfLines={2}>
                {n.body}
              </Text>
            ) : null}
            <Text variant="small">
              {me.role === "STUDENT" ? n.author.full_name : `${n.students.length} student${n.students.length === 1 ? "" : "s"}`} · {fromNow(n.created_at)}
            </Text>
          </Card>
        ))
      )}
      <NoteView
        note={open}
        onClose={() => setOpen(null)}
        onEdit={(note) => {
          setOpen(null);
          setForm({ note });
        }}
      />
      {canWrite ? (
        <NoteForm
          open={!!form}
          note={form?.note}
          onClose={() => setForm(null)}
          defaultSession={params.session ? Number(params.session) : undefined}
          defaultStudent={params.student ? Number(params.student) : undefined}
        />
      ) : null}
    </Screen>
  );
}

function NoteView({ note, onClose, onEdit }: { note: Note | null; onClose: () => void; onEdit: (n: Note) => void }) {
  const me = useMe();
  const { update, remove } = useNoteMutations();
  if (!note) return null;
  const canEdit = me.id === note.author.id || me.role === "ADMIN";
  return (
    <Sheet visible onClose={onClose} title={note.title}>
      <Text variant="small">
        {note.author.full_name} · {fmtDateTime(note.created_at)}
        {note.subject ? ` · ${note.subject}` : ""}
      </Text>
      {note.body ? <Text>{note.body}</Text> : null}
      {note.file ? <Button variant="secondary" icon={FileText} title={note.file_name ?? "Open file"} onPress={() => openFile(note.file)} /> : null}
      {note.link ? <Button variant="secondary" icon={ExternalLink} title="Open link" onPress={() => Linking.openURL(note.link)} /> : null}
      {me.role !== "STUDENT" ? <Text variant="small">Shared with: {note.students.map((s) => s.full_name).join(", ") || "nobody"}</Text> : null}
      {canEdit ? (
        <Row style={{ flexWrap: "wrap" }}>
          <Button small variant="secondary" icon={Pencil} title="Edit" onPress={() => onEdit(note)} />
          <Button small variant="secondary" icon={Pin} title={note.is_pinned ? "Unpin" : "Pin"} loading={update.isPending} onPress={() => update.mutate({ id: note.id, is_pinned: !note.is_pinned }, { onSuccess: onClose })} />
          <Button
            small
            variant="ghost"
            icon={Trash2}
            title="Delete"
            onPress={() =>
              confirm({
                title: "Delete this note?",
                confirmLabel: "Delete",
                danger: true,
                onConfirm: async () => {
                  await remove.mutateAsync(note.id);
                  onClose();
                },
              })
            }
          />
        </Row>
      ) : null}
    </Sheet>
  );
}

function NoteForm({ open, note, onClose, defaultSession, defaultStudent }: { open: boolean; note?: Note; onClose: () => void; defaultSession?: number; defaultStudent?: number }) {
  const me = useMe();
  const students = useStudentOptions(me.role, open);
  const { create, update } = useNoteMutations();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [pinned, setPinned] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setTitle(note?.title ?? "");
    setSubject(note?.subject ?? "");
    setBody(note?.body ?? "");
    setLink(note?.link ?? "");
    setPinned(note?.is_pinned ?? false);
    setEveryone(false);
    setSelected(note ? note.students.map((s) => s.id) : defaultStudent ? [defaultStudent] : []);
    setFile(null);
    setRemoveFile(false);
    setErrors({});
  }, [open, note, defaultStudent]);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = "Required";
    if (!everyone && !selected.length) e.students = "Choose at least one student";
    if (link && !/^https?:\/\//.test(link.trim())) e.link = "Start the link with http:// or https://";
    if (!body.trim() && !link.trim() && !file && !note?.file) e.body = "Add some text, a link or a file";
    setErrors(e);
    if (Object.keys(e).length) return;
    const common = { title: title.trim(), subject: subject.trim(), body: body.trim(), link: link.trim(), is_pinned: pinned, file };
    if (note) await update.mutateAsync({ id: note.id, ...common, student_ids: everyone ? students.map((s) => s.value) : selected, remove_file: removeFile || undefined });
    else await create.mutateAsync({ ...common, session: defaultSession ?? null, all_students: everyone, student_ids: everyone ? [] : selected });
    toast.success(note ? "Note updated" : "Notes shared");
    onClose();
  };

  return (
    <Sheet visible={open} onClose={onClose} title={note ? "Edit note" : "Share notes"} footer={<Button title={note ? "Save" : "Share"} onPress={save} loading={create.isPending || update.isPending} />}>
      <Input label="Title" value={title} onChangeText={setTitle} error={errors.title} />
      <Input label="Subject" value={subject} onChangeText={setSubject} />
      <Input label="Notes" value={body} onChangeText={setBody} multiline error={errors.body} />
      <Input label="Link" value={link} onChangeText={setLink} autoCapitalize="none" keyboardType="url" placeholder="https://…" error={errors.link} />
      <FileField label="File" value={file} onChange={setFile} hint={note?.file && !file ? `Current: ${note.file_name ?? "file"}` : "PDF, image or document"} />
      {note?.file && !file ? (
        <Row style={{ justifyContent: "space-between" }}>
          <Text>Remove the current file</Text>
          <Switch value={removeFile} onValueChange={setRemoveFile} />
        </Row>
      ) : null}
      <Row style={{ justifyContent: "space-between" }}>
        <Text>{me.role === "TUTOR" ? "All my students" : "All students"}</Text>
        <Switch value={everyone} onValueChange={setEveryone} trackColor={{ true: colors.brand }} />
      </Row>
      {!everyone ? <Select multiple label="Students" value={selected} onChange={setSelected} options={students} searchable error={errors.students} /> : null}
      <Row style={{ justifyContent: "space-between" }}>
        <Text>Pin to the top</Text>
        <Switch value={pinned} onValueChange={setPinned} trackColor={{ true: colors.brand }} />
      </Row>
    </Sheet>
  );
}
