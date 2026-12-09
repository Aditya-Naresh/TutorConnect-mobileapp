/** Create or edit a multiple-choice test. ?session=ID pre-fills from a session; ?edit=ID edits. */
import { router, Stack, useLocalSearchParams } from "expo-router";
import { CheckCircle2, Circle, Plus, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Switch } from "react-native";
import { DateField, Select } from "@/components/forms";
import { Button, Card, Input, Loading, Row, Screen, Section, Text } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { useMyStudents, useSession, useTest, useTestMutations } from "@/lib/queries";
import { colors } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { QuestionInput } from "@/lib/types";

const blank = (): QuestionInput => ({ text: "", options: ["", "", "", ""], correct_option: 0, marks: 1, explanation: "" });

export default function TestBuilderScreen() {
  const params = useLocalSearchParams<{ session?: string; student?: string; edit?: string }>();
  const editingId = params.edit ? Number(params.edit) : undefined;
  const sessionId = params.session ? Number(params.session) : undefined;
  const { data: session } = useSession(sessionId);
  const { data: existing, isLoading } = useTest(editingId);
  const { data: students } = useMyStudents();
  const { create, update } = useTestMutations();

  const [student, setStudent] = useState<number | null>(params.student ? Number(params.student) : null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [instructions, setInstructions] = useState("");
  const [duration, setDuration] = useState("");
  const [dueAt, setDueAt] = useState<Date | null>(null);
  const [published, setPublished] = useState(true);
  const [questions, setQuestions] = useState<QuestionInput[]>([blank()]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Pre-fill from the session the test is for.
  useEffect(() => {
    if (session && !editingId) {
      setStudent(session.student);
      setSubject(session.subject_name);
      setTopic(session.topic);
      setTitle(`${session.topic || session.subject_name || "Session"} check`);
    }
  }, [session, editingId]);

  // Load the test being edited.
  useEffect(() => {
    if (!existing) return;
    setStudent(existing.student.id);
    setTitle(existing.title);
    setSubject(existing.subject);
    setTopic(existing.topic);
    setInstructions(existing.instructions);
    setDuration(existing.duration_minutes ? String(existing.duration_minutes) : "");
    setDueAt(existing.due_at ? new Date(existing.due_at) : null);
    setPublished(existing.is_published);
    setQuestions(
      existing.questions.map((q) => ({ text: q.text, options: q.options, correct_option: q.correct_option ?? 0, marks: q.marks, explanation: q.explanation ?? "" })),
    );
  }, [existing]);

  const setQ = (i: number, patch: Partial<QuestionInput>) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const save = async () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = "Give the test a title";
    if (!sessionId && !editingId && !student) e.student = "Choose a student";
    questions.forEach((q, i) => {
      const filled = q.options.filter((o) => o.trim());
      if (!q.text.trim()) e[`q${i}`] = "Write the question";
      else if (filled.length < 2) e[`q${i}`] = "Add at least two options";
      else if (!q.options[q.correct_option]?.trim()) e[`q${i}`] = "The correct option can't be empty";
    });
    setErrors(e);
    if (Object.keys(e).length) return toast.error("Check the highlighted fields");

    // Drop empty options, remapping the correct index.
    const cleaned = questions.map((q) => {
      const kept = q.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
      return { ...q, text: q.text.trim(), explanation: q.explanation.trim(), options: kept.map((x) => x.o), correct_option: kept.findIndex((x) => x.i === q.correct_option) };
    });
    const payload = {
      title: title.trim(),
      subject: subject.trim(),
      topic: topic.trim(),
      instructions: instructions.trim(),
      duration_minutes: duration ? Number(duration) : null,
      due_at: dueAt ? dueAt.toISOString() : null,
      is_published: published,
      questions: cleaned,
    };
    if (editingId) await update.mutateAsync({ id: editingId, ...payload });
    else await create.mutateAsync({ ...payload, session: sessionId ?? null, student: sessionId ? null : student });
    toast.success(editingId ? "Test updated" : published ? "Test published. Your student has been notified." : "Draft saved");
    router.back();
  };

  if (editingId && isLoading) return <Loading />;

  return (
    <Screen>
      <Stack.Screen options={{ title: editingId ? "Edit test" : "New test" }} />
      {session ? <Text variant="muted">For {session.student_name}'s session on {fmtDateTime(session.start_time)}</Text> : null}
      <Card style={{ gap: 12 }}>
        {!sessionId && !editingId ? (
          <Select label="Student" value={student} onChange={setStudent} error={errors.student} searchable options={(students ?? []).map((s) => ({ value: s.id, label: s.full_name }))} />
        ) : null}
        <Input label="Title" value={title} onChangeText={setTitle} error={errors.title} />
        <Input label="Subject" value={subject} onChangeText={setSubject} />
        <Input label="Topic" value={topic} onChangeText={setTopic} />
        <Input label="Instructions" value={instructions} onChangeText={setInstructions} multiline />
        <Input label="Time limit (minutes)" value={duration} onChangeText={(t) => setDuration(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder="No limit" />
        <DateField label="Due (optional)" mode="datetime" value={dueAt} onChange={setDueAt} />
        <Row style={{ justifyContent: "space-between" }}>
          <Text>Publish to the student now</Text>
          <Switch value={published} onValueChange={setPublished} trackColor={{ true: colors.brand }} />
        </Row>
      </Card>

      <Section title={`Questions (${questions.length})`}>
        {questions.map((q, i) => (
          <Card key={i} style={{ gap: 10, borderColor: errors[`q${i}`] ? colors.danger : colors.border }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text variant="label">Question {i + 1}</Text>
              {questions.length > 1 ? (
                <Pressable onPress={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} hitSlop={10} accessibilityLabel="Remove question">
                  <Trash2 size={18} color={colors.danger} />
                </Pressable>
              ) : null}
            </Row>
            <Input value={q.text} onChangeText={(text) => setQ(i, { text })} placeholder="Question" multiline error={errors[`q${i}`]} />
            <Text variant="small">Tap the circle to mark the correct answer.</Text>
            {q.options.map((opt, oi) => (
              <Row key={oi}>
                <Pressable onPress={() => setQ(i, { correct_option: oi })} hitSlop={8} accessibilityLabel={`Mark option ${oi + 1} correct`}>
                  {q.correct_option === oi ? <CheckCircle2 size={22} color={colors.success} /> : <Circle size={22} color={colors.faint} />}
                </Pressable>
                <Input
                  value={opt}
                  onChangeText={(t) => setQ(i, { options: q.options.map((o, j) => (j === oi ? t : o)) })}
                  placeholder={`Option ${oi + 1}${oi > 1 ? " (optional)" : ""}`}
                  style={{ flex: 1 }}
                />
              </Row>
            ))}
            {q.options.length < 6 ? <Button small variant="ghost" title="Add option" icon={Plus} onPress={() => setQ(i, { options: [...q.options, ""] })} /> : null}
            <Row>
              <Input label="Marks" value={String(q.marks)} onChangeText={(t) => setQ(i, { marks: Math.max(1, Number(t.replace(/\D/g, "")) || 1) })} keyboardType="number-pad" style={{ width: 80 }} />
            </Row>
            <Input label="Explanation (shown after submitting)" value={q.explanation} onChangeText={(explanation) => setQ(i, { explanation })} multiline />
          </Card>
        ))}
        <Button variant="secondary" title="Add question" icon={Plus} onPress={() => setQuestions((qs) => [...qs, blank()])} />
      </Section>

      <Button title={editingId ? "Save changes" : published ? "Publish test" : "Save draft"} onPress={save} loading={create.isPending || update.isPending} />
    </Screen>
  );
}
