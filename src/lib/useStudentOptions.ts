import { useMyStudents, useUsers } from "./queries";
import type { Role } from "./types";

/** Students the signed-in user can pick: a tutor's own students, otherwise all students. */
export function useStudentOptions(role: Role, enabled = true) {
  const mine = useMyStudents(enabled && role === "TUTOR");
  const all = useUsers({ role: "STUDENT", blocked: false, page_size: 200 }, enabled && role !== "TUTOR" && role !== "STUDENT");
  return role === "TUTOR"
    ? (mine.data ?? []).map((s) => ({ value: s.id, label: s.full_name, hint: s.grade ? `Grade ${s.grade}` : undefined }))
    : (all.data?.items ?? []).map((s) => ({ value: s.id, label: s.full_name, hint: s.student_profile?.grade ? `Grade ${s.student_profile.grade}` : undefined }));
}
