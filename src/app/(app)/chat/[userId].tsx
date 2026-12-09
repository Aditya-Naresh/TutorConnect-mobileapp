import { useQueryClient } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Paperclip, Send, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pickDocument } from "@/components/forms";
import { Badge, ErrorState, Loading, Row, Text } from "@/components/ui";
import type { PickedFile } from "@/lib/api";
import { absoluteUrl, openFile } from "@/lib/files";
import { dayjs, fmtTime } from "@/lib/format";
import { useChatContacts, useChatHistory, useSendAttachment, useUser } from "@/lib/queries";
import { colors, radius, space } from "@/lib/theme";
import { toast } from "@/lib/toast";
import type { ChatMessage } from "@/lib/types";
import { useSocket } from "@/lib/useSocket";
import { useMe } from "@/store/auth";

const isImage = (url: string) => /\.(png|jpe?g|gif|webp|heic)(\?|$)/i.test(url);

type Row_ = { kind: "day"; day: string } | { kind: "msg"; m: ChatMessage };

export default function ChatThreadScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const partnerId = Number(userId);
  const me = useMe();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const historyKey = ["chat", "history", partnerId];
  const { data: messages, isLoading, error } = useChatHistory(partnerId);
  const { data: contacts } = useChatContacts();
  const contact = contacts?.find((c) => c.user.id === partnerId);
  const isManager = me.role === "ADMIN" || me.role === "SALES" || me.role === "COORDINATOR";
  const { data: fallback } = useUser(!contact && isManager && contacts ? partnerId : undefined);
  const name = contact?.user.full_name ?? fallback?.full_name ?? "Conversation";
  const sendAttachment = useSendAttachment();
  const [text, setText] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const listRef = useRef<FlatList<Row_>>(null);

  const append = (m: ChatMessage) => qc.setQueryData<ChatMessage[]>(historyKey, (old = []) => (old.some((x) => x.id === m.id) ? old : [...old, m]));

  const { status, send } = useSocket<{ type: string; message: ChatMessage }>(`/chat/${partnerId}/`, {
    onOpen: (ws) => ws.send(JSON.stringify({ type: "seen" })),
    onMessage: (msg) => {
      if (msg.type !== "message") return;
      append(msg.message);
      if (msg.message.user !== me.id) send({ type: "seen" });
      qc.invalidateQueries({ queryKey: ["chat", "contacts"] });
    },
  });

  useEffect(() => {
    if (error) toast.error("You can't message this person.");
  }, [error]);

  // Newest at the bottom: render an inverted list of day separators + messages.
  const rows = useMemo(() => {
    const out: Row_[] = [];
    let lastDay = "";
    for (const m of messages ?? []) {
      const day = dayjs(m.timestamp).format("YYYY-MM-DD");
      if (day !== lastDay) out.push({ kind: "day", day });
      lastDay = day;
      out.push({ kind: "msg", m });
    }
    return out.reverse();
  }, [messages]);

  const submit = async () => {
    const content = text.trim();
    if (file) {
      const m = await sendAttachment.mutateAsync({ userId: partnerId, file, content });
      append(m);
      setFile(null);
      setText("");
      return;
    }
    if (!content) return;
    if (send({ message: content })) setText("");
    else toast.error("Not connected. Trying to reconnect…");
  };

  if (isLoading) return <Loading />;
  if (error) return <ErrorState error={error} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}>
      <Stack.Screen options={{ title: name, headerRight: () => (status !== "open" ? <Badge label={status === "connecting" ? "Connecting…" : "Offline"} tone="amber" /> : null) }} />
      <FlatList
        ref={listRef}
        inverted
        data={rows}
        keyExtractor={(r) => (r.kind === "day" ? `d${r.day}` : `m${r.m.id}`)}
        contentContainerStyle={{ padding: space.md, gap: 6 }}
        ListEmptyComponent={
          <Text variant="muted" style={{ textAlign: "center", padding: 24, transform: [{ scaleY: -1 }] }}>
            Say hello 👋
          </Text>
        }
        renderItem={({ item }) => {
          if (item.kind === "day")
            return (
              <Text variant="small" style={{ alignSelf: "center", marginVertical: 8 }}>
                {dayjs(item.day).isSame(dayjs(), "day") ? "Today" : dayjs(item.day).format("ddd D MMM")}
              </Text>
            );
          const m = item.m;
          const mine = m.user === me.id;
          return (
            <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", backgroundColor: mine ? colors.brand : colors.card, borderRadius: radius.lg, padding: 10, gap: 4, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
              {m.attachment ? (
                isImage(m.attachment) ? (
                  <Pressable onPress={() => openFile(m.attachment)}>
                    <Image source={{ uri: absoluteUrl(m.attachment) }} style={{ width: 200, height: 150, borderRadius: radius.sm }} contentFit="cover" />
                  </Pressable>
                ) : (
                  <Pressable onPress={() => openFile(m.attachment)}>
                    <Row gap={6}>
                      <Paperclip size={14} color={mine ? colors.white : colors.brand} />
                      <Text style={{ color: mine ? colors.white : colors.brand, textDecorationLine: "underline" }}>Attachment</Text>
                    </Row>
                  </Pressable>
                )
              ) : null}
              {m.content ? <Text style={{ color: mine ? colors.white : colors.text }}>{m.content}</Text> : null}
              <Text variant="small" style={{ color: mine ? "rgba(255,255,255,0.75)" : colors.muted, alignSelf: "flex-end", fontSize: 11 }}>
                {fmtTime(m.timestamp)}
                {mine && m.seen ? " · Seen" : ""}
              </Text>
            </View>
          );
        }}
      />
      {file ? (
        <Row style={{ paddingHorizontal: space.md, paddingTop: 6 }}>
          <Paperclip size={14} color={colors.muted} />
          <Text variant="small" numberOfLines={1} style={{ flex: 1 }}>
            {file.name}
          </Text>
          <Pressable onPress={() => setFile(null)} hitSlop={8}>
            <X size={16} color={colors.muted} />
          </Pressable>
        </Row>
      ) : null}
      <Row style={{ padding: space.sm, paddingBottom: Math.max(insets.bottom, space.sm), backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Pressable
          onPress={async () => {
            const f = await pickDocument();
            if (f) setFile(f);
          }}
          hitSlop={8}
          style={{ padding: 8 }}
          accessibilityLabel="Attach a file"
        >
          <Paperclip size={22} color={colors.muted} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Message"
          placeholderTextColor={colors.faint}
          multiline
          style={{ flex: 1, maxHeight: 120, minHeight: 40, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, borderRadius: 20, backgroundColor: colors.bg, color: colors.text, fontSize: 15 }}
        />
        <Pressable onPress={submit} disabled={sendAttachment.isPending || (!text.trim() && !file)} style={{ padding: 10, borderRadius: 22, backgroundColor: colors.brand, opacity: !text.trim() && !file ? 0.5 : 1 }} accessibilityLabel="Send">
          <Send size={18} color={colors.white} />
        </Pressable>
      </Row>
    </KeyboardAvoidingView>
  );
}
