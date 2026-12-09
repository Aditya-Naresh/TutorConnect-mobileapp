import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { CheckCircle2, Circle, Clock, Pencil, Trash2, XCircle } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { confirm } from "@/components/forms";
import { Badge, Button, Card, ErrorState, KeyValue, Loading, Row, Screen, Text } from "@/components/ui";
import { dayjs, fmtDateTime, fmtPct } from "@/lib/format";
import { useTest, useTestMutations } from "@/lib/queries";
import { colors, radius } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { Question, TestDetail } from "@/lib/types";
import { useMe } from "@/store/auth";

export default function TestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const { data: test, isLoading, error, refetch } = useTest(Number(id));

  if (isLoading) return <Loading />;
  if (error || !test) return <ErrorState error={error} onRetry={refetch} />;

  const submitted = !!test.attempt?.submitted_at;
  return (
    <>
      <Stack.Screen options={{ title: test.title }} />
      {me.role === "STUDENT" && !submitted ? test.attempt ? <TakeTest test={test} /> : <TestIntro test={test} /> : <TestResult test={test} />}
    </>
  );
}

function TestIntro({ test }: { test: TestDetail }) {
  const { start } = useTestMutations();
  return (
    <Screen>
      <Card style={{ gap: 8 }}>
        <Text variant="title">{test.title}</Text>
        <Text variant="muted">{[test.subject, test.topic].filter(Boolean).join(" · ")}</Text>
        <KeyValue label="From" value={test.tutor.full_name} />
        <KeyValue label="Questions" value={`${test.question_count} (${test.max_score} marks)`} />
        <KeyValue label="Time limit" value={test.duration_minutes ? `${test.duration_minutes} minutes` : "No limit"} />
        <KeyValue label="Due" value={test.due_at ? fmtDateTime(test.due_at) : "No deadline"} />
        {test.instructions ? <Text style={{ marginTop: 8 }}>{test.instructions}</Text> : null}
      </Card>
      <Text variant="muted">
        {test.duration_minutes ? "The timer starts as soon as you begin. " : ""}You can only submit once. Your answers and the correct ones are shown after you submit.
      </Text>
      <Button title="Start test" loading={start.isPending} onPress={() => start.mutate(test.id)} />
    </Screen>
  );
}

function TakeTest({ test }: { test: TestDetail }) {
  const { submit } = useTestMutations();
  const storageKey = `test-answers-${test.id}`;
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const loaded = useRef(false);

  // Answers survive leaving the screen or the app being killed.
  useEffect(() => {
    AsyncStorage.getItem(storageKey).then((saved) => {
      if (saved) setAnswers(JSON.parse(saved));
      loaded.current = true;
    });
  }, [storageKey]);
  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(storageKey, JSON.stringify(answers));
  }, [answers, storageKey]);

  const doSubmit = useCallback(async () => {
    const result = await submit.mutateAsync({ id: test.id, answers });
    AsyncStorage.removeItem(storageKey);
    toast.success(`Submitted! You scored ${fmtPct(result.attempt?.percentage)}.`);
  }, [answers, storageKey, submit, test.id]);

  const deadline = test.duration_minutes && test.attempt ? dayjs(test.attempt.started_at).add(test.duration_minutes, "minute") : null;
  const [remaining, setRemaining] = useState(() => (deadline ? deadline.diff(dayjs(), "second") : null));
  const deadlineMs = deadline?.valueOf();
  useEffect(() => {
    if (!deadlineMs) return;
    const t = setInterval(() => setRemaining(Math.round((deadlineMs - Date.now()) / 1000)), 1000);
    return () => clearInterval(t);
  }, [deadlineMs]);
  const autoSubmitted = useRef(false);
  useEffect(() => {
    if (remaining !== null && remaining <= 0 && !autoSubmitted.current && !submit.isPending) {
      autoSubmitted.current = true;
      toast.info("Time's up. Submitting your answers.");
      doSubmit();
    }
  }, [remaining, doSubmit, submit.isPending]);

  const answered = test.questions.filter((q) => answers[q.id] !== undefined).length;

  return (
    <Screen>
      <Card style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text variant="label">
          {answered}/{test.questions.length} answered
        </Text>
        {remaining !== null ? (
          <Row gap={4}>
            <Clock size={16} color={remaining < 60 ? colors.danger : colors.muted} />
            <Text variant="label" style={{ color: remaining < 60 ? colors.danger : colors.text }}>
              {Math.max(0, Math.floor(remaining / 60))}:{String(Math.max(0, remaining % 60)).padStart(2, "0")}
            </Text>
          </Row>
        ) : null}
      </Card>
      {test.questions.map((q, i) => (
        <Card key={q.id} style={{ gap: 10 }}>
          <Text variant="label" style={{ fontSize: 15 }}>
            {i + 1}. {q.text}
          </Text>
          <Text variant="small">
            {q.marks} mark{q.marks === 1 ? "" : "s"}
          </Text>
          {q.options.map((opt, oi) => {
            const selected = answers[q.id] === oi;
            return (
              <Pressable
                key={oi}
                onPress={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: selected ? colors.brand : colors.border, backgroundColor: selected ? colors.brandSoft : colors.white }}
              >
                {selected ? <CheckCircle2 size={20} color={colors.brand} /> : <Circle size={20} color={colors.faint} />}
                <Text style={{ flex: 1 }}>{opt}</Text>
              </Pressable>
            );
          })}
        </Card>
      ))}
      <Button
        title="Submit answers"
        loading={submit.isPending}
        onPress={() =>
          confirm({
            title: "Submit your answers?",
            message: answered < test.questions.length ? `You've answered ${answered} of ${test.questions.length}. Unanswered questions score zero.` : "You can only submit once.",
            confirmLabel: "Submit",
            onConfirm: doSubmit,
          })
        }
      />
    </Screen>
  );
}

