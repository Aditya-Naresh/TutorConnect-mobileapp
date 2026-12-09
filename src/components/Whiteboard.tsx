import { Eraser, Pencil, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { PanResponder, Pressable, View, type LayoutChangeEvent } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { colors, radius } from "@/lib/theme";
import { Row, Text } from "./ui";

/**
 * Shared whiteboard, wire-compatible with the web app: strokes are segments in
 * normalised 0..1 coordinates on a 4:3 board, size relative to a 1000px-wide board.
 */
type Seg = [number, number, number, number];
export interface Stroke {
  segs: Seg[];
  color: string;
  size: number;
}

export interface WhiteboardHandle {
  applyRemote: (stroke: Stroke) => void;
  clear: () => void;
}

const COLORS = ["#0f172a", "#4f46e5", "#e11d48", "#059669", "#d97706"];
const ERASER = "#ffffff";

const toPath = (segs: Seg[], w: number, h: number) => segs.map(([x1, y1, x2, y2]) => `M${x1 * w} ${y1 * h}L${x2 * w} ${y2 * h}`).join("");

export function Whiteboard({ onStroke, onClear, ref }: { onStroke: (s: Stroke) => void; onClear: () => void; ref?: Ref<WhiteboardHandle> }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [color, setColor] = useState(COLORS[0]!);
  const [eraser, setEraser] = useState(false);
  const tool = useRef({ color: COLORS[0]!, size: 4 });
  const drawing = useRef<{ last: [number, number] | null; pending: Seg[] }>({ last: null, pending: [] });
  const sizeRef = useRef(size);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  useEffect(() => {
    tool.current = { color: eraser ? ERASER : color, size: eraser ? 28 : 4 };
  }, [color, eraser]);

  const push = useCallback((stroke: Stroke) => setStrokes((prev) => [...prev, stroke]), []);

  useImperativeHandle(ref, () => ({ applyRemote: push, clear: () => setStrokes([]) }), [push]);

  // Flush batched segments to the peer every ~40ms (same cadence as the web board).
  const onStrokeRef = useRef(onStroke);
  useEffect(() => {
    onStrokeRef.current = onStroke;
  });
  useEffect(() => {
    const timer = setInterval(() => {
      const pending = drawing.current.pending;
      if (!pending.length) return;
      drawing.current.pending = [];
      onStrokeRef.current({ segs: pending, ...tool.current });
    }, 40);
    return () => clearInterval(timer);
  }, []);

  const point = (x: number, y: number): [number, number] => {
    const { w, h } = sizeRef.current;
    return [Math.max(0, Math.min(1, x / w)), Math.max(0, Math.min(1, y / h))];
  };

  // Created once; the handlers read refs only inside touch events (never during render).
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        drawing.current.last = point(e.nativeEvent.locationX, e.nativeEvent.locationY);
      },
      onPanResponderMove: (e) => {
        const last = drawing.current.last;
        if (!last) return;
        const next = point(e.nativeEvent.locationX, e.nativeEvent.locationY);
        const seg: Seg = [last[0], last[1], next[0], next[1]];
        push({ segs: [seg], ...tool.current });
        drawing.current.pending.push(seg);
        drawing.current.last = next;
      },
      onPanResponderRelease: () => {
        drawing.current.last = null;
      },
      onPanResponderTerminate: () => {
        drawing.current.last = null;
      },
    }),
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  return (
    <View style={{ gap: 10 }}>
      <Row>
        {COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => {
              setColor(c);
              setEraser(false);
            }}
            accessibilityLabel={`Colour ${c}`}
            style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: 3, borderColor: !eraser && color === c ? colors.brand : "transparent" }}
          />
        ))}
        <Pressable onPress={() => setEraser(false)} style={{ padding: 6, borderRadius: 8, backgroundColor: !eraser ? colors.brandSoft : "transparent" }} accessibilityLabel="Pen">
          <Pencil size={18} color={!eraser ? colors.brandDark : colors.muted} />
        </Pressable>
        <Pressable onPress={() => setEraser(true)} style={{ padding: 6, borderRadius: 8, backgroundColor: eraser ? colors.brandSoft : "transparent" }} accessibilityLabel="Eraser">
          <Eraser size={18} color={eraser ? colors.brandDark : colors.muted} />
        </Pressable>
        <Pressable
          onPress={() => {
            setStrokes([]);
            onClear();
          }}
          style={{ marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 4, padding: 6 }}
        >
          <Trash2 size={16} color={colors.muted} />
          <Text variant="small">Clear</Text>
        </Pressable>
      </Row>
      <View onLayout={onLayout} {...responder.panHandlers} style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md, overflow: "hidden", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }}>
        {size.w > 0 ? (
          <Svg width={size.w} height={size.h} pointerEvents="none">
            <Rect x={0} y={0} width={size.w} height={size.h} fill={ERASER} />
            {strokes.map((s, i) => (
              <Path key={i} d={toPath(s.segs, size.w, size.h)} stroke={s.color} strokeWidth={(s.size * size.w) / 1000} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}
