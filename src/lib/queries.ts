/**
 * Data access hooks (TanStack Query) for every API resource.
 * Query keys are arrays starting with the resource name so mutations can
 * invalidate a whole resource at once.
 */
import { keepPreviousData, QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorMessage, toFormData, type PickedFile } from "./api";
import { toast } from "./toast";
import type {
  AppNotification,
  Assignment,
  Category,
  Certification,
  ChatContact,
  ChatMessage,
  Dashboard,
  ExamPaper,
  Fee,
  FeeDetail,
  FeeSummary,
  ID,
  Me,
  MyStudent,
  Note,
  Paged,
  PaymentMode,
  PerformanceReport,
  QuestionInput,
  Role,
  Session,
  StudentPerformanceRow,
  StudentProfileInput,
  Subject,
  TestDetail,
  TestSummary,
  User,
} from "./types";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => {
        const status = (error as unknown as { status?: number }).status;
        return count < 2 && !(status && [401, 403, 404].includes(status));
      },
      refetchOnWindowFocus: true,
    },
    mutations: {
      onError: (error) => toast.error(errorMessage(error)),
    },
  },
});

function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: string[]) => Promise.all(keys.map((key) => qc.invalidateQueries({ queryKey: [key] })));
}

// ---------------------------------------------------------------- me / profile

export const useMeQuery = () => useQuery({ queryKey: ["me"], queryFn: () => api.get<Me>("/accounts/me/") });

export function useUpdateMe() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (values: { first_name?: string; last_name?: string; phone_number?: string; profile_pic?: PickedFile | null; remove_profile_pic?: boolean }) =>
      api.patch<Me>("/accounts/me/", toFormData(values)),
    onSuccess: () => invalidate("me"),
  });
}

export const useChangePassword = () =>
  useMutation({ mutationFn: (v: { current_password: string; new_password: string }) => api.post("/accounts/me/change-password/", v) });

export const useSubjects = (enabled = true) =>
  useQuery({ queryKey: ["subjects"], queryFn: () => api.get<Subject[]>("/accounts/subjects/"), enabled });

export function useSubjectMutations() {
  const invalidate = useInvalidate();
  return {
    create: useMutation({ mutationFn: (name: string) => api.post<Subject>("/accounts/subjects/", { name }), onSuccess: () => invalidate("subjects") }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/accounts/subjects/${id}/`), onSuccess: () => invalidate("subjects") }),
  };
}

export const useCertificates = () =>
  useQuery({ queryKey: ["certificates"], queryFn: () => api.get<Certification[]>("/accounts/certificates/") });

export function useCertificateMutations() {
  const invalidate = useInvalidate();
  return {
    upload: useMutation({
      mutationFn: (v: { title: string; file: PickedFile }) => api.post<Certification>("/accounts/certificates/", toFormData(v)),
      onSuccess: () => invalidate("certificates"),
    }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/accounts/certificates/${id}/`), onSuccess: () => invalidate("certificates") }),
  };
}

// ---------------------------------------------------------------- dashboard

export const useDashboard = <T extends Dashboard = Dashboard>() =>
  useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<T>("/dashboard/"), refetchInterval: 60_000 });

// ---------------------------------------------------------------- users & assignments

export interface UserFilters {
  role?: Role;
  search?: string;
  category?: Category;
  blocked?: boolean;
  unassigned?: boolean;
  staff?: boolean;
  grade?: string;
  page?: number;
  page_size?: number;
}

