/**
 * Live session room: 1:1 video call + shared whiteboard.
 * Wire-compatible with the web room: same signalling messages over /ws/session/<id>/,
 * the lower user id makes the offer, and strokes use the same normalised format.
 */
import { router, useLocalSearchParams } from "expo-router";
import { useKeepAwake } from "expo-keep-awake";
import { ArrowLeft, Mic, MicOff, PhoneOff, RefreshCcw, Video, VideoOff, Wifi, WifiOff } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { mediaDevices, MediaStream, RTCIceCandidate, RTCPeerConnection, RTCSessionDescription, RTCView } from "react-native-webrtc";
import { SafeAreaView } from "react-native-safe-area-context";
import { confirm } from "@/components/forms";
import { Avatar, Badge, Button, EmptyState, ErrorState, Loading, Row, Segmented, Text } from "@/components/ui";
import { Whiteboard, type Stroke, type WhiteboardHandle } from "@/components/Whiteboard";
import { DEMO_OPEN_ROOMS, ICE_SERVERS } from "@/lib/env";
import { useSession, useSessionMutations } from "@/lib/queries";
import { colors, radius, space } from "@/lib/theme";
import { toast } from "@/lib/toast";
import { useSocket } from "@/lib/useSocket";
import { useMe } from "@/store/auth";

type SDP = { type: "offer" | "answer"; sdp: string };
type ICE = { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };

type RoomMessage =
  | { type: "welcome"; you: number }
  | { type: "peer-joined" | "peer-left"; user: number; name: string }
  | { type: "peer-present"; from: number; name: string }
  | { type: "offer" | "answer"; from: number; sdp: SDP }
  | { type: "ice"; from: number; candidate: ICE }
  | ({ type: "draw"; from: number } & Stroke)
  | { type: "clear" | "end"; from: number; name: string }
  | { type: "media-state"; from: number; audio: boolean; video: boolean };

type ConnState = "new" | "connecting" | "connected" | "disconnected" | "failed" | "closed";

