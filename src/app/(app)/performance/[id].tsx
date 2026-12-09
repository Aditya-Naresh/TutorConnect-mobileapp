import { Stack, useLocalSearchParams } from "expo-router";
import { TrendingDown, TrendingUp } from "lucide-react-native";
import { SubjectBars, TimelineChart } from "@/components/charts";
import { Badge, Card, EmptyState, ErrorState, ListItem, Loading, Row, Screen, Section, Stat, StatGrid, Text } from "@/components/ui";
import { CATEGORY_HINT, CATEGORY_LABEL, fmtDate, fmtPct } from "@/lib/format";
import { usePerformance } from "@/lib/queries";
import { CATEGORY_TONE, colors } from "@/lib/theme";

/** One student's performance report. /performance/me shows the signed-in student's own. */
export default function StudentPerformanceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const studentId = id === "me" ? "me" : Number(id);
  const { data: r, isLoading, error, refetch, isRefetching } = usePerformance(studentId);

  if (isLoading) return <Loading />;
  if (error || !r) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: id === "me" ? "My progress" : r.student_name }} />
      <Card style={{ gap: 8 }}>
        <Text variant="muted">Overall score</Text>
        <Row>
          <Text style={{ fontSize: 34, fontWeight: "700" }}>{fmtPct(r.overall_score)}</Text>
          {r.trend !== null && r.trend !== 0 ? (
            <Row gap={4}>
              {r.trend > 0 ? <TrendingUp size={18} color={colors.success} /> : <TrendingDown size={18} color={colors.danger} />}
              <Text variant="label" style={{ color: r.trend > 0 ? colors.success : colors.danger }}>
                {r.trend > 0 ? "+" : ""}
                {Math.round(r.trend * 10) / 10} pts
              </Text>
            </Row>
          ) : null}
        </Row>
        <Badge label={CATEGORY_LABEL[r.category]} tone={CATEGORY_TONE[r.category]} />
        <Text variant="small">
          {CATEGORY_HINT[r.category]} · weighted {Math.round(r.weights.exam * 100)}% exams, {Math.round(r.weights.test * 100)}% tests
        </Text>
      </Card>
      <StatGrid>
        <Stat label="Test average" value={fmtPct(r.test_average)} hint={`${r.tests_taken} tests`} />
        <Stat label="Exam average" value={fmtPct(r.exam_average)} hint={`${r.exams_recorded} exams`} />
      </StatGrid>

      <Section title="Progress over time">
        <Card>
          <TimelineChart points={r.timeline} />
        </Card>
      </Section>

      <Section title="By subject">
        {r.subjects.length ? (
          <Card>
            <SubjectBars rows={r.subjects.map((s) => ({ subject: s.subject, test: s.test_average, exam: s.exam_average }))} />
          </Card>
        ) : (
          <EmptyState title="No subjects yet" />
        )}
      </Section>

      {r.weak_topics.length ? (
        <Section title="Topics to work on">
          {r.weak_topics.map((t) => (
            <ListItem key={`${t.subject}-${t.topic}`} title={t.topic || t.subject} subtitle={`${t.subject} · ${t.attempts} attempt${t.attempts === 1 ? "" : "s"}`} right={<Badge label={fmtPct(t.average)} tone="red" />} />
          ))}
        </Section>
      ) : null}
      {r.strong_topics.length ? (
        <Section title="Strong topics">
          {r.strong_topics.map((t) => (
            <ListItem key={`${t.subject}-${t.topic}`} title={t.topic || t.subject} subtitle={`${t.subject} · ${t.attempts} attempt${t.attempts === 1 ? "" : "s"}`} right={<Badge label={fmtPct(t.average)} tone="green" />} />
          ))}
        </Section>
      ) : null}

      <Section title="Recent results">
        {r.timeline.length ? (
          [...r.timeline]
            .reverse()
            .slice(0, 15)
            .map((t, i) => (
              <ListItem key={i} title={t.title} subtitle={`${t.kind === "TEST" ? "Test" : "Exam"} · ${t.subject} · ${fmtDate(t.date)}`} right={<Text variant="label">{fmtPct(t.percentage)}</Text>} />
            ))
        ) : (
          <EmptyState title="No results yet" />
        )}
      </Section>
    </Screen>
  );
}
