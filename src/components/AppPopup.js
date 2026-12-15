import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const TONES = {
  success: { icon: "checkmark-circle", color: "#13A05E", background: "#E6F8EE" },
  info: { icon: "information-circle", color: "#1066E7", background: "#E3EDFD" },
  error: { icon: "alert-circle", color: "#FF3B30", background: "#FDECEA" },
  danger: { icon: "warning", color: "#FF3B30", background: "#FDECEA" },
};

const DEFAULT_BUTTONS = [{ text: "OK" }];

export function inferTone(title, buttons) {
  if (buttons?.some((b) => b.style === "destructive")) return "danger";
  if (/^(erro|falha)/i.test(title || "")) return "error";
  return "info";
}

function orderButtons(buttons) {
  const list = buttons?.length ? buttons : DEFAULT_BUTTONS;
  return [
    ...list.filter((b) => b.style !== "cancel"),
    ...list.filter((b) => b.style === "cancel"),
  ];
}

export function AppPopup({ visible, title, message, buttons, tone, onButtonPress, onRequestClose }) {
  const palette = TONES[tone || inferTone(title, buttons)] || TONES.info;
  const ordered = orderButtons(buttons);
  const busy = ordered.some((b) => b.loading);

  function press(button) {
    if (busy) return;
    if (onButtonPress) onButtonPress(button);
    else button.onPress?.();
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => !busy && onRequestClose?.()}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={[styles.iconCircle, { backgroundColor: palette.background }]}>
            <Ionicons name={palette.icon} size={30} color={palette.color} />
          </View>

          {title ? <Text style={styles.title}>{title}</Text> : null}
          {message ? <Text style={styles.message}>{message}</Text> : null}

          <View style={styles.buttons}>
            {ordered.map((button, index) => {
              const variant =
                button.style === "cancel"
                  ? styles.buttonCancel
                  : button.style === "destructive"
                    ? styles.buttonDestructive
                    : styles.buttonPrimary;
              const textVariant =
                button.style === "cancel" ? styles.buttonTextCancel : styles.buttonTextLight;
              return (
                <TouchableOpacity
                  key={`${button.text}-${index}`}
                  style={[styles.button, variant, busy && !button.loading && styles.buttonDisabled]}
                  onPress={() => press(button)}
                  disabled={busy}
                  activeOpacity={0.8}
                >
                  {button.loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={[styles.buttonText, textVariant]} numberOfLines={1}>
                      {button.text}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

let queue = [];
const listeners = new Set();

function emit() {
  listeners.forEach((listener) => listener(queue[0] || null));
}

export function showPopup(title, message, buttons, options = {}) {
  queue = [...queue, { title, message, buttons, tone: options.tone, id: Date.now() + Math.random() }];
  emit();
}

function dismissCurrent() {
  queue = queue.slice(1);
  emit();
}

export function PopupHost() {
  const [current, setCurrent] = useState(queue[0] || null);

  useEffect(() => {
    listeners.add(setCurrent);
    setCurrent(queue[0] || null);
    return () => listeners.delete(setCurrent);
  }, []);

  if (!current) return null;

  function handleButton(button) {
    dismissCurrent();
    button.onPress?.();
  }

  function handleRequestClose() {
    const cancel = current.buttons?.find((b) => b.style === "cancel");
    if (cancel) handleButton(cancel);
    else if (!current.buttons?.some((b) => b.onPress)) dismissCurrent();
  }

  return (
    <AppPopup
      key={current.id}
      visible
      title={current.title}
      message={current.message}
      buttons={current.buttons}
      tone={current.tone}
      onButtonPress={handleButton}
      onRequestClose={handleRequestClose}
    />
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: "center",
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: "Whyte-Bold",
    color: "#1C1C1E",
    lineHeight: 26,
    textAlign: "center",
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    fontFamily: "Whyte-Regular",
    color: "#6E6E73",
    lineHeight: 22,
    textAlign: "center",
  },
  buttons: {
    width: "100%",
    gap: 10,
    marginTop: 24,
  },
  button: {
    width: "100%",
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  buttonPrimary: {
    backgroundColor: "#1066E7",
  },
  buttonDestructive: {
    backgroundColor: "#FF3B30",
  },
  buttonCancel: {
    backgroundColor: "#E5E5EA",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 15,
    fontFamily: "Whyte-Medium",
    lineHeight: 20,
    includeFontPadding: false,
  },
  buttonTextLight: {
    color: "#FFFFFF",
  },
  buttonTextCancel: {
    color: "#1C1C1E",
  },
});
