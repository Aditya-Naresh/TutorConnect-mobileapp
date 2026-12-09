import { router } from "expo-router";
import { View } from "react-native";
import { DEMO_OPEN_ROOMS } from "@/lib/env";
import { dayjs, fmtTime, SESSION_STATUS_LABEL } from "@/lib/format";
import { colors, SESSION_TONE } from "@/lib/theme";
import type { SessionStatus } from "@/lib/types";
import { useMe } from "@/store/auth";
import { Badge, Button, Card, Row, Text } from "./ui";

interface SessionLike {
  id: number;
  start_time: string;
  end_time: string;
  status: SessionStatus;
  topic: string;
  subject_name: string;
  tutor_name: string;
  student_name: string;
}

/** Session summary used in lists and dashboards, with a Join button when the room is open. */
export function SessionCard({ session: s }: { session: SessionLike }) {
  const me = useMe();
  const start = dayjs(s.start_time);
  const inRoom = me.role === "TUTOR" || me.role === "STUDENT";
  const canJoin = inRoom && (s.status === "ONGOING" || (DEMO_OPEN_ROOMS && s.status === "SCHEDULED"));
  const other = me.role === "STUDENT" ? s.tutor_name : me.role === "TUTOR" ? s.student_name : `${s.tutor_name} → ${s.student_name}`;

  return (
    <Card onPress={() => router.push(`/sessions/${s.id}`)} style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
      <View style={{ alignItems: "center", width: 46 }}>
        <Text variant="small" style={{ color: colors.brand, fontWeight: "700" }}>
          {start.format("MMM").toUpperCase()}
        </Text>
        <Text style={{ fontSize: 22, fontWeight: "700" }}>{start.format("D")}</Text>
        <Text variant="small">{start.format("ddd")}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="label" numberOfLines={1} style={{ fontSize: 15 }}>
          {s.topic || s.subject_name || "Session"}
        </Text>
        <Text variant="small" numberOfLines={1}>
          {fmtTime(s.start_time)} – {fmtTime(s.end_time)} · {other}
        </Text>
        <Row>
          <Badge label={SESSION_STATUS_LABEL[s.status]} tone={SESSION_TONE[s.status]} />
          {s.subject_name && s.topic ? <Badge label={s.subject_name} /> : null}
        </Row>
      </View>
      {canJoin ? <Button small title="Join" onPress={() => router.push(`/sessions/${s.id}/room`)} /> : null}
    </Card>
  );
}