function TestResult({ test }: { test: TestDetail }) {
  const me = useMe();
  const { remove } = useTestMutations();
  const attempt = test.attempt;
  const submitted = !!attempt?.submitted_at;
  const isOwner = test.tutor.id === me.id;
  const isStudent = me.role === "STUDENT";

  return (
    <Screen>
      <Card style={{ gap: 6 }}>
        <Text variant="title">{test.title}</Text>
        <Text variant="muted">{[test.subject, test.topic].filter(Boolean).join(" · ")}</Text>
        <Text variant="small">
          {test.tutor.full_name} → {test.student.full_name}
        </Text>
        {isOwner ? (
          <Row style={{ marginTop: 6 }}>
            <Button small variant="secondary" icon={Pencil} title="Edit" onPress={() => router.push(`/tests/new?edit=${test.id}`)} />
            <Button
              small
              variant="ghost"
              icon={Trash2}
              title="Delete"
              onPress={() =>
                confirm({
                  title: "Delete this test?",
                  message: submitted ? "The student's result will also be removed and their performance recalculated." : undefined,
                  confirmLabel: "Delete",
                  danger: true,
                  onConfirm: async () => {
                    await remove.mutateAsync(test.id);
                    router.back();
                  },
                })
              }
            />
          </Row>
        ) : null}
      </Card>

      {submitted && attempt ? (
        <Card style={{ gap: 8 }}>
          <Text variant="muted">{isStudent ? "Your score" : `${test.student.full_name}'s score`}</Text>
          <Text style={{ fontSize: 30, fontWeight: "700" }}>
            {Number(attempt.score)}/{Number(attempt.max_score)} <Text variant="muted">({fmtPct(attempt.percentage)})</Text>
          </Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden" }}>
            <View style={{ width: `${Math.min(100, attempt.percentage ?? 0)}%`, height: 8, backgroundColor: colors.brand }} />
          </View>
          <Text variant="small">
            Submitted {fmtDateTime(attempt.submitted_at)}
            {test.duration_minutes ? ` · took ${Math.max(1, dayjs(attempt.submitted_at).diff(dayjs(attempt.started_at), "minute"))} min` : ""}
          </Text>
        </Card>
      ) : (
        <Card>
          <KeyValue label="Status" value={!test.is_published ? "Draft (not visible to student)" : attempt ? "Started, not yet submitted" : "Not started"} />
          <KeyValue label="Due" value={test.due_at ? fmtDateTime(test.due_at) : "No deadline"} />
          <KeyValue label="Time limit" value={test.duration_minutes ? `${test.duration_minutes} minutes` : "No limit"} />
        </Card>
      )}

      {test.questions.map((q, i) => (
        <ReviewQuestion key={q.id} q={q} index={i} chosen={submitted ? test.answers?.[q.id] : undefined} submitted={submitted} />
      ))}
    </Screen>
  );
}

function ReviewQuestion({ q, index, chosen, submitted }: { q: Question; index: number; chosen?: number; submitted: boolean }) {
  const correct = q.correct_option;
  return (
    <Card style={{ gap: 8 }}>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <Text variant="label" style={{ flex: 1, fontSize: 15 }}>
          {index + 1}. {q.text}
        </Text>
        {submitted ? chosen === undefined ? <Badge label="Skipped" /> : chosen === correct ? <Badge label={`+${q.marks}`} tone="green" /> : <Badge label="0" tone="red" /> : null}
      </Row>
      {q.options.map((opt, oi) => {
        const isCorrect = oi === correct;
        const isChosen = oi === chosen;
        const bg = isCorrect ? colors.successSoft : isChosen ? colors.dangerSoft : colors.white;
        const border = isCorrect ? colors.success : isChosen ? colors.danger : colors.border;
        return (
          <View key={oi} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: border, backgroundColor: bg }}>
            {isCorrect ? <CheckCircle2 size={18} color={colors.success} /> : isChosen ? <XCircle size={18} color={colors.danger} /> : <Circle size={18} color={colors.faint} />}
            <Text style={{ flex: 1 }}>{opt}</Text>
          </View>
        );
      })}
      {q.explanation ? <Text variant="muted">💡 {q.explanation}</Text> : null}
    </Card>
  );
}
