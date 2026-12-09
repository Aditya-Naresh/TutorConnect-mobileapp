import { router, type Href } from "expo-router";
import { Bell } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { Tabs } from "expo-router/js-tabs";
import { CategoryBreakdown } from "@/components/charts";
import { useRealtime } from "@/components/Realtime";
import { SessionCard } from "@/components/SessionCard";
import { Badge, Card, EmptyState, ErrorState, ListItem, Loading, Screen, Section, Stat, StatGrid, Text, Button } from "@/components/ui";
import { CATEGORY_LABEL, fmtDate, fmtDateTime, fmtMoney, fmtPct, fromNow } from "@/lib/format";
import { useDashboard } from "@/lib/queries";
import { CATEGORY_TONE, colors } from "@/lib/theme";
import type { AdminDashboard, CoordinatorDashboard, FeeSummary, SalesDashboard, StudentDashboard, TutorDashboard } from "@/lib/types";
import { useMe } from "@/store/auth";

export default function DashboardScreen() {
  const me = useMe();
  const { data, isLoading, error, refetch, isRefetching } = useDashboard();
  const { unreadNotifications } = useRealtime();

  const header = (
    <Tabs.Screen
      options={{
        title: `Hi, ${me.first_name || me.full_name}`,
        headerRight: () => (
          <Pressable onPress={() => router.push("/notifications")} hitSlop={10} style={{ marginRight: 16 }} accessibilityLabel="Notifications">
            <Bell size={22} color={colors.text} />
            {unreadNotifications ? (
              <View style={{ position: "absolute", top: -4, right: -6, backgroundColor: colors.danger, borderRadius: 8, minWidth: 16, paddingHorizontal: 3 }}>
                <Text style={{ color: colors.white, fontSize: 10, textAlign: "center", fontWeight: "700" }}>{unreadNotifications}</Text>
              </View>
            ) : null}
          </Pressable>
        ),
      }}
    />
  );

  if (isLoading) return <>{header}<Loading /></>;
  if (error || !data)
    return (
      <>
        {header}
        <ErrorState error={error} onRetry={refetch} />
      </>
    );

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {header}
      {data.role === "ADMIN" && <Admin d={data} />}
      {data.role === "SALES" && <Sales d={data} />}
      {data.role === "COORDINATOR" && <Coordinator d={data} />}
      {data.role === "TUTOR" && <Tutor d={data} />}
      {data.role === "STUDENT" && <Student d={data} />}
    </Screen>
  );
}

const go = (href: Href) => () => router.push(href);

function FeeStats({ f }: { f: FeeSummary }) {
  return (
    <StatGrid>
      <Stat label="Outstanding" value={fmtMoney(f.total_outstanding)} hint={`${f.pending_count} pending`} />
      <Stat label="Overdue" value={fmtMoney(f.overdue_amount)} hint={`${f.overdue_count} fees · ${f.students_with_overdue} students`} tone={f.overdue_count ? "red" : undefined} />
      <Stat label="Due this week" value={fmtMoney(f.due_this_week_amount)} hint={`${f.due_this_week_count} fees`} tone="amber" />
      <Stat label="Collected this month" value={fmtMoney(f.collected_this_month)} tone="green" />
    </StatGrid>
  );
}

function Admin({ d }: { d: AdminDashboard }) {
  return (
    <>
      <StatGrid>
        <Stat label="Students" value={d.users_by_role.STUDENT} hint={`+${d.new_students_this_month} this month`} />
        <Stat label="Tutors" value={d.users_by_role.TUTOR} />
        <Stat label="Unassigned students" value={d.unassigned_students} tone={d.unassigned_students ? "amber" : undefined} />
        <Stat label="Blocked users" value={d.blocked_users} />
      </StatGrid>
      <Section title="Sessions">
        <StatGrid>
          <Stat label="Live now" value={d.sessions.ongoing} tone="green" />
          <Stat label="Upcoming" value={d.sessions.upcoming} />
          <Stat label="Completed (month)" value={d.sessions.completed_this_month} />
          <Stat label="Cancelled (month)" value={d.sessions.cancelled_this_month} />
        </StatGrid>
      </Section>
      <Section title="Fees" action={<Button small variant="ghost" title="View all" onPress={go("/fees")} />}>
        <FeeStats f={d.fees} />
      </Section>
      <Section title="Student performance" action={<Button small variant="ghost" title="Details" onPress={go("/performance")} />}>
        <CategoryBreakdown counts={d.categories} />
      </Section>
    </>
  );
}

function Sales({ d }: { d: SalesDashboard }) {
  return (
    <>
      <StatGrid>
        <Stat label="Students you added" value={d.students_created} hint={`${d.students_created_this_month} this month`} />
        <Stat label="All students" value={d.total_students} />
        <Stat label="Waiting for a tutor" value={d.unassigned_students} tone={d.unassigned_students ? "amber" : undefined} />
        <Stat label="Tutors" value={d.tutors} />
      </StatGrid>
      <Button title="Add a student" onPress={go("/users/new?role=STUDENT")} />
      <Section title="Recently added">
        {d.recent_students.length ? (
          d.recent_students.map((s) => (
            <ListItem
              key={s.id}
              title={s.full_name}
              subtitle={`${s.grade ? `Grade ${s.grade} · ` : ""}${fromNow(s.date_joined)}`}
              right={<Badge label={s.has_tutor ? "Has tutor" : "No tutor"} tone={s.has_tutor ? "green" : "amber"} />}
              onPress={go(`/users/${s.id}`)}
            />
          ))
        ) : (
          <EmptyState title="No students yet" />
        )}
      </Section>
    </>
  );
}

