/**
 * Form building blocks that need native pickers: select lists, date/time fields,
 * file pickers, bottom-sheet forms and confirmation prompts.
 */
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Check, ChevronDown, Paperclip, X } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PickedFile } from "@/lib/api";
import { dayjs } from "@/lib/format";
import { colors, radius, space } from "@/lib/theme";
import { Button, Field, Row, Text } from "./ui";

// ---------------------------------------------------------------- confirm

export function confirm({
  title,
  message,
  confirmLabel = "Confirm",
  danger,
  onConfirm,
}: {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<unknown>;
}) {
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: confirmLabel, style: danger ? "destructive" : "default", onPress: () => void onConfirm() },
  ]);
}

// ---------------------------------------------------------------- sheet

/** Bottom sheet with a title bar, used for every create/edit form. */
export function Sheet({ visible, onClose, title, children, footer }: { visible: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
          <Row style={{ justifyContent: "space-between", paddingHorizontal: space.lg, paddingVertical: space.md }}>
            <Text variant="heading">{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <X size={22} color={colors.muted} />
            </Pressable>
          </Row>
          <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------- select

export interface Option<T> {
  value: T;
  label: string;
  hint?: string;
}

/** Tap-to-open list picker. With `multiple`, value is an array. */
export function Select<T extends string | number>(props: {
  label?: string;
  placeholder?: string;
  options: Option<T>[];
  error?: string;
  searchable?: boolean;
  onSearch?: (q: string) => void;
} & ({ multiple?: false; value: T | null | undefined; onChange: (v: T | null) => void; clearable?: boolean } | { multiple: true; value: T[]; onChange: (v: T[]) => void })) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const selected = props.multiple ? props.value : props.value === null || props.value === undefined ? [] : [props.value];
  const labels = props.options.filter((o) => selected.includes(o.value)).map((o) => o.label);
  const shown = props.onSearch || !q ? props.options : props.options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));

  const pick = (v: T) => {
    if (props.multiple) props.onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
    else {
      props.onChange(v);
      setOpen(false);
    }
  };

  return (
    <Field label={props.label} error={props.error}>
      <Pressable onPress={() => setOpen(true)} style={[s.input, props.error && { borderColor: colors.danger }]}>
        <Text style={{ flex: 1, color: labels.length ? colors.text : colors.faint }} numberOfLines={1}>
          {labels.length ? labels.join(", ") : (props.placeholder ?? "Select…")}
        </Text>
        <ChevronDown size={18} color={colors.muted} />
      </Pressable>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={props.label ?? "Select"}
        footer={
          props.multiple ? (
            <Button title="Done" onPress={() => setOpen(false)} />
          ) : !props.multiple && props.clearable && selected.length ? (
            <Button
              title="Clear"
              variant="secondary"
              onPress={() => {
                props.onChange(null);
                setOpen(false);
              }}
            />
          ) : undefined
        }
      >
        {props.searchable || props.onSearch ? (
          <TextInput
            placeholder="Search…"
            placeholderTextColor={colors.faint}
            value={q}
            onChangeText={(t) => {
              setQ(t);
              props.onSearch?.(t);
            }}
            style={[s.input, { color: colors.text }]}
          />
        ) : null}
        <FlatList
          scrollEnabled={false}
          data={shown}
          keyExtractor={(o) => String(o.value)}
          ListEmptyComponent={<Text variant="muted">Nothing to choose from.</Text>}
          renderItem={({ item }) => (
            <Pressable onPress={() => pick(item.value)} style={s.option}>
              <View style={{ flex: 1 }}>
                <Text>{item.label}</Text>
                {item.hint ? <Text variant="small">{item.hint}</Text> : null}
              </View>
              {selected.includes(item.value) ? <Check size={18} color={colors.brand} /> : null}
            </Pressable>
          )}
        />
      </Sheet>
    </Field>
  );
}

// ---------------------------------------------------------------- date / time

/**
 * Date or date+time field. Android shows the native dialogs (date, then time);
 * iOS shows an inline spinner in a sheet. Value is a Date or null.
 */
export function DateField({
  label,
  value,
  onChange,
  mode = "date",
  error,
  minimumDate,
}: {
  label?: string;
  value: Date | null;
  onChange: (d: Date) => void;
  mode?: "date" | "datetime";
  error?: string;
  minimumDate?: Date;
}) {
  const [step, setStep] = useState<null | "date" | "time">(null);
  const [draft, setDraft] = useState<Date>(value ?? new Date());
  const text = value ? dayjs(value).format(mode === "date" ? "D MMM YYYY" : "ddd D MMM YYYY, h:mm A") : "";

  const onAndroid = (e: DateTimePickerEvent, d?: Date) => {
    if (e.type !== "set" || !d) return setStep(null);
    if (step === "date" && mode === "datetime") {
      const base = value ?? new Date();
      setDraft(dayjs(d).hour(base.getHours()).minute(base.getMinutes()).toDate());
      setStep("time");
    } else if (step === "time") {
      setStep(null);
      onChange(dayjs(draft).hour(d.getHours()).minute(d.getMinutes()).second(0).toDate());
    } else {
      setStep(null);
      onChange(d);
    }
  };

  return (
    <Field label={label} error={error}>
      <Pressable
        onPress={() => {
          setDraft(value ?? new Date());
          setStep("date");
        }}
        style={[s.input, error && { borderColor: colors.danger }]}
      >
        <Text style={{ flex: 1, color: text ? colors.text : colors.faint }}>{text || (mode === "date" ? "Pick a date" : "Pick date & time")}</Text>
        <ChevronDown size={18} color={colors.muted} />
      </Pressable>
      {Platform.OS === "android" && step ? (
        <DateTimePicker value={draft} mode={step} onChange={onAndroid} minimumDate={step === "date" ? minimumDate : undefined} />
      ) : null}
      {Platform.OS === "ios" ? (
        <Sheet visible={!!step} onClose={() => setStep(null)} title={label ?? "Pick"} footer={<Button title="Done" onPress={() => { setStep(null); onChange(draft); }} />}>
          <DateTimePicker value={draft} mode={mode} display="spinner" onChange={(_, d) => d && setDraft(d)} minimumDate={minimumDate} style={{ alignSelf: "center" }} />
        </Sheet>
      ) : null}
    </Field>
  );
}

// ---------------------------------------------------------------- files

export async function pickDocument(type: string | string[] = "*/*"): Promise<PickedFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  return { uri: a.uri, name: a.name, mimeType: a.mimeType };
}

export async function pickImage(): Promise<PickedFile | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  return { uri: a.uri, name: a.fileName ?? `photo-${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" };
}

export function FileField({
  label,
  value,
  onChange,
  type,
  error,
  hint,
}: {
  label?: string;
  value: PickedFile | null;
  onChange: (f: PickedFile | null) => void;
  type?: string | string[];
  error?: string;
  hint?: string;
}) {
  return (
    <Field label={label} error={error} hint={hint}>
      <Row>
        <Pressable
          onPress={async () => {
            const f = await pickDocument(type);
            if (f) onChange(f);
          }}
          style={[s.input, { flex: 1 }, error && { borderColor: colors.danger }]}
        >
          <Paperclip size={16} color={colors.muted} />
          <Text style={{ flex: 1, color: value ? colors.text : colors.faint }} numberOfLines={1}>
            {value?.name ?? "Choose a file"}
          </Text>
        </Pressable>
        {value ? <Button icon={X} variant="secondary" onPress={() => onChange(null)} /> : null}
      </Row>
    </Field>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.4)" },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: "90%" },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    backgroundColor: colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  option: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
