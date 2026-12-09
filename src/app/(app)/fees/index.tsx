import { Stack, useLocalSearchParams } from "expo-router";
import { CalendarPlus, Plus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable } from "react-native";
import { FeeRow } from "@/components/FeeRow";
import { confirm, DateField, Select, Sheet } from "@/components/forms";
import { Button, EmptyState, ErrorState, Input, Loading, Row, Screen, Segmented, Stat, StatGrid, Text } from "@/components/ui";
import { dayjs, fmtMoney, toISODate } from "@/lib/format";
import { useFeeMutations, useFees, useFeeSummary } from "@/lib/queries";
import { colors } from "@/lib/theme";
import { toast } from "@/lib/toast";
import { useStudentOptions } from "@/lib/useStudentOptions";
import { useMe } from "@/store/auth";

export default function FeesScreen() {
  const me = useMe();
  return me.role === "STUDENT" ? <StudentFees /> : <ManageFees />;
}

function StudentFees() {
  const { data, isLoading, error, refetch, isRefetching } = useFees({ page_size: 200 });
  const fees = data?.items ?? [];
  const pending = fees.filter((f) => f.status === "PENDING");
  const outstanding = pending.reduce((s, f) => s + Number(f.amount), 0);

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: "Fees" }} />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <>
          <StatGrid>
            <Stat label="Outstanding" value={fmtMoney(outstanding)} hint={`${pending.length} pending`} tone={pending.some((f) => f.is_overdue) ? "red" : undefined} />
          </StatGrid>
          {fees.length ? fees.map((f) => <FeeRow key={f.id} fee={f} />) : <EmptyState title="No fees yet" />}
        </>
      )}
    </Screen>
  );
}

type StatusTab = "OVERDUE" | "DUE_SOON" | "PENDING" | "PAID" | "WAIVED" | "ALL";
const PAGE = 30;

function ManageFees() {
  const params = useLocalSearchParams<{ student?: string }>();
  const studentId = params.student ? Number(params.student) : undefined;
  const [status, setStatus] = useState<StatusTab>("OVERDUE");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [pages, setPages] = useState(1);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const { data: summary, refetch: refetchSummary } = useFeeSummary();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPages(1), [status, debounced]);

  const { data, isLoading, isFetching, error, refetch, isRefetching } = useFees({
    status: status === "ALL" ? undefined : status,
    search: debounced || undefined,
    student: studentId,
    page: 1,
    page_size: PAGE * pages,
  });

  return (
    <Screen
      onRefresh={() => {
        refetch();
        refetchSummary();
      }}
      refreshing={isRefetching}
    >
      <Stack.Screen
        options={{
          title: "Fees",
          headerRight: () => (
            <Row gap={18}>
              <Pressable onPress={() => setGenerating(true)} hitSlop={10} accessibilityLabel="Generate monthly fees">
                <CalendarPlus size={22} color={colors.brand} />
              </Pressable>
              <Pressable onPress={() => setCreating(true)} hitSlop={10} accessibilityLabel="Add fee">
                <Plus size={24} color={colors.brand} />
              </Pressable>
            </Row>
          ),
        }}
      />
      {summary ? (
        <StatGrid>
          <Stat label="Outstanding" value={fmtMoney(summary.total_outstanding)} hint={`${summary.pending_count} pending`} />
          <Stat label="Overdue" value={fmtMoney(summary.overdue_amount)} hint={`${summary.overdue_count} fees`} tone={summary.overdue_count ? "red" : undefined} />
          <Stat label="Due this week" value={fmtMoney(summary.due_this_week_amount)} tone="amber" />
          <Stat label="Collected this month" value={fmtMoney(summary.collected_this_month)} tone="green" />
        </StatGrid>
      ) : null}
      <Input placeholder="Search student or fee" value={search} onChangeText={setSearch} />
      <Segmented
        scroll
        value={status}
        onChange={setStatus}
        options={[
          { value: "OVERDUE", label: `Overdue${summary ? ` (${summary.overdue_count})` : ""}` },
          { value: "DUE_SOON", label: `Due soon${summary ? ` (${summary.due_this_week_count})` : ""}` },
          { value: "PENDING", label: "All pending" },
          { value: "PAID", label: "Paid" },
          { value: "WAIVED", label: "Waived" },
          { value: "ALL", label: "Everything" },
        ]}
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.items.length ? (
        <EmptyState title={status === "OVERDUE" ? "Nothing overdue" : "No fees here"} />
      ) : (
        <>
          <Text variant="small">{data.count} fees</Text>
          {data.items.map((f) => (
            <FeeRow key={f.id} fee={f} showStudent />
          ))}
          {data.items.length < data.count ? <Button variant="secondary" title="Load more" loading={isFetching} onPress={() => setPages((p) => p + 1)} /> : null}
        </>
      )}
      <CreateFee open={creating} onClose={() => setCreating(false)} defaultStudent={studentId} />
      <GenerateFees open={generating} onClose={() => setGenerating(false)} />
    </Screen>
  );
}

