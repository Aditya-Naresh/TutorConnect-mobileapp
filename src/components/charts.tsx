/** Lightweight SVG charts (no chart library): category bar, score timeline, subject bars. */
import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { CATEGORY_HINT, CATEGORY_LABEL, dayjs } from "@/lib/format";
import { CATEGORY_TONE, colors, TONES } from "@/lib/theme";
import { CATEGORIES, type CategoryCounts } from "@/lib/types";
import { Card, Row, Text } from "./ui";

export const TEST_COLOR = "#257de0";
export const EXAM_COLOR = "#f47230";

const useWidth = () => {
  const [width, setWidth] = useState(0);
  return [width, (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)] as const;
};

/** Stacked bar of students per performance category, plus a legend with counts. */
export function CategoryBreakdown({ counts }: { counts: CategoryCounts }) {
  const total = CATEGORIES.reduce((sum, c) => sum + (counts[c] ?? 0), 0);
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", backgroundColor: colors.border }}>
        {total
          ? CATEGORIES.map((c) => (counts[c] ? <View key={c} style={{ flex: counts[c], backgroundColor: TONES[CATEGORY_TONE[c]].fg }} /> : null))
          : null}
      </View>
      {CATEGORIES.map((c) => (
        <Row key={c} style={{ justifyContent: "space-between" }}>
          <Row>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: TONES[CATEGORY_TONE[c]].fg }} />
            <Text>{CATEGORY_LABEL[c]}</Text>
            <Text variant="small">{CATEGORY_HINT[c]}</Text>
          </Row>
          <Text variant="label">{counts[c] ?? 0}</Text>
        </Row>
      ))}
    </Card>
  );
}

interface Point {
  date: string;
  kind: "TEST" | "EXAM";
  percentage: number | null;
}

/** Score timeline: tests and exams as two coloured series on a shared 0–100% axis. */
export function TimelineChart({ points }: { points: Point[] }) {
  const [width, onLayout] = useWidth();
  const height = 180;
  const pad = { l: 30, r: 10, t: 10, b: 22 };
  const data = points.filter((p) => p.percentage !== null).sort((a, b) => a.date.localeCompare(b.date));
  const innerW = Math.max(1, width - pad.l - pad.r);
  const innerH = height - pad.t - pad.b;
  const t0 = data.length ? dayjs(data[0]!.date).valueOf() : 0;
  const t1 = data.length ? dayjs(data[data.length - 1]!.date).valueOf() : 1;
  const x = (d: string) => pad.l + (t1 === t0 ? innerW / 2 : ((dayjs(d).valueOf() - t0) / (t1 - t0)) * innerW);
  const y = (v: number) => pad.t + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;

  return (
    <View onLayout={onLayout} style={{ gap: 8 }}>
      {width > 0 && data.length ? (
        <Svg width={width} height={height}>
          {[0, 50, 100].map((v) => (
            <Line key={v} x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={colors.border} strokeDasharray="4 4" />
          ))}
          {[0, 50, 100].map((v) => (
            <SvgText key={`l${v}`} x={pad.l - 6} y={y(v) + 4} fontSize={10} fill={colors.muted} textAnchor="end">
              {v}
            </SvgText>
          ))}
          {(["TEST", "EXAM"] as const).map((kind) => {
            const series = data.filter((p) => p.kind === kind);
            const color = kind === "TEST" ? TEST_COLOR : EXAM_COLOR;
            return (
              <G key={kind}>
                {series.length > 1 ? <Polyline points={series.map((p) => `${x(p.date)},${y(p.percentage!)}`).join(" ")} fill="none" stroke={color} strokeWidth={2} /> : null}
                {series.map((p, i) => (
                  <Circle key={i} cx={x(p.date)} cy={y(p.percentage!)} r={3.5} fill={color} />
                ))}
              </G>
            );
          })}
          <SvgText x={pad.l} y={height - 6} fontSize={10} fill={colors.muted}>
            {dayjs(data[0]!.date).format("D MMM")}
          </SvgText>
          <SvgText x={width - pad.r} y={height - 6} fontSize={10} fill={colors.muted} textAnchor="end">
            {dayjs(data[data.length - 1]!.date).format("D MMM")}
          </SvgText>
        </Svg>
      ) : (
        <Text variant="muted">No scores yet.</Text>
      )}
      <Legend />
    </View>
  );
}

export function Legend() {
  return (
    <Row gap={16}>
      <Row gap={6}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: TEST_COLOR }} />
        <Text variant="small">Tests</Text>
      </Row>
      <Row gap={6}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: EXAM_COLOR }} />
        <Text variant="small">Exams</Text>
      </Row>
    </Row>
  );
}

/** Horizontal paired bars (test vs exam average) per subject. */
export function SubjectBars({ rows }: { rows: { subject: string; test: number | null; exam: number | null }[] }) {
  const [width, onLayout] = useWidth();
  return (
    <View onLayout={onLayout} style={{ gap: 12 }}>
      {rows.map((r) => (
        <View key={r.subject} style={{ gap: 4 }}>
          <Text variant="label">{r.subject || "General"}</Text>
          {width > 0 ? (
            <Svg width={width} height={22}>
              <Rect x={0} y={0} width={width} height={9} rx={4} fill={colors.border} />
              <Rect x={0} y={0} width={((r.test ?? 0) / 100) * width} height={9} rx={4} fill={TEST_COLOR} />
              <Rect x={0} y={13} width={width} height={9} rx={4} fill={colors.border} />
              <Rect x={0} y={13} width={((r.exam ?? 0) / 100) * width} height={9} rx={4} fill={EXAM_COLOR} />
            </Svg>
          ) : null}
          <Text variant="small">
            Tests {r.test === null ? "—" : `${Math.round(r.test)}%`} · Exams {r.exam === null ? "—" : `${Math.round(r.exam)}%`}
          </Text>
        </View>
      ))}
      <Legend />
    </View>
  );
}
