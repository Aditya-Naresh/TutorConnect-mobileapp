import { router, Stack, useLocalSearchParams } from "expo-router";
import { CheckCircle2, MessageSquare, Pencil, Play, Plus, Trash2, Video, XCircle } from "lucide-react-native";
import { useState } from "react";
import { confirm, Sheet } from "@/components/forms";
import { SessionForm } from "@/components/SessionForm";
import { Badge, Button, Card, EmptyState, ErrorState, Input, KeyValue, ListItem, Loading, Row, Screen, Section, Text } from "@/components/ui";
import { DEMO_OPEN_ROOMS } from "@/lib/env";
import { fmtDateTime, fmtPct, fmtTime, fromNow, SESSION_STATUS_LABEL } from "@/lib/format";
import { useNotes, useSession, useSessionMutations, useTests } from "@/lib/queries";
import { colors, SESSION_TONE } from "@/lib/theme";
import { toast } from "@/lib/toast";
import { useMe } from "@/store/auth";

type Dialog = null | "complete" | "cancel" | "summary";

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const me = useMe();
  const { data: s, isLoading, error, refetch, isRefetching } = useSession(sessionId);
  const tests = useTests({ session: sessionId });
  const notes = useNotes({ session: sessionId });
  const m = useSessionMutations();
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [text, setText] = useState("");

  if (isLoading) return <Loading />;
  if (error || !s) return <ErrorState error={error} onRetry={refetch} />;

  const isTutor = me.role === "TUTOR" && me.id === s.tutor;
  const isStudent = me.role === "STUDENT" && me.id === s.student;
  const active = s.status === "SCHEDULED" || s.status === "ONGOING";
  const canCancel = active && (isTutor || isStudent || me.role === "ADMIN" || me.role === "COORDINATOR");
  const canJoin = (isTutor || isStudent) && (s.status === "ONGOING" || (DEMO_OPEN_ROOMS && s.status === "SCHEDULED"));

  const openDialog = (d: Dialog) => {
    setText(d === "summary" ? s.summary : "");
    setDialog(d);
  };

  const submitDialog = async () => {
    if (dialog === "cancel") {
      await m.cancel.mutateAsync({ id: s.id, reason: text.trim() });
      toast.success("Session cancelled");
    } else if (dialog === "complete") {
      await m.complete.mutateAsync({ id: s.id, summary: text.trim() });
      toast.success("Session completed. Add a quick test to check understanding.", { action: { label: "Create test", onPress: () => router.push(`/tests/new?session=${s.id}`) } });
    } else if (dialog === "summary") {
      await m.update.mutateAsync({ id: s.id, summary: text.trim() });
      toast.success("Summary saved");
    }
    setDialog(null);
  };

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: "Session" }} />
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Badge label={SESSION_STATUS_LABEL[s.status]} tone={SESSION_TONE[s.status]} />
          {s.status === "SCHEDULED" ? <Text variant="small" style={{ color: colors.brand }}>{fromNow(s.start_time)}</Text> : null}
        </Row>
        <Text variant="title">{s.topic || s.subject_name || "Session"}</Text>
        <Text variant="muted">
          {fmtDateTime(s.start_time)} – {fmtTime(s.end_time)} · {s.duration_minutes} min
        </Text>
        <KeyValue label="Tutor" value={s.tutor_name} />
        <KeyValue label="Student" value={s.student_name} />
        {s.subject_name ? <KeyValue label="Subject" value={s.subject_name} /> : null}
        {s.status === "CANCELLED" ? <KeyValue label="Cancellation reason" value={s.cancel_reason || "No reason given"} /> : null}

        {isTutor && s.status === "SCHEDULED" ? (
          <Button
            title="Start session"
            icon={Play}
            loading={m.start.isPending}
            onPress={async () => {
              await m.start.mutateAsync(s.id);
              router.push(`/sessions/${s.id}/room`);
            }}
          />
        ) : null}
        {canJoin ? <Button title="Join room" icon={Video} variant={isTutor && s.status === "SCHEDULED" ? "secondary" : "primary"} onPress={() => router.push(`/sessions/${s.id}/room`)} /> : null}
        {isStudent && s.status === "SCHEDULED" && !DEMO_OPEN_ROOMS ? <Badge label="The room opens when your tutor starts the session" tone="blue" /> : null}
        {isTutor && active ? <Button title="Mark complete" icon={CheckCircle2} variant="secondary" onPress={() => openDialog("complete")} /> : null}

        <Row style={{ flexWrap: "wrap" }}>
          {isTutor || isStudent || me.role === "ADMIN" || me.role === "COORDINATOR" ? (
            <Button small variant="ghost" icon={MessageSquare} title={`Message ${isTutor ? "student" : "tutor"}`} onPress={() => router.push(`/chat/${isTutor ? s.student : s.tutor}`)} />
          ) : null}
          {isTutor && s.status === "SCHEDULED" ? <Button small variant="ghost" icon={Pencil} title="Reschedule" onPress={() => setEditing(true)} /> : null}
          {canCancel ? <Button small variant="ghost" icon={XCircle} title="Cancel" onPress={() => openDialog("cancel")} /> : null}
          {isTutor && s.status === "SCHEDULED" ? (
            <Button
              small
              variant="ghost"
              icon={Trash2}
              title="Delete"
              onPress={() =>
                confirm({
                  title: "Delete this session?",
                  message: "Use this for sessions created by mistake. To keep a record, cancel instead.",
                  confirmLabel: "Delete",
                  danger: true,
                  onConfirm: async () => {
                    await m.remove.mutateAsync(s.id);
                    toast.success("Session deleted");
                    router.back();
                  },
                })
              }
            />
          ) : null}
        </Row>
      </Card>

      {s.status === "COMPLETED" || s.summary ? (
        <Section title="Session summary" action={isTutor ? <Button small variant="ghost" icon={Pencil} title="Edit" onPress={() => openDialog("summary")} /> : undefined}>
          <Card>
            <Text variant={s.summary ? "body" : "muted"}>{s.summary || "No summary yet."}</Text>
          </Card>
        </Section>
      ) : null}

      <Section title="Tests" action={isTutor ? <Button small variant="ghost" icon={Plus} title="Create test" onPress={() => router.push(`/tests/new?session=${s.id}`)} /> : undefined}>
        {tests.data?.length ? (
          tests.data.map((t) => (
            <ListItem
              key={t.id}
              title={t.title}
              subtitle={`${t.question_count} questions${t.is_published ? "" : " · draft"}`}
              right={t.attempt?.submitted_at ? <Text variant="label">{fmtPct(t.attempt.percentage)}</Text> : <Badge label={t.is_published ? "Not taken" : "Draft"} tone="amber" />}
              onPress={() => router.push(`/tests/${t.id}`)}
            />
          ))
        ) : (
          <EmptyState title="No tests for this session" description={isTutor && s.status === "COMPLETED" ? "Add a short test so you can see how well the topic landed." : undefined} />
        )}
      </Section>

      <Section title="Notes" action={isTutor ? <Button small variant="ghost" icon={Plus} title="Share notes" onPress={() => router.push(`/notes?new=1&session=${s.id}&student=${s.student}`)} /> : undefined}>
        {notes.data?.length ? (
          notes.data.map((n) => <ListItem key={n.id} title={n.title} subtitle={`${n.author.full_name} · ${fromNow(n.created_at)}`} onPress={() => router.push("/notes")} />)
        ) : (
          <EmptyState title="No notes shared yet" />
        )}
      </Section>

      {isTutor ? <SessionForm open={editing} onClose={() => setEditing(false)} session={s} /> : null}

      <Sheet
        visible={!!dialog}
        onClose={() => setDialog(null)}
        title={dialog === "cancel" ? "Cancel session" : dialog === "complete" ? "Complete session" : "Session summary"}
        footer={
          <Button
            title={dialog === "cancel" ? "Cancel session" : dialog === "complete" ? "Mark complete" : "Save"}
            variant={dialog === "cancel" ? "danger" : "primary"}
            loading={m.cancel.isPending || m.complete.isPending || m.update.isPending}
            onPress={submitDialog}
          />
        }
      >
        <Input
          label={dialog === "cancel" ? "Reason (shared with the other person)" : "What did you cover? (optional)"}
          value={text}
          onChangeText={setText}
          multiline
          autoFocus
        />
      </Sheet>
    </Screen>
  );
}
