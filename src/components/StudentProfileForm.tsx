import type { StudentProfileInput } from "@/lib/types";
import { Input } from "./ui";

export const emptyProfile: StudentProfileInput = {
  grade: "",
  board: "",
  school: "",
  parent_name: "",
  parent_phone: "",
  parent_email: "",
  monthly_fee: "",
  address: "",
  notes: "",
};

/** Student-only profile fields (grade, school, parent contact, fee). */
export function StudentProfileForm({ value, onChange }: { value: StudentProfileInput; onChange: (v: StudentProfileInput) => void }) {
  const f = (key: keyof StudentProfileInput) => ({ value: value[key] ?? "", onChangeText: (t: string) => onChange({ ...value, [key]: t }) });
  return (
    <>
      <Input label="Grade / class" placeholder="e.g. 10" {...f("grade")} />
      <Input label="Board" placeholder="CBSE, ICSE, State…" {...f("board")} />
      <Input label="School" {...f("school")} />
      <Input label="Parent / guardian name" {...f("parent_name")} />
      <Input label="Parent phone" keyboardType="phone-pad" {...f("parent_phone")} />
      <Input label="Parent email" keyboardType="email-address" autoCapitalize="none" {...f("parent_email")} />
      <Input label="Monthly fee (₹)" keyboardType="decimal-pad" placeholder="0" {...f("monthly_fee")} />
      <Input label="Address" multiline {...f("address")} />
      <Input label="Internal notes" hint="Visible to staff only" multiline {...f("notes")} />
    </>
  );
}

/** Send only filled-in fields; an empty fee becomes 0. */
export const cleanProfile = (p: StudentProfileInput): StudentProfileInput =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k === "monthly_fee" ? (String(v ?? "").trim() || "0") : String(v ?? "").trim()]));
