import { useEffect, useState } from "react";
import { DateField, Select, Sheet } from "@/components/forms";
import { Button, Input } from "@/components/ui";
import { dayjs } from "@/lib/format";
import { useMyStudents, useSessionMutations, useSubjects } from "@/lib/queries";
import { toast } from "@/lib/toast";
import type { Session } from "@/lib/types";

const DURATIONS = [30, 45, 60, 90, 120].map((m) => ({ value: m, label: `${m} min` }));

/** Schedule (or reschedule) a session. Tutors only; students come from "my students". */
export function SessionForm({ open, onClose, session }: { open: boolean; onClose: () => void; session?: Session }) {
  const { data: students } = useMyStudents(open);
  const { data: subjects } = useSubjects(open);
  const m = useSessionMutations();
  const [student, setStudent] = useState<number | null>(null);
  const [start, setStart] = useState<Date | null>(null);
  const [duration, setDuration] = useState<number | null>(60);
  const [subject, setSubject] = useState<number | null>(null);
  const [topic, setTopic] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setStudent(session?.student ?? null);
    setStart(session ? new Date(session.start_time) : dayjs().add(1, "day").hour(17).minute(0).second(0).toDate());
    setDuration(session?.duration_minutes ?? 60);
    setSubject(session?.subject ?? null);
    setTopic(session?.topic ?? "");
    setErrors({});
  }, [open, session]);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!student) e.student = "Choose a student";
    if (!start) e.start = "Pick a start time";
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = {
      student: student!,
      start_time: start!.toISOString(),
      end_time: dayjs(start).add(duration ?? 60, "minute").toISOString(),
      subject,
      topic: topic.trim(),
    };
    if (session) await m.update.mutateAsync({ id: session.id, ...body });
    else await m.create.mutateAsync(body);
    toast.success(session ? "Session rescheduled" : "Session scheduled");
    onClose();
  };

  const busy = m.create.isPending || m.update.isPending;

  return (
    <Sheet visible={open} onClose={onClose} title={session ? "Reschedule session" : "Schedule a session"} footer={<Button title={session ? "Save changes" : "Schedule"} onPress={save} loading={busy} />}>
      <Select label="Student" value={student} onChange={setStudent} error={errors.student} searchable options={(students ?? []).map((s) => ({ value: s.id, label: s.full_name, hint: s.grade ? `Grade ${s.grade}` : undefined }))} />
      <DateField label="Starts" mode="datetime" value={start} onChange={setStart} error={errors.start} minimumDate={new Date()} />
      <Select label="Duration" value={duration} onChange={setDuration} options={DURATIONS} />
      <Select label="Subject" value={subject} onChange={setSubject} clearable placeholder="Optional" options={(subjects ?? []).map((s) => ({ value: s.id, label: s.name }))} />
      <Input label="Topic" value={topic} onChangeText={setTopic} placeholder="e.g. Quadratic equations" maxLength={200} />
    </Sheet>
  );
}