export const useUsers = (filters: UserFilters, enabled = true) =>
  useQuery({
    queryKey: ["users", filters],
    queryFn: () => api.get<Paged<User>>("/users/", { ...filters }),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useUser = (id?: ID) =>
  useQuery({ queryKey: ["users", "detail", id], queryFn: () => api.get<User>(`/users/${id}/`), enabled: !!id });

export interface CreateUserInput {
  email: string;
  first_name: string;
  last_name?: string;
  phone_number?: string | null;
  role: Role;
  password?: string | null;
  student_profile?: StudentProfileInput | null;
  tutor_ids?: ID[];
  subjects?: string[];
}

export function useUserMutations() {
  const invalidate = useInvalidate();
  return {
    create: useMutation({
      mutationFn: (v: CreateUserInput) => api.post<User>("/users/", v),
      onSuccess: () => invalidate("users", "dashboard", "assignments"),
    }),
    update: useMutation({
      mutationFn: ({ id, ...v }: { id: ID; first_name?: string; last_name?: string; phone_number?: string | null; is_blocked?: boolean; student_profile?: StudentProfileInput }) =>
        api.patch<User>(`/users/${id}/`, v),
      onSuccess: () => invalidate("users", "dashboard", "fees"),
    }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/users/${id}/`), onSuccess: () => invalidate("users", "dashboard") }),
    resendInvite: useMutation({
      mutationFn: (id: ID) => api.post<{ message: string }>(`/users/${id}/resend-invite/`),
      onSuccess: (data) => toast.success(data.message),
    }),
  };
}

export const useMyStudents = (enabled = true) =>
  useQuery({ queryKey: ["my-students"], queryFn: () => api.get<MyStudent[]>("/users/my-students/"), enabled });

export const useAssignments = (params: { student?: ID; tutor?: ID }, enabled = true) =>
  useQuery({ queryKey: ["assignments", params], queryFn: () => api.get<Assignment[]>("/assignments/", params), enabled });

export function useAssignmentMutations() {
  const invalidate = useInvalidate();
  return {
    create: useMutation({
      mutationFn: (v: { student: ID; tutor: ID; subject?: ID | null }) => api.post<Assignment>("/assignments/", v),
      onSuccess: () => invalidate("assignments", "users", "my-students", "dashboard"),
    }),
    end: useMutation({
      mutationFn: (id: ID) => api.delete(`/assignments/${id}/`),
      onSuccess: () => invalidate("assignments", "users", "my-students", "dashboard"),
    }),
  };
}

// ---------------------------------------------------------------- sessions

export interface SessionFilters {
  status?: string;
  student?: ID;
  tutor?: ID;
  from?: string;
  to?: string;
  upcoming?: boolean;
  past?: boolean;
}

export const useSessions = (filters: SessionFilters, enabled = true) =>
  useQuery({
    queryKey: ["sessions", filters],
    queryFn: () => api.get<Session[]>("/sessions/", { ...filters }),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useSession = (id?: ID) =>
  useQuery({ queryKey: ["sessions", "detail", id], queryFn: () => api.get<Session>(`/sessions/${id}/`), enabled: !!id });

export interface SessionInput {
  student: ID;
  start_time: string;
  end_time?: string | null;
  subject?: ID | null;
  topic?: string;
}

export function useSessionMutations() {
  const invalidate = useInvalidate();
  const done = () => invalidate("sessions", "dashboard");
  return {
    create: useMutation({ mutationFn: (v: SessionInput) => api.post<Session>("/sessions/", v), onSuccess: done }),
    update: useMutation({
      mutationFn: ({ id, ...v }: Partial<SessionInput> & { id: ID; summary?: string }) => api.patch<Session>(`/sessions/${id}/`, v),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/sessions/${id}/`), onSuccess: done }),
    start: useMutation({ mutationFn: (id: ID) => api.post<Session>(`/sessions/${id}/start/`), onSuccess: done }),
    complete: useMutation({
      mutationFn: ({ id, summary }: { id: ID; summary?: string }) => api.post<Session>(`/sessions/${id}/complete/`, { summary }),
      onSuccess: done,
    }),
    cancel: useMutation({
      mutationFn: ({ id, reason }: { id: ID; reason?: string }) => api.post<Session>(`/sessions/${id}/cancel/`, { reason: reason ?? "" }),
      onSuccess: done,
    }),
  };
}

// ---------------------------------------------------------------- tests

