import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Stack } from "expo-router";
import { GraduationCap } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { z } from "zod";
import { Button, Input, Text } from "@/components/ui";
import { api, toApiError } from "@/lib/api";
import { colors, radius, space } from "@/lib/theme";
import type { LoginResponse } from "@/lib/types";
import { useAuth } from "@/store/auth";

const schema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
type Values = z.infer<typeof schema>;

export default function LoginScreen() {
  const setSession = useAuth((s) => s.setSession);
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const session = await api.post<LoginResponse>("/accounts/login/", { ...values, email: values.email.trim().toLowerCase() });
      setSession(session);
    } catch (e) {
      setError(toApiError(e).message);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: space.xl, gap: space.lg }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "center", gap: space.sm, marginBottom: space.lg }}>
          <View style={{ backgroundColor: colors.brand, padding: 14, borderRadius: radius.lg }}>
            <GraduationCap size={32} color={colors.white} />
          </View>
          <Text variant="title">TutorConnect</Text>
          <Text variant="muted">Sign in with the account your centre created for you.</Text>
        </View>
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <Input label="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" value={field.value} onChangeText={field.onChange} error={formState.errors.email?.message} />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <Input label="Password" secureTextEntry autoComplete="password" textContentType="password" value={field.value} onChangeText={field.onChange} onSubmitEditing={() => onSubmit()} returnKeyType="go" error={formState.errors.password?.message} />
          )}
        />
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <Button title="Sign in" onPress={onSubmit} loading={formState.isSubmitting} />
        <Link href="/forgot-password" style={{ alignSelf: "center", color: colors.brand, fontWeight: "500", padding: space.sm }}>
          Forgot your password?
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
