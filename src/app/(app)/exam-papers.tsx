import { Stack, useLocalSearchParams } from "expo-router";
import { FileText, Trash2, Upload } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable } from "react-native";
import { confirm, DateField, FileField, Select, Sheet } from "@/components/forms";
import { Badge, Button, EmptyState, ErrorState, Input, KeyValue, ListItem, Loading, Row, Screen, Segmented, Text } from "@/components/ui";
import type { PickedFile } from "@/lib/api";
import { openFile } from "@/lib/files";
import { dayjs, fmtDate, fmtDateTime, toISODate } from "@/lib/format";
import { useExamMutations, useExamPapers } from "@/lib/queries";
import { colors } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { ExamPaper } from "@/lib/types";
import { useStudentOptions } from "@/lib/useStudentOptions";
import { useMe } from "@/store/auth";

const marks = (v: string) => String(Number(v));

export default function ExamPapersScreen() {
  const me = useMe();
  const params = useLocalSearchParams<{ student?: string; upload?: string }>();
  const canReview = me.role === "TUTOR" || me.role === "COORDINATOR" || me.role === "ADMIN";
  const [status, setStatus] = useState<"ALL" | "SUBMITTED" | "REVIEWED">(canReview ? "SUBMITTED" : "ALL");
  const student = params.student ? Number(params.student) : undefined;
  const { data, isLoading, error, refetch, isRefetching } = useExamPapers({ student, status: status === "ALL" ? undefined : status });
  const [selected, setSelected] = useState<ExamPaper | null>(null);
  const [uploading, setUploading] = useState(params.upload === "1");

  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen
        options={{
          title: "Exam papers",
          headerRight: () => (
            <Pressable onPress={() => setUploading(true)} hitSlop={10} accessibilityLabel="Upload paper">
              <Upload size={22} color={colors.brand} />
            </Pressable>
          ),
        }}
      />
      {me.role === "STUDENT" ? <Text variant="muted">Upload your school exam papers so your tutors can track your progress.</Text> : null}
      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          ...(canReview ? [{ value: "SUBMITTED" as const, label: "To review" }] : []),
          { value: "ALL", label: "All" },
          ...(!canReview ? [{ value: "SUBMITTED" as const, label: "Awaiting review" }] : []),
          { value: "REVIEWED", label: "Reviewed" },
        ]}
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState title={status === "SUBMITTED" && canReview ? "Nothing to review" : "No exam papers yet"} action={<Button title="Upload paper" icon={Upload} onPress={() => setUploading(true)} />} />
      ) : (
        data.map((p) => (
          <ListItem
            key={p.id}
            title={`${p.exam_name} · ${p.subject}`}
            subtitle={`${me.role === "STUDENT" ? "" : `${p.student.full_name} · `}${fmtDate(p.exam_date)} · ${marks(p.marks_obtained)}/${marks(p.max_marks)}`}
            right={
              <Row gap={6}>
                <Text variant="label">{p.percentage ?? "—"}%</Text>
                {p.status === "REVIEWED" ? <Badge label="Reviewed" tone="green" /> : <Badge label="Pending" tone="amber" />}
              </Row>
            }
            onPress={() => setSelected(p)}
          />
        ))
      )}
      <PaperSheet paper={selected} onClose={() => setSelected(null)} canReview={canReview} />
      <UploadSheet open={uploading} onClose={() => setUploading(false)} defaultStudent={student} />
    </Screen>
  );
}

