// Types mirroring the Django Ninja API schemas.

export const ROLES = ["ADMIN", "SALES", "TUTOR", "COORDINATOR", "STUDENT"] as const;
export type Role = (typeof ROLES)[number];

export const CATEGORIES = ["EXCELLENT", "GOOD", "AVERAGE", "NEEDS_ATTENTION", "NOT_ASSESSED"] as const;
export type Category = (typeof CATEGORIES)[number];

export type ID = number;
export type ISODate = string; // YYYY-MM-DD
export type ISODateTime = string;
export type Money = string; // decimals come back as strings

export interface Paged<T> {
  items: T[];
  count: number;
}

export interface ApiErrorBody {
  detail: string;
  errors?: Record<string, string[]> | null;
}

export interface UserMini {
  id: ID;
  full_name: string;
  email: string;
  role: Role;
  profile_pic: string | null;
}

export interface StudentProfile {
  grade: string;
  school: string;
  board: string;
  parent_name: string;
  parent_phone: string;
  parent_email: string;
  address: string;
  monthly_fee: Money;
  notes: string;
  performance_score: Money | null;
  category: Category;
  performance_updated_at: ISODateTime | null;
}

export type StudentProfileInput = Partial<Omit<StudentProfile, "performance_score" | "category" | "performance_updated_at">>;

export interface Me {
  id: ID;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: Role;
  phone_number: string | null;
  profile_pic: string | null;
  date_joined: ISODateTime;
  student_profile: StudentProfile | null;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: Me;
}

export interface SubjectMini {
  id: ID;
  name: string;
}

export interface Subject extends SubjectMini {
  slug: string | null;
  owner: ID;
}

export interface Certification {
  id: ID;
  title: string;
  file: string | null;
  owner: ID;
}

export interface User {
  id: ID;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: Role;
  phone_number: string | null;
  profile_pic: string | null;
  is_blocked: boolean;
  is_verified: boolean;
  date_joined: ISODateTime;
  last_login: ISODateTime | null;
  student_profile: StudentProfile | null;
  tutors: UserMini[];
  subjects: SubjectMini[];
  student_count: number;
  created_by?: UserMini | null;
}

export interface MyStudent {
  id: ID;
  full_name: string;
  email: string;
  profile_pic: string | null;
  grade: string;
  category: Category;
  performance_score: number | null;
  subjects: string[];
}

export interface Assignment {
  id: ID;
  student: UserMini;
  tutor: UserMini;
  subject: SubjectMini | null;
  is_active: boolean;
  created_at: ISODateTime;
  assigned_by: UserMini | null;
}

export type SessionStatus = "SCHEDULED" | "ONGOING" | "COMPLETED" | "CANCELLED";

export interface Session {
  id: ID;
  start_time: ISODateTime;
  end_time: ISODateTime;
  duration_minutes: number;
  status: SessionStatus;
  tutor: ID;
  tutor_name: string;
  student: ID | null;
  student_name: string;
  subject: ID | null;
  subject_name: string;
  topic: string;
  summary: string;
  cancelled_by: ID | null;
  cancel_reason: string;
  test_count: number;
  note_count: number;
  created: ISODateTime;
}

export interface Question {
  id: ID;
  text: string;
  options: string[];
  marks: number;
  order: number;
  correct_option: number | null;
  explanation: string | null;
}

export interface QuestionInput {
  text: string;
  options: string[];
  correct_option: number;
  marks: number;
  explanation: string;
}

export interface AttemptSummary {
  id: ID;
  score: Money;
  max_score: Money;
  percentage: number | null;
  started_at: ISODateTime;
  submitted_at: ISODateTime | null;
}

export interface TestSummary {
  id: ID;
  title: string;
  subject: string;
  topic: string;
  session: ID | null;
  tutor: UserMini;
  student: UserMini;
  question_count: number;
  max_score: number;
  duration_minutes: number | null;
  due_at: ISODateTime | null;
  is_published: boolean;
  created_at: ISODateTime;
  attempt: AttemptSummary | null;
}

export interface TestDetail extends TestSummary {
  instructions: string;
  questions: Question[];
  answers: Record<string, number> | null;
}

