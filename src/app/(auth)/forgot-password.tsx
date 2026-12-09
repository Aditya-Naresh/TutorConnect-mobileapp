import { useState } from "react";
import { View } from "react-native";
import { Button, Input, Screen, Text } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { colors } from "@/lib/theme";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email");
    setBusy(true);
    setError(null);
    try {
      await api.post("/accounts/forgot-password/", { email: email.trim().toLowerCase() });
      setSent(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text variant="title">Reset your password</Text>
      {sent ? (
        <Text variant="muted">If an account exists for {email.trim()}, we've emailed a reset link. Open it on any device to choose a new password, then sign in here.</Text>
      ) : (
        <View style={{ gap: 16 }}>
          <Text variant="muted">We'll email you a link to set a new password.</Text>
          <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} onSubmitEditing={submit} />
          {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
          <Button title="Send reset link" onPress={submit} loading={busy} />
        </View>
      )}
    </Screen>
  );
}