export default function SessionRoomScreen() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const me = useMe();
  const { data: session, isLoading, error } = useSession(sessionId);
  const { complete } = useSessionMutations();

  const board = useRef<WhiteboardHandle>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const pendingIce = useRef<ICE[]>([]);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [remoteUrl, setRemoteUrl] = useState<string | null>(null);
  const [mediaReady, setMediaReady] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const [hasMic, setHasMic] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [frontCam, setFrontCam] = useState(true);
  const [peer, setPeer] = useState<{ id: number; name: string } | null>(null);
  const [peerMedia, setPeerMedia] = useState({ audio: true, video: true });
  const [connState, setConnState] = useState<ConnState>("new");
  const [tab, setTab] = useState<"video" | "board">("video");

  const active = session && (session.status === "ONGOING" || session.status === "SCHEDULED");
  const isTutor = session?.tutor === me.id;
  const waitingForTutor = session?.status === "SCHEDULED" && !isTutor && !DEMO_OPEN_ROOMS;

  // 1. Camera + mic (fall back to audio-only, then nothing: the whiteboard still works).
  useEffect(() => {
    if (!active || waitingForTutor) return;
    let cancelled = false;
    (async () => {
      let stream: MediaStream | null = null;
      for (const constraints of [{ audio: true, video: { facingMode: "user", width: 1280, height: 720, frameRate: 30 } }, { audio: true }]) {
        try {
          stream = await mediaDevices.getUserMedia(constraints);
          break;
        } catch {
          /* try the next option */
        }
      }
      if (cancelled) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      if (!stream) toast.error("Couldn't access your camera or microphone. Check app permissions; the whiteboard still works.");
      localStream.current = stream;
      setHasCamera(!!stream?.getVideoTracks().length);
      setHasMic(!!stream?.getAudioTracks().length);
      setLocalUrl(stream?.getVideoTracks().length ? stream.toURL() : null);
      setMediaReady(true);
    })();
    return () => {
      cancelled = true;
      localStream.current?.getTracks().forEach((t) => t.stop());
      localStream.current?.release();
      localStream.current = null;
      pc.current?.close();
      pc.current = null;
    };
  }, [active, waitingForTutor]);

  // 2. Signalling socket (only after media is ready, so tracks are in the first offer).
  const { status, send } = useSocket<RoomMessage>(`/session/${sessionId}/`, {
    enabled: !!active && !waitingForTutor && mediaReady,
    onMessage: (msg) => {
      queue.current = queue.current.then(() => handle(msg)).catch((e) => console.warn("room", e));
    },
  });

  function createPeer() {
    pc.current?.close();
    pendingIce.current = [];
    const conn = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const stream = localStream.current;
    stream?.getTracks().forEach((t) => conn.addTrack(t, stream));
    if (!stream?.getAudioTracks().length) conn.addTransceiver("audio", { direction: "recvonly" });
    if (!stream?.getVideoTracks().length) conn.addTransceiver("video", { direction: "recvonly" });
    conn.addEventListener("icecandidate", (e) => {
      if (e.candidate) send({ type: "ice", candidate: e.candidate.toJSON() });
    });
    conn.addEventListener("track", (e) => {
      const remote = e.streams[0];
      if (remote) setRemoteUrl(remote.toURL());
    });
    conn.addEventListener("connectionstatechange", () => setConnState(conn.connectionState));
    pc.current = conn;
    setConnState("new");
    return conn;
  }

  async function flushIce() {
    const conn = pc.current;
    if (!conn?.remoteDescription) return;
    for (const c of pendingIce.current.splice(0)) await conn.addIceCandidate(new RTCIceCandidate(c)).catch(() => undefined);
  }

  async function makeOffer() {
    const conn = createPeer();
    await conn.setLocalDescription(await conn.createOffer({}));
    send({ type: "offer", sdp: conn.localDescription?.toJSON() });
  }

  function announceMedia() {
    send({ type: "media-state", audio: micOn, video: camOn && hasCamera });
  }

  async function handle(msg: RoomMessage) {
    switch (msg.type) {
      case "welcome":
        return;
      case "peer-joined":
        setPeer({ id: msg.user, name: msg.name });
        send({ type: "peer-present" });
        announceMedia();
        if (me.id < msg.user) await makeOffer();
        return;
      case "peer-present":
        setPeer({ id: msg.from, name: msg.name });
        announceMedia();
        if (me.id < msg.from) await makeOffer();
        return;
      case "peer-left":
        setPeer(null);
        setRemoteUrl(null);
        pc.current?.close();
        pc.current = null;
        setConnState("closed");
        return;
      case "offer": {
        const conn = createPeer();
        await conn.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        await flushIce();
        await conn.setLocalDescription(await conn.createAnswer());
        send({ type: "answer", sdp: conn.localDescription?.toJSON() });
        return;
      }
      case "answer":
        if (pc.current && pc.current.signalingState === "have-local-offer") {
          await pc.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await flushIce();
        }
        return;
      case "ice":
        if (pc.current?.remoteDescription) await pc.current.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => undefined);
        else pendingIce.current.push(msg.candidate);
        return;
      case "draw":
        board.current?.applyRemote({ segs: msg.segs, color: msg.color, size: msg.size });
        return;
      case "clear":
        board.current?.clear();
        return;
      case "media-state":
        setPeerMedia({ audio: msg.audio, video: msg.video });
        return;
      case "end":
        toast.info(`${msg.name} ended the session.`);
        router.back();
        return;
    }
  }

  const toggleMic = () => {
    const next = !micOn;
    localStream.current?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
    send({ type: "media-state", audio: next, video: camOn && hasCamera });
  };
  const toggleCam = () => {
    const next = !camOn;
    localStream.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCamOn(next);
    send({ type: "media-state", audio: micOn, video: next });
  };
  const flipCam = () => {
    // react-native-webrtc's non-standard switch between front and back cameras.
    localStream.current?.getVideoTracks().forEach((t) => (t as unknown as { _switchCamera: () => void })._switchCamera());
    setFrontCam((f) => !f);
  };

  const endForEveryone = () =>
    confirm({
      title: "End the session for everyone?",
      message: "The session will be marked complete. You can add a summary and a test afterwards.",
      confirmLabel: "End session",
      danger: true,
      onConfirm: async () => {
        send({ type: "end" });
        await complete.mutateAsync({ id: sessionId });
        router.back();
        toast.success("Session completed. Add a quick test to check understanding.", {
          action: { label: "Create test", onPress: () => router.push(`/tests/new?session=${sessionId}`) },
        });
      },
    });

  if (isLoading) return <Loading />;
  if (error || !session) return <ErrorState error={error} />;

  const back = (
    <Button
      title="Back to session"
      variant="secondary"
      onPress={() => router.back()}
    />
  );
  if (!active)
    return (
      <SafeAreaView style={styles.center}>
        <EmptyState title="This session has ended" description="The room is only open for scheduled or live sessions." action={back} />
      </SafeAreaView>
    );
  if (waitingForTutor)
    return (
      <SafeAreaView style={styles.center}>
        <EmptyState title="Waiting for your tutor" description="The room opens as soon as your tutor starts the session. You'll get a notification." action={back} />
      </SafeAreaView>
    );

  const otherName = peer?.name ?? (isTutor ? session.student_name : session.tutor_name);
  const connected = connState === "connected";
  const showRemote = !!remoteUrl && peerMedia.video;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top", "bottom"]}>
      <Row style={{ paddingHorizontal: space.lg, paddingVertical: space.sm }}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <ArrowLeft size={24} color={colors.text} />
        </Pressable>
        <Text variant="heading" numberOfLines={1} style={{ flex: 1 }}>
          {session.topic || session.subject_name || "Live session"}
        </Text>
        <Row gap={4}>
          {status === "open" ? <Wifi size={14} color={colors.success} /> : <WifiOff size={14} color={colors.danger} />}
          <Badge
            tone={status === "open" ? (peer ? "green" : "amber") : "red"}
            label={status !== "open" ? "Reconnecting…" : peer ? (connected ? `With ${peer.name}` : "Connecting…") : `Waiting for ${otherName}`}
          />
        </Row>
      </Row>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "video", label: "Video" },
            { value: "board", label: "Whiteboard" },
          ]}
        />
      </View>

      {/* Both panes stay mounted so the call and the board keep running while switching. */}
      <View style={[{ flex: 1, paddingHorizontal: space.lg }, tab !== "video" && styles.hidden]}>
        <View style={styles.stage}>
          {showRemote ? (
            <RTCView streamURL={remoteUrl} style={StyleSheet.absoluteFill} objectFit="cover" />
          ) : (
            <View style={styles.placeholder}>
              <Avatar name={otherName} size={88} />
              <Text style={{ color: "#cbd5e1" }}>{peer ? (peerMedia.video ? "Connecting…" : `${otherName}'s camera is off`) : `Waiting for ${otherName} to join…`}</Text>
            </View>
          )}
          {/* Remote audio plays even when no video view is mounted. */}
          {peer && !peerMedia.audio ? (
            <View style={styles.muted}>
              <MicOff size={16} color={colors.white} />
            </View>
          ) : null}
          <View style={styles.pip}>
            {localUrl && camOn ? (
              <RTCView streamURL={localUrl} style={StyleSheet.absoluteFill} objectFit="cover" mirror={frontCam} zOrder={1} />
            ) : (
              <View style={[styles.placeholder, { gap: 0 }]}>
                <Avatar name={me.full_name} src={me.profile_pic} size={40} />
              </View>
            )}
          </View>
        </View>
      </View>
      <ScrollView style={[{ flex: 1 }, tab !== "board" && styles.hidden]} contentContainerStyle={{ paddingHorizontal: space.lg }} scrollEnabled={false}>
        <Whiteboard ref={board} onStroke={(s) => send({ type: "draw", ...s })} onClear={() => send({ type: "clear" })} />
      </ScrollView>

      <Row style={styles.controls} gap={space.md}>
        <Button icon={micOn ? Mic : MicOff} variant={micOn ? "secondary" : "danger"} onPress={toggleMic} disabled={!hasMic} />
        <Button icon={camOn ? Video : VideoOff} variant={camOn ? "secondary" : "danger"} onPress={toggleCam} disabled={!hasCamera} />
        <Button icon={RefreshCcw} variant="secondary" onPress={flipCam} disabled={!hasCamera || !camOn} />
        <Button title="Leave" variant="secondary" onPress={() => router.back()} />
        {isTutor ? <Button title="End" icon={PhoneOff} variant="danger" onPress={endForEveryone} /> : null}
      </Row>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", backgroundColor: colors.bg },
  hidden: { display: "none" },
  stage: { flex: 1, borderRadius: radius.lg, overflow: "hidden", backgroundColor: "#0f172a" },
  placeholder: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", gap: space.md },
  muted: { position: "absolute", top: 12, left: 12, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 999, padding: 6 },
  pip: {
    position: "absolute",
    right: 12,
    bottom: 12,
    width: 110,
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: "#1e293b",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.25)",
  },
  controls: { justifyContent: "center", paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.card },
});