function PaperSheet({ paper, onClose, canReview }: { paper: ExamPaper | null; onClose: () => void; canReview: boolean }) {
  const me = useMe();
  const { review, remove } = useExamMutations();
  const [got, setGot] = useState("");
  const [max, setMax] = useState("");
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!paper) return;
    setGot(marks(paper.marks_obtained));
    setMax(marks(paper.max_marks));
    setRemarks(paper.remarks);
    setErr(null);
  }, [paper]);

  if (!paper) return null;
  const canDelete = me.role === "ADMIN" || (paper.uploaded_by?.id === me.id && paper.status === "SUBMITTED");

  const submitReview = async () => {
    const g = Number(got);
    const m = Number(max);
    if (Number.isNaN(g) || Number.isNaN(m) || m <= 0 || g < 0 || g > m) return setErr("Check the marks: obtained must be between 0 and the total.");
    await review.mutateAsync({ id: paper.id, marks_obtained: String(g), max_marks: String(m), remarks });
    toast.success("Review saved");
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title={paper.exam_name}>
      <KeyValue label="Student" value={paper.student.full_name} />
      <KeyValue label="Subject" value={paper.subject} />
      <KeyValue label="Exam date" value={fmtDate(paper.exam_date)} />
      <KeyValue label="Marks" value={`${marks(paper.marks_obtained)} / ${marks(paper.max_marks)} (${paper.percentage ?? "—"}%)`} />
      <KeyValue label="Uploaded by" value={`${paper.uploaded_by?.full_name ?? "—"} · ${fmtDate(paper.created_at)}`} />
      {paper.status === "REVIEWED" ? (
        <>
          <KeyValue label="Reviewed by" value={`${paper.reviewed_by?.full_name ?? "—"} · ${fmtDateTime(paper.reviewed_at)}`} />
          {paper.remarks ? <Text>{paper.remarks}</Text> : null}
        </>
      ) : (
        <KeyValue label="Status" value={<Badge label="Awaiting review" tone="amber" />} />
      )}
      {paper.file ? <Button variant="secondary" icon={FileText} title="Open paper" onPress={() => openFile(paper.file)} /> : null}
      {canReview ? (
        <>
          <Text variant="heading" style={{ marginTop: 8 }}>
            Review
          </Text>
          <Row>
            <Input label="Marks obtained" value={got} onChangeText={setGot} keyboardType="decimal-pad" style={{ flex: 1 }} />
            <Input label="Out of" value={max} onChangeText={setMax} keyboardType="decimal-pad" style={{ flex: 1 }} />
          </Row>
          <Input label="Remarks for the student" value={remarks} onChangeText={setRemarks} multiline placeholder="Strengths, mistakes to work on…" />
          {err ? <Text style={{ color: colors.danger }}>{err}</Text> : null}
          <Button title={paper.status === "REVIEWED" ? "Update review" : "Mark reviewed"} loading={review.isPending} onPress={submitReview} />
        </>
      ) : null}
      {canDelete ? (
        <Button
          variant="ghost"
          icon={Trash2}
          title="Delete"
          onPress={() =>
            confirm({
              title: "Delete this exam paper?",
              confirmLabel: "Delete",
              danger: true,
              onConfirm: async () => {
                await remove.mutateAsync(paper.id);
                onClose();
              },
            })
          }
        />
      ) : null}
    </Sheet>
  );
}

function UploadSheet({ open, onClose, defaultStudent }: { open: boolean; onClose: () => void; defaultStudent?: number }) {
  const me = useMe();
  const isStudent = me.role === "STUDENT";
  const students = useStudentOptions(me.role, open && !isStudent);
  const { upload } = useExamMutations();
  const [student, setStudent] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState<Date | null>(null);
  const [got, setGot] = useState("");
  const [max, setMax] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setStudent(defaultStudent ?? null);
    setSubject("");
    setExamName("");
    setExamDate(null);
    setGot("");
    setMax("");
    setFile(null);
    setErrors({});
  }, [open, defaultStudent]);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!isStudent && !student) e.student = "Choose a student";
    if (!subject.trim()) e.subject = "Required";
    if (!examName.trim()) e.exam_name = "Required";
    if (!examDate) e.exam_date = "Required";
    else if (dayjs(examDate).isAfter(dayjs(), "day")) e.exam_date = "Can't be in the future";
    const g = Number(got);
    const m = Number(max);
    if (got === "" || Number.isNaN(g) || g < 0) e.marks_obtained = "Enter the marks";
    if (!m || m <= 0) e.max_marks = "Enter the total";
    if (!e.marks_obtained && !e.max_marks && g > m) e.marks_obtained = "Can't exceed the total";
    if (!file) e.file = "Attach a photo or PDF of the paper";
    setErrors(e);
    if (Object.keys(e).length) return;
    await upload.mutateAsync({
      student: isStudent ? undefined : student!,
      subject: subject.trim(),
      exam_name: examName.trim(),
      exam_date: toISODate(examDate!),
      marks_obtained: got,
      max_marks: max,
      file: file!,
    });
    toast.success("Exam paper uploaded");
    onClose();
  };

  return (
    <Sheet visible={open} onClose={onClose} title="Upload exam paper" footer={<Button title="Upload" onPress={submit} loading={upload.isPending} />}>
      {!isStudent ? <Select label="Student" value={student} onChange={setStudent} options={students} searchable error={errors.student} /> : null}
      <Input label="Subject" value={subject} onChangeText={setSubject} error={errors.subject} />
      <Input label="Exam" value={examName} onChangeText={setExamName} placeholder="e.g. Mid-term" error={errors.exam_name} />
      <DateField label="Exam date" value={examDate} onChange={setExamDate} error={errors.exam_date} />
      <Row style={{ alignItems: "flex-start" }}>
        <Input label="Marks obtained" value={got} onChangeText={setGot} keyboardType="decimal-pad" error={errors.marks_obtained} style={{ flex: 1 }} />
        <Input label="Out of" value={max} onChangeText={setMax} keyboardType="decimal-pad" error={errors.max_marks} style={{ flex: 1 }} />
      </Row>
      <FileField label="Paper (photo or PDF)" value={file} onChange={setFile} type={["image/*", "application/pdf"]} error={errors.file} />
    </Sheet>
  );
}