function Coordinator({ d }: { d: CoordinatorDashboard }) {
  return (
    <>
      <StatGrid>
        <Stat label="Students" value={d.total_students} />
        <Stat label="Sessions today" value={d.sessions_today} />
        <Stat label="Exam papers to review" value={d.exam_papers_pending_review} tone={d.exam_papers_pending_review ? "amber" : undefined} />
      </StatGrid>
      <Section title="Fees" action={<Button small variant="ghost" title="View all" onPress={go("/fees")} />}>
        <FeeStats f={d.fees} />
      </Section>
      <Section title="Overdue fees">
        {d.overdue_fees.length ? (
          d.overdue_fees.map((f) => (
            <ListItem
              key={f.id}
              title={f.student_name}
              subtitle={`${f.title} · due ${fmtDate(f.due_date)}`}
              right={
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <Text variant="label">{fmtMoney(f.amount)}</Text>
                  <Badge label={`${f.days_overdue}d overdue`} tone="red" />
                </View>
              }
              onPress={go(`/fees/${f.id}`)}
            />
          ))
        ) : (
          <EmptyState title="Nothing overdue" description="All fees are on time." />
        )}
      </Section>
      <Section title="Student performance" action={<Button small variant="ghost" title="Details" onPress={go("/performance")} />}>
        <CategoryBreakdown counts={d.categories} />
      </Section>
    </>
  );
}

function Tutor({ d }: { d: TutorDashboard }) {
  return (
    <>
      <StatGrid>
        <Stat label="My students" value={d.student_count} />
        <Stat label="Sessions today" value={d.sessions_today} />
        <Stat label="Sessions without a test" value={d.completed_without_test} tone={d.completed_without_test ? "amber" : undefined} />
        <Stat label="Exam papers to review" value={d.exam_papers_pending_review} tone={d.exam_papers_pending_review ? "amber" : undefined} />
      </StatGrid>
      <Section title="Upcoming sessions" action={<Button small variant="ghost" title="All" onPress={go("/sessions")} />}>
        {d.upcoming_sessions.length ? d.upcoming_sessions.map((s) => <SessionCard key={s.id} session={s} />) : <EmptyState title="No upcoming sessions" />}
      </Section>
      <Section title="Recent test results">
        {d.recent_attempts.length ? (
          d.recent_attempts.map((a) => (
            <ListItem key={a.id} title={a.test_title} subtitle={`${a.student_name} · ${fromNow(a.submitted_at)}`} right={<Text variant="label">{fmtPct(a.percentage)}</Text>} onPress={go(`/tests/${a.test_id}`)} />
          ))
        ) : (
          <EmptyState title="No submissions yet" />
        )}
      </Section>
      <Section title="My students' performance">
        <CategoryBreakdown counts={d.categories} />
      </Section>
    </>
  );
}

function Student({ d }: { d: StudentDashboard }) {
  return (
    <>
      <StatGrid>
        <Card style={{ flex: 1, minWidth: 140, gap: 6 }} onPress={go("/performance/me")}>
          <Text variant="small">My performance</Text>
          <Text style={{ fontSize: 22, fontWeight: "700" }}>{fmtPct(d.performance.score)}</Text>
          <Badge label={CATEGORY_LABEL[d.performance.category]} tone={CATEGORY_TONE[d.performance.category]} />
        </Card>
        <Stat label="Sessions completed" value={d.sessions_completed} hint={`${d.exam_papers} exam papers`} />
      </StatGrid>
      {d.next_fee ? (
        <Card onPress={go("/fees")} style={{ borderColor: d.next_fee.is_overdue ? colors.danger : colors.border }}>
          <Text variant="small">{d.next_fee.is_overdue ? "Overdue fee" : "Next fee"}</Text>
          <Text variant="heading">
            {fmtMoney(d.next_fee.amount)} · {d.next_fee.title}
          </Text>
          <Text variant="muted" style={d.next_fee.is_overdue ? { color: colors.danger } : undefined}>
            Due {fmtDate(d.next_fee.due_date)}
          </Text>
        </Card>
      ) : null}
      <Section title="Upcoming sessions" action={<Button small variant="ghost" title="All" onPress={go("/sessions")} />}>
        {d.upcoming_sessions.length ? d.upcoming_sessions.map((s) => <SessionCard key={s.id} session={s} />) : <EmptyState title="No upcoming sessions" />}
      </Section>
      <Section title="Tests to take">
        {d.pending_tests.length ? (
          d.pending_tests.map((t) => (
            <ListItem
              key={t.id}
              title={t.title}
              subtitle={`${[t.subject, t.topic].filter(Boolean).join(" · ")}${t.due_at ? ` · due ${fmtDateTime(t.due_at)}` : ""}`}
              onPress={go(`/tests/${t.id}`)}
            />
          ))
        ) : (
          <EmptyState title="You're all caught up" />
        )}
      </Section>
      <Section title="Recent notes" action={<Button small variant="ghost" title="All" onPress={go("/notes")} />}>
        {d.recent_notes.length ? (
          d.recent_notes.map((n) => <ListItem key={n.id} title={n.title} subtitle={`${n.subject ? `${n.subject} · ` : ""}${n.author_name} · ${fromNow(n.created_at)}`} onPress={go("/notes")} />)
        ) : (
          <EmptyState title="No notes yet" />
        )}
      </Section>
    </>
  );
}