export const useTests = (params: { student?: ID; session?: ID; state?: "pending" | "completed" } = {}) =>
  useQuery({ queryKey: ["tests", params], queryFn: () => api.get<TestSummary[]>("/tests/", params) });

export const useTest = (id?: ID) =>
  useQuery({ queryKey: ["tests", "detail", id], queryFn: () => api.get<TestDetail>(`/tests/${id}/`), enabled: !!id });

export interface TestInput {
  session?: ID | null;
  student?: ID | null;
  title: string;
  subject?: string;
  topic?: string;
  instructions?: string;
  duration_minutes?: number | null;
  due_at?: string | null;
  is_published?: boolean;
  questions: QuestionInput[];
}

export function useTestMutations() {
  const invalidate = useInvalidate();
  const done = () => invalidate("tests", "sessions", "dashboard", "performance");
  return {
    create: useMutation({ mutationFn: (v: TestInput) => api.post<TestDetail>("/tests/", v), onSuccess: done }),
    update: useMutation({
      mutationFn: ({ id, ...v }: Partial<TestInput> & { id: ID }) => api.patch<TestDetail>(`/tests/${id}/`, v),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/tests/${id}/`), onSuccess: done }),
    start: useMutation({ mutationFn: (id: ID) => api.post<TestDetail>(`/tests/${id}/start/`), onSuccess: done }),
    submit: useMutation({
      mutationFn: ({ id, answers }: { id: ID; answers: Record<string, number> }) => api.post<TestDetail>(`/tests/${id}/submit/`, { answers }),
      onSuccess: done,
    }),
  };
}

// ---------------------------------------------------------------- notes

export const useNotes = (params: { student?: ID; subject?: string; session?: ID } = {}) =>
  useQuery({ queryKey: ["notes", params], queryFn: () => api.get<Note[]>("/notes/", params) });

export interface NoteInput {
  title: string;
  subject?: string;
  body?: string;
  link?: string;
  session?: ID | null;
  student_ids?: ID[];
  all_students?: boolean;
  is_pinned?: boolean;
  file?: PickedFile | null;
  remove_file?: boolean;
}

export function useNoteMutations() {
  const invalidate = useInvalidate();
  const done = () => invalidate("notes", "sessions", "dashboard");
  return {
    create: useMutation({ mutationFn: (v: NoteInput) => api.post<Note>("/notes/", toFormData({ ...v })), onSuccess: done }),
    update: useMutation({
      mutationFn: ({ id, ...v }: Partial<NoteInput> & { id: ID }) => api.patch<Note>(`/notes/${id}/`, toFormData({ ...v })),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/notes/${id}/`), onSuccess: done }),
  };
}

// ---------------------------------------------------------------- exam papers

export const useExamPapers = (params: { student?: ID; status?: string; subject?: string } = {}) =>
  useQuery({ queryKey: ["exam-papers", params], queryFn: () => api.get<ExamPaper[]>("/exam-papers/", params) });