function CreateFee({ open, onClose, defaultStudent }: { open: boolean; onClose: () => void; defaultStudent?: number }) {
  const me = useMe();
  const students = useStudentOptions(me.role, open);
  const { create } = useFeeMutations();
  const [student, setStudent] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState<Date | null>(null);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setStudent(defaultStudent ?? null);
    setTitle(`${dayjs().format("MMMM YYYY")} tuition`);
    setAmount("");
    setDue(null);
    setNotes("");
    setErrors({});
  }, [open, defaultStudent]);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!student) e.student = "Choose a student";
    if (!title.trim()) e.title = "Required";
    if (!(Number(amount) > 0)) e.amount = "Enter an amount";
    if (!due) e.due = "Pick a due date";
    setErrors(e);
    if (Object.keys(e).length) return;
    await create.mutateAsync({ student: student!, title: title.trim(), amount, due_date: toISODate(due!), notes: notes.trim() });
    toast.success("Fee added");
    onClose();
  };

  return (
    <Sheet visible={open} onClose={onClose} title="Add a fee" footer={<Button title="Add fee" onPress={save} loading={create.isPending} />}>
      <Select label="Student" value={student} onChange={setStudent} options={students} searchable error={errors.student} />
      <Input label="Title" value={title} onChangeText={setTitle} error={errors.title} />
      <Input label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={errors.amount} />
      <DateField label="Due date" value={due} onChange={setDue} error={errors.due} />
      <Input label="Notes" value={notes} onChangeText={setNotes} multiline />
    </Sheet>
  );
}

function GenerateFees({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { generate } = useFeeMutations();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<Date | null>(null);

  useEffect(() => {
    if (!open) return;
    const next = dayjs().add(1, "month").startOf("month");
    setTitle(`${next.format("MMMM YYYY")} tuition`);
    setDue(next.add(4, "day").toDate());
  }, [open]);

  return (
    <Sheet
      visible={open}
      onClose={onClose}
      title="Generate monthly fees"
      footer={
        <Button
          title="Generate"
          loading={generate.isPending}
          onPress={() =>
            confirm({
              title: "Generate fees?",
              message: "Creates one fee per active student using their monthly fee. Students who already have a fee with this title are skipped.",
              confirmLabel: "Generate",
              onConfirm: async () => {
                const r = await generate.mutateAsync({ title: title.trim(), due_date: toISODate(due!) });
                toast.success(`Created ${r.created} fee${r.created === 1 ? "" : "s"}${r.skipped ? `, skipped ${r.skipped}` : ""}.`);
                onClose();
              },
            })
          }
        />
      }
    >
      <Text variant="muted">Uses each student's monthly fee from their profile.</Text>
      <Input label="Title" value={title} onChangeText={setTitle} />
      <DateField label="Due date" value={due} onChange={setDue} />
    </Sheet>
  );
}
