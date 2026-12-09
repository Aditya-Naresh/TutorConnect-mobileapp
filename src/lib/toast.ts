import Toast from "react-native-toast-message";

type Action = { label: string; onPress: () => void };

const show = (type: "success" | "error" | "info", text: string, action?: Action) =>
  Toast.show({
    type,
    text1: text,
    text2: action ? `Tap to ${action.label.toLowerCase()}` : undefined,
    onPress: action
      ? () => {
          Toast.hide();
          action.onPress();
        }
      : undefined,
  });

/** Small sonner-like API over react-native-toast-message. */
export const toast = Object.assign((text: string, opts?: { action?: Action }) => show("info", text, opts?.action), {
  success: (text: string, opts?: { action?: Action }) => show("success", text, opts?.action),
  error: (text: string) => show("error", text),
  info: (text: string) => show("info", text),
});
