/**
 * Small UI kit shared by every screen: layout, text, buttons, inputs, badges,
 * lists and states. Plain StyleSheet so it behaves the same on Android and iOS.
 */
import { Image } from "expo-image";
import { AlertCircle, Inbox } from "lucide-react-native";
import type { ComponentType, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { errorMessage } from "@/lib/api";
import { initials } from "@/lib/format";
import { colors, radius, space, TONES, type Tone } from "@/lib/theme";

export type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

// ---------------------------------------------------------------- text

type TextVariant = "title" | "heading" | "body" | "label" | "muted" | "small";

const TEXT: Record<TextVariant, TextStyle> = {
  title: { fontSize: 24, fontWeight: "700", color: colors.text },
  heading: { fontSize: 17, fontWeight: "600", color: colors.text },
  body: { fontSize: 15, color: colors.text },
  label: { fontSize: 13, fontWeight: "600", color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  small: { fontSize: 12, color: colors.muted },
};

export function Text({
  variant = "body",
  style,
  children,
  numberOfLines,
}: {
  variant?: TextVariant;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
}) {
  return (
    <RNText style={[TEXT[variant], style]} numberOfLines={numberOfLines}>
      {children}
    </RNText>
  );
}

// ---------------------------------------------------------------- layout

/** Scrollable screen body with pull-to-refresh. */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
  padded = true,
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  padded?: boolean;
}) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[padded && { padding: space.lg, gap: space.md }, { paddingBottom: 48 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[s.card, style]}>{children}</View>;
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text variant="heading">{title}</Text>
        {action}
      </Row>
      {children}
    </View>
  );
}

export const Divider = () => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;

// ---------------------------------------------------------------- buttons

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

const BUTTON: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.brand, fg: colors.white },
  secondary: { bg: colors.white, fg: colors.text, border: colors.border },
  danger: { bg: colors.danger, fg: colors.white },
  ghost: { bg: "transparent", fg: colors.brand },
};

export function Button({
  title,
  onPress,
  variant = "primary",
  icon: Icon,
  loading,
  disabled,
  small,
  style,
}: {
  title?: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconType;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = BUTTON[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        s.button,
        small && s.buttonSmall,
        !title && { paddingHorizontal: 0, width: small ? 36 : 46 },
        { backgroundColor: v.bg, borderColor: v.border ?? v.bg },
        (pressed || off) && { opacity: off ? 0.5 : 0.8 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} size="small" /> : Icon ? <Icon size={small ? 16 : 18} color={v.fg} /> : null}
      {title ? <RNText style={{ color: v.fg, fontWeight: "600", fontSize: small ? 13 : 15 }}>{title}</RNText> : null}
    </Pressable>
  );
}

// ---------------------------------------------------------------- inputs

export function Field({ label, error, hint, children, style }: { label?: string; error?: string; hint?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <Text variant="label">{label}</Text> : null}
      {children}
      {error ? <Text variant="small" style={{ color: colors.danger }}>{error}</Text> : hint ? <Text variant="small">{hint}</Text> : null}
    </View>
  );
}

/** Text input with label/error. `style` sizes the field (e.g. flex: 1 in a Row); `inputStyle` styles the box. */
export function Input({ label, error, hint, style, inputStyle, ...props }: Omit<TextInputProps, "style"> & { label?: string; error?: string; hint?: string; style?: StyleProp<ViewStyle>; inputStyle?: StyleProp<TextStyle> }) {
  return (
    <Field label={label} error={error} hint={hint} style={style}>
      <TextInput
        placeholderTextColor={colors.faint}
        style={[s.input, props.multiline && { minHeight: 96, textAlignVertical: "top", paddingTop: 12 }, error && { borderColor: colors.danger }, inputStyle]}
        {...props}
      />
    </Field>
  );
}

/** Horizontal pill selector, used for tabs and small enum pickers. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  scroll,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  scroll?: boolean;
}) {
  const pills = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.pill, on && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
        <RNText style={{ color: on ? colors.white : colors.text, fontWeight: "500", fontSize: 13 }}>{o.label}</RNText>
      </Pressable>
    );
  });
  if (scroll)
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {pills}
      </ScrollView>
    );
  return <Row style={{ flexWrap: "wrap" }}>{pills}</Row>;
}

// ---------------------------------------------------------------- display

export function Badge({ label, tone = "gray" }: { label: string; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <View style={[s.badge, { backgroundColor: t.bg }]}>
      <RNText style={{ color: t.fg, fontSize: 12, fontWeight: "600" }}>{label}</RNText>
    </View>
  );
}

export function Avatar({ name, src, size = 40 }: { name?: string; src?: string | null; size?: number }) {
  if (src) return <Image source={{ uri: src }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" }}>
      <RNText style={{ color: colors.brandDark, fontWeight: "700", fontSize: size * 0.38 }}>{initials(name)}</RNText>
    </View>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: Tone }) {
  return (
    <Card style={{ flex: 1, minWidth: 140, gap: 2 }}>
      <Text variant="small">{label}</Text>
      <RNText style={{ fontSize: 22, fontWeight: "700", color: tone ? TONES[tone].fg : colors.text }}>{value}</RNText>
      {hint ? <Text variant="small">{hint}</Text> : null}
    </Card>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>{children}</View>;
}

/** Tappable list row: avatar/icon on the left, title + subtitle, trailing content. */
export function ListItem({
  title,
  subtitle,
  left,
  right,
  onPress,
}: {
  title: string;
  subtitle?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
}) {
  return (
    <Card onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" numberOfLines={1} style={{ fontSize: 15 }}>
          {title}
        </Text>
        {typeof subtitle === "string" ? (
          <Text variant="small" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}
      </View>
      {right}
    </Card>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Row style={{ justifyContent: "space-between", paddingVertical: 6 }} gap={space.md}>
      <Text variant="muted">{label}</Text>
      {typeof value === "string" || typeof value === "number" ? (
        <Text style={{ flexShrink: 1, textAlign: "right", fontWeight: "500" }}>{value}</Text>
      ) : (
        value
      )}
    </Row>
  );
}

// ---------------------------------------------------------------- states

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 48, backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.brand} size="large" />
    </View>
  );
}

export function EmptyState({ title, description, action, icon: Icon = Inbox }: { title: string; description?: string; action?: ReactNode; icon?: IconType }) {
  return (
    <View style={{ alignItems: "center", padding: 32, gap: space.sm }}>
      <Icon size={36} color={colors.faint} />
      <Text variant="heading" style={{ textAlign: "center" }}>
        {title}
      </Text>
      {description ? (
        <Text variant="muted" style={{ textAlign: "center" }}>
          {description}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={AlertCircle}
      title="Something went wrong"
      description={errorMessage(error)}
      action={onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : undefined}
    />
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  button: {
    minHeight: 46,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  buttonSmall: { minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.sm },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    backgroundColor: colors.white,
    fontSize: 15,
    color: colors.text,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full, alignSelf: "flex-start" },
});
