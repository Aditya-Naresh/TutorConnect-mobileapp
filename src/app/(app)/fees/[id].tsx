import { router, Stack, useLocalSearchParams } from "expo-router";
import { BellRing, CalendarClock, CheckCircle2, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { FeeBadge } from "@/components/FeeRow";
import { confirm, DateField, Select, Sheet } from "@/components/forms";
import { Button, Card, EmptyState, ErrorState, Input, KeyValue, Loading, Row, Screen, Section, Text } from "@/components/ui";
import { fmtDate, fmtDateTime, fmtMoney, PAYMENT_MODE_LABEL, toISODate } from "@/lib/format";
import { useFee, useFeeMutations } from "@/lib/queries";
import { FEE_MANAGERS } from "@/lib/roles";
import { colors } from "@/lib/theme";
import { toast } from "@/lib/toast";
import { PAYMENT_MODES, type FeeDetail, type PaymentMode } from "@/lib/types";
import { useMe } from "@/store/auth";

export default function FeeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMe();
  const { data: fee, isLoading, error, refetch, isRefetching } = useFee(Number(id));
  const m = useFeeMutations();
  const [dialog, setDialog] = useState<null | "flip" | "paid">(null);

  if (isLoading) return <Loading />;
  if (error || !fee) return <ErrorState error={error} onRetry={refetch} />;

  const manage = FEE_MANAGERS.includes(me.role);
  const pending = fee.status === "PENDING";

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: fee.title }} />
      <Card style={{ gap: 6 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Text variant="muted">{fee.student.full_name}</Text>
          <FeeBadge fee={fee} />
        </Row>
        <Text style={{ fontSize: 30, fontWeight: "700" }}>{fmtMoney(fee.amount)}</Text>
        <Text variant="heading">{fee.title}</Text>
        <KeyValue label="Due date" value={fmtDate(fee.due_date)} />
        {fee.flip_count ? <KeyValue label="Originally due" value={`${fmtDate(fee.original_due_date)} (moved ${fee.flip_count}×)`} /> : null}
        {fee.status === "PAID" ? (
          <>
            <KeyValue label="Paid on" value={fmtDate(fee.paid_on)} />
            <KeyValue label="Amount paid" value={fmtMoney(fee.paid_amount)} />
            <KeyValue label="Mode" value={fee.payment_mode ? PAYMENT_MODE_LABEL[fee.payment_mode] : "—"} />
            {fee.reference ? <KeyValue label="Reference" value={fee.reference} /> : null}
          </>
        ) : null}
        {fee.notes ? <Text variant="muted">{fee.notes}</Text> : null}
      </Card>

      {manage ? (
        <View style={{ gap: 8 }}>
          {pending ? (
            <>
              <Button title="Mark paid" icon={CheckCircle2} onPress={() => setDialog("paid")} />
              <Button title="Move due date" icon={CalendarClock} variant="secondary" onPress={() => setDialog("flip")} />
              <Button title="Send reminder" icon={BellRing} variant="secondary" loading={m.remind.isPending} onPress={() => m.remind.mutate(fee.id)} />
              <Button
                title="Waive"
                variant="ghost"
                onPress={() =>
                  confirm({
                    title: "Waive this fee?",
                    message: "It won't count as outstanding. You can reinstate it later.",
                    confirmLabel: "Waive",
                    onConfirm: () => m.update.mutateAsync({ id: fee.id, status: "WAIVED" }),
                  })
                }
              />
            </>
          ) : null}
          {fee.status === "WAIVED" ? <Button title="Reinstate" variant="secondary" loading={m.update.isPending} onPress={() => m.update.mutate({ id: fee.id, status: "PENDING" })} /> : null}
          <Button
            title="Delete"
            icon={Trash2}
            variant="ghost"
            onPress={() =>
              confirm({
                title: "Delete this fee?",
                message: "This removes it and its due-date history.",
                confirmLabel: "Delete",
                danger: true,
                onConfirm: async () => {
                  await m.remove.mutateAsync(fee.id);
                  router.back();
                },
              })
            }
          />
        </View>
      ) : null}

      <Section title="Due-date history">
        {fee.due_date_changes.length ? (
          fee.due_date_changes.map((c) => (
            <Card key={c.id} style={{ gap: 4 }}>
              <Text variant="label">
                {fmtDate(c.previous_date)} → {fmtDate(c.new_date)}
              </Text>
              <Text>{c.reason}</Text>
              <Text variant="small">
                {c.changed_by?.full_name ?? "—"} · {fmtDateTime(c.changed_at)}
              </Text>
            </Card>
          ))
        ) : (
          <EmptyState title="Never moved" />
        )}
      </Section>

      {manage ? (
        <>
          <FlipSheet fee={fee} open={dialog === "flip"} onClose={() => setDialog(null)} />
          <PaidSheet fee={fee} open={dialog === "paid"} onClose={() => setDialog(null)} />
        </>
      ) : null}
    </Screen>
  );
}

function FlipSheet({ fee, open, onClose }: { fee: FeeDetail; open: boolean; onClose: () => void }) {
  const { flip } = useFeeMutations();
  const [date, setDate] = useState<Date | null>(null);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    if (!date) return setErr("Pick the new due date");
    if (toISODate(date) === fee.due_date) return setErr("Pick a different date");
    if (!reason.trim()) return setErr("Give a reason; it's kept in the history");
    await flip.mutateAsync({ id: fee.id, new_date: toISODate(date), reason: reason.trim() });
    toast.success("Due date moved");
    setDate(null);
    setReason("");
    setErr(null);
    onClose();
  };

  return (
    <Sheet visible={open} onClose={onClose} title="Move due date" footer={<Button title="Move due date" onPress={save} loading={flip.isPending} />}>
      <Text variant="muted">Currently due {fmtDate(fee.due_date)}.</Text>
      <DateField label="New due date" value={date} onChange={setDate} />
      <Input label="Reason" value={reason} onChangeText={setReason} multiline placeholder="e.g. Parent requested an extension" />
      {err ? <Text style={{ color: colors.danger }}>{err}</Text> : null}
    </Sheet>
  );
}

function PaidSheet({ fee, open, onClose }: { fee: FeeDetail; open: boolean; onClose: () => void }) {
  const { markPaid } = useFeeMutations();
  const [paidOn, setPaidOn] = useState<Date | null>(new Date());
  const [amount, setAmount] = useState(String(Number(fee.amount)));
  const [mode, setMode] = useState<PaymentMode | null>("UPI");
  const [reference, setReference] = useState("");

  const save = async () => {
    await markPaid.mutateAsync({ id: fee.id, paid_on: paidOn ? toISODate(paidOn) : undefined, paid_amount: amount || undefined, payment_mode: mode ?? "OTHER", reference: reference.trim() });
    toast.success("Marked as paid");
    onClose();
  };

  return (
    <Sheet visible={open} onClose={onClose} title="Record payment" footer={<Button title="Mark paid" onPress={save} loading={markPaid.isPending} />}>
      <DateField label="Paid on" value={paidOn} onChange={setPaidOn} />
      <Input label="Amount paid (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Select label="Payment mode" value={mode} onChange={setMode} options={PAYMENT_MODES.map((p) => ({ value: p, label: PAYMENT_MODE_LABEL[p] ?? p }))} />
      <Input label="Reference" value={reference} onChangeText={setReference} placeholder="UPI ref, cheque no…" />
    </Sheet>
  );
}