export function useExamMutations() {
  const invalidate = useInvalidate();
  const done = () => invalidate("exam-papers", "performance", "dashboard", "me");
  return {
    upload: useMutation({
      mutationFn: (v: { student?: ID; subject: string; exam_name: string; exam_date: string; marks_obtained: string; max_marks: string; file: PickedFile }) =>
        api.post<ExamPaper>("/exam-papers/", toFormData(v)),
      onSuccess: done,
    }),
    review: useMutation({
      mutationFn: ({ id, ...v }: { id: ID; marks_obtained?: string; max_marks?: string; remarks?: string }) =>
        api.post<ExamPaper>(`/exam-papers/${id}/review/`, v),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/exam-papers/${id}/`), onSuccess: done }),
  };
}

// ---------------------------------------------------------------- performance

export const usePerformance = (studentId?: ID | "me") =>
  useQuery({
    queryKey: ["performance", studentId],
    queryFn: () => api.get<PerformanceReport>(`/performance/${studentId}/`),
    enabled: !!studentId,
  });

export const usePerformanceOverview = (params: { category?: Category; search?: string }) =>
  useQuery({
    queryKey: ["performance", "students", params],
    queryFn: () => api.get<StudentPerformanceRow[]>("/performance/students/", params),
    placeholderData: keepPreviousData,
  });

// ---------------------------------------------------------------- fees

export interface FeeFilters {
  status?: string;
  student?: ID;
  search?: string;
  page?: number;
  page_size?: number;
}

export const useFees = (filters: FeeFilters) =>
  useQuery({
    queryKey: ["fees", filters],
    queryFn: () => api.get<Paged<Fee>>("/fees/", { ...filters }),
    placeholderData: keepPreviousData,
  });

export const useFee = (id?: ID) =>
  useQuery({ queryKey: ["fees", "detail", id], queryFn: () => api.get<FeeDetail>(`/fees/${id}/`), enabled: !!id });

export const useFeeSummary = (enabled = true) =>
  useQuery({ queryKey: ["fees", "summary"], queryFn: () => api.get<FeeSummary>("/fees/summary/"), enabled });

export function useFeeMutations() {
  const invalidate = useInvalidate();
  const done = () => invalidate("fees", "dashboard");
  return {
    create: useMutation({
      mutationFn: (v: { student: ID; title: string; amount: string; due_date: string; notes?: string }) => api.post<FeeDetail>("/fees/", v),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({ id, ...v }: { id: ID; title?: string; amount?: string; notes?: string; status?: "PENDING" | "WAIVED" }) =>
        api.patch<FeeDetail>(`/fees/${id}/`, v),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: ID) => api.delete(`/fees/${id}/`), onSuccess: done }),
    flip: useMutation({
      mutationFn: ({ id, ...v }: { id: ID; new_date: string; reason: string }) => api.post<FeeDetail>(`/fees/${id}/flip-due-date/`, v),
      onSuccess: done,
    }),
    markPaid: useMutation({
      mutationFn: ({ id, ...v }: { id: ID; paid_on?: string; paid_amount?: string; payment_mode: PaymentMode; reference?: string }) =>
        api.post<FeeDetail>(`/fees/${id}/mark-paid/`, v),
      onSuccess: done,
    }),
    remind: useMutation({
      mutationFn: (id: ID) => api.post<{ message: string }>(`/fees/${id}/send-reminder/`),
      onSuccess: (d) => toast.success(d.message),
    }),
    generate: useMutation({
      mutationFn: (v: { title: string; due_date: string }) => api.post<{ created: number; skipped: number }>("/fees/generate/", v),
      onSuccess: done,
    }),
  };
}

// ---------------------------------------------------------------- notifications

export const useNotifications = () =>
  useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get<{ unread_count: number; results: AppNotification[] }>("/notifications/"),
  });

export function useNotificationMutations() {
  const invalidate = useInvalidate();
  return {
    markRead: useMutation({ mutationFn: (id: ID) => api.patch(`/notifications/${id}/`, { is_read: true }), onSuccess: () => invalidate("notifications") }),
    markAll: useMutation({ mutationFn: () => api.post("/notifications/mark-all-read/"), onSuccess: () => invalidate("notifications") }),
  };
}

// ---------------------------------------------------------------- chat

export const useChatContacts = (search?: string) =>
  useQuery({
    queryKey: ["chat", "contacts", search ?? ""],
    queryFn: () => api.get<ChatContact[]>("/chat/contacts/", { search }),
    placeholderData: keepPreviousData,
  });

export const useChatHistory = (userId?: ID) =>
  useQuery({
    queryKey: ["chat", "history", userId],
    queryFn: () => api.get<ChatMessage[]>(`/chat/${userId}/messages/`),
    enabled: !!userId,
    staleTime: 0,
  });

export const useSendAttachment = () =>
  useMutation({
    mutationFn: ({ userId, file, content }: { userId: ID; file: PickedFile; content?: string }) =>
      api.post<ChatMessage>(`/chat/${userId}/attachments/`, toFormData({ attachment: file, content })),
  });