export interface Note {
  id: ID;
  title: string;
  subject: string;
  body: string;
  link: string;
  file: string | null;
  file_name: string | null;
  is_pinned: boolean;
  session: ID | null;
  author: UserMini;
  students: UserMini[];
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export type ExamStatus = "SUBMITTED" | "REVIEWED";

export interface ExamPaper {
  id: ID;
  student: UserMini;
  uploaded_by: UserMini | null;
  subject: string;
  exam_name: string;
  exam_date: ISODate;
  file: string | null;
  marks_obtained: Money;
  max_marks: Money;
  percentage: number | null;
  status: ExamStatus;
  reviewed_by: UserMini | null;
  reviewed_at: ISODateTime | null;
  remarks: string;
  created_at: ISODateTime;
}

export interface SubjectPerformance {
  subject: string;
  test_average: number | null;
  exam_average: number | null;
  score: number | null;
  category: Category;
  tests_taken: number;
  exams_recorded: number;
}

export interface TopicPerformance {
  subject: string;
  topic: string;
  average: number | null;
  attempts: number;
}

export interface PerformanceReport {
  student: ID;
  student_name: string;
  overall_score: number | null;
  category: Category;
  test_average: number | null;
  exam_average: number | null;
  tests_taken: number;
  exams_recorded: number;
  trend: number | null;
  subjects: SubjectPerformance[];
  weak_topics: TopicPerformance[];
  strong_topics: TopicPerformance[];
  timeline: { date: ISODate; kind: "TEST" | "EXAM"; title: string; subject: string; percentage: number | null }[];
  weights: { exam: number; test: number };
}

export interface StudentPerformanceRow {
  id: ID;
  full_name: string;
  email: string;
  grade: string;
  performance_score: number | null;
  category: Category;
  performance_updated_at: ISODateTime | null;
}

export type FeeStatus = "PENDING" | "PAID" | "WAIVED";
export const PAYMENT_MODES = ["CASH", "UPI", "CARD", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export interface DueDateChange {
  id: ID;
  previous_date: ISODate;
  new_date: ISODate;
  reason: string;
  changed_by: UserMini | null;
  changed_at: ISODateTime;
}

export interface Fee {
  id: ID;
  student: UserMini;
  student_grade: string;
  title: string;
  amount: Money;
  due_date: ISODate;
  original_due_date: ISODate;
  status: FeeStatus;
  is_overdue: boolean;
  days_overdue: number;
  flip_count: number;
  paid_on: ISODate | null;
  paid_amount: Money | null;
  payment_mode: PaymentMode | "";
  reference: string;
  notes: string;
  created_at: ISODateTime;
}

export interface FeeDetail extends Fee {
  due_date_changes: DueDateChange[];
}

export interface FeeSummary {
  total_outstanding: Money;
  overdue_amount: Money;
  overdue_count: number;
  due_this_week_amount: Money;
  due_this_week_count: number;
  collected_this_month: Money;
  pending_count: number;
  students_with_overdue: number;
}

export interface AppNotification {
  id: ID;
  type: string;
  message: string;
  is_read: boolean;
  timestamp: ISODateTime;
  link: string | null;
}

export interface ChatContact {
  user: UserMini;
  room_id: ID | null;
  unseen_count: number;
  last_message_at: ISODateTime | null;
}

export interface ChatMessage {
  id: ID;
  user: ID;
  username: string;
  content: string;
  attachment: string | null;
  timestamp: ISODateTime;
  seen: boolean;
}

// ---------------------------------------------------------------- dashboards

export interface DashSession {
  id: ID;
  start_time: ISODateTime;
  end_time: ISODateTime;
  status: SessionStatus;
  topic: string;
  subject_name: string;
  tutor_name: string;
  student_name: string;
}

export type CategoryCounts = Record<Category, number>;

export interface AdminDashboard {
  role: "ADMIN";
  users_by_role: Record<Role, number>;
  blocked_users: number;
  sessions: { upcoming: number; ongoing: number; completed_this_month: number; cancelled_this_month: number };
  fees: FeeSummary;
  categories: CategoryCounts;
  unassigned_students: number;
  new_students_this_month: number;
}

export interface SalesDashboard {
  role: "SALES";
  students_created: number;
  students_created_this_month: number;
  total_students: number;
  unassigned_students: number;
  recent_students: { id: ID; full_name: string; email: string; grade: string; date_joined: ISODateTime; has_tutor: boolean }[];
  tutors: number;
}

export interface CoordinatorDashboard {
  role: "COORDINATOR";
  fees: FeeSummary;
  overdue_fees: { id: ID; student_id: ID; student_name: string; title: string; amount: Money; due_date: ISODate; days_overdue: number }[];
  categories: CategoryCounts;
  exam_papers_pending_review: number;
  total_students: number;
  sessions_today: number;
}

export interface TutorDashboard {
  role: "TUTOR";
  student_count: number;
  upcoming_sessions: DashSession[];
  sessions_today: number;
  completed_without_test: number;
  exam_papers_pending_review: number;
  recent_attempts: { id: ID; test_id: ID; test_title: string; student_name: string; percentage: number | null; submitted_at: ISODateTime }[];
  categories: CategoryCounts;
}

export interface StudentDashboard {
  role: "STUDENT";
  upcoming_sessions: DashSession[];
  pending_tests: { id: ID; title: string; subject: string; topic: string; due_at: ISODateTime | null; tutor_name: string }[];
  recent_notes: { id: ID; title: string; subject: string; author_name: string; created_at: ISODateTime; is_pinned: boolean }[];
  performance: { score: number | null; category: Category };
  next_fee: { id: ID; title: string; amount: Money; due_date: ISODate; is_overdue: boolean } | null;
  exam_papers: number;
  sessions_completed: number;
}

export type Dashboard = AdminDashboard | SalesDashboard | CoordinatorDashboard | TutorDashboard | StudentDashboard;
