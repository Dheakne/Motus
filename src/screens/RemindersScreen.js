/**
 * RemindersScreen - lembretes configurados pelo usuário (RF-008).
 * A pessoa cria até 5 lembretes, escolhendo tipo (categoria de áudio ou exercício
 * semanal), horário e dias da semana. Nada é enviado sem ela criar e ativar (RNE-014).
 */

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { showPopup } from "../components/AppPopup";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  createReminder,
  deleteReminder,
  fetchReminderCategories,
  fetchReminders,
  getNotificationPermission,
  getReminderDiagnostics,
  sendTestNotification,
  syncScheduledReminders,
  updateReminder,
} from "../services/reminders";
import {
  ALL_DAYS,
  DAY_LETTERS,
  MAX_REMINDERS,
  WEEK_ORDER,
  clampTime,
  daysLabel,
  formatReminderTime,
  reminderError,
  shiftTime,
  toggleDay,
} from "../utils/reminders";

const NEW_REMINDER = {
  kind: null,
  category_id: null,
  hour: 8,
  minute: 0,
  days: ALL_DAYS,
  enabled: true,
};

export default function RemindersScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reminders, setReminders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [permission, setPermission] = useState(null);
  const [editing, setEditing] = useState(null); // { id?, ...campos } ou null
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    try {
      const [list, cats, perm] = await Promise.all([
        fetchReminders(),
        fetchReminderCategories(),
        getNotificationPermission(false),
      ]);
      setReminders(list);
      setCategories(cats);
      setPermission(perm);
      return { list, cats };
    } catch (error) {
      console.error("[RemindersScreen] load error:", error);
      showPopup("Erro", "Não foi possível carregar seus lembretes.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const [diagnostics, setDiagnostics] = useState(null);

  async function refreshDiagnostics() {
    if (!__DEV__) return;
    try {
      setDiagnostics(await getReminderDiagnostics());
    } catch (error) {
      setDiagnostics({ error: String(error?.message || error) });
    }
  }

  useEffect(() => {
    refreshDiagnostics();
  }, []);

  // Recarrega da conta e reagenda as notificações deste aparelho.
  // Um erro no agendamento aparece num alerta (o formulário já fechou).
  async function reloadAndSync() {
    const result = await load();
    if (!result) return;
    try {
      await syncScheduledReminders(result.list, result.cats);
    } catch (error) {
      console.error("[RemindersScreen] schedule error:", error);
      showPopup(
        "Lembrete salvo, mas não agendado",
        `Não foi possível agendar a notificação neste celular. (${error?.message || error})`,
      );
    } finally {
      refreshDiagnostics();
    }
  }

  async function handleTestNotification() {
    try {
      await sendTestNotification(10);
      showPopup("Teste agendado", "Feche ou minimize o app: a notificação chega em 10 segundos.", undefined, { tone: "success" });
    } catch (error) {
      showPopup("Falha no teste", String(error?.message || error));
    } finally {
      refreshDiagnostics();
    }
  }

  function typeLabel(reminder) {
    if (reminder.kind === "exercise") return "Exercício semanal";
    const cat = categories.find((c) => c.id === reminder.category_id);
    return cat ? cat.title : "Categoria removida";
  }

  function openNew() {
    if (reminders.length >= MAX_REMINDERS) {
      showPopup("Limite atingido", `Você pode ter até ${MAX_REMINDERS} lembretes.`);
      return;
    }
    setFormError("");
    setEditing({ ...NEW_REMINDER });
  }

  function openEdit(reminder) {
    setFormError("");
    setEditing({ ...reminder });
  }

  async function handleSave() {
    const isNew = !editing.id;
    const error = reminderError(editing, reminders.length, isNew);
    if (error) {
      setFormError(error);
      return;
    }

    setSaving(true);
    try {
      // Pede a permissão ao salvar um lembrete ativo, não antes (RNE-014)
      if (editing.enabled) {
        const perm = await getNotificationPermission(true);
        setPermission(perm);
      }
      if (isNew) await createReminder(editing);
      else await updateReminder(editing.id, editing);
      setEditing(null);
      await reloadAndSync();
    } catch (err) {
      console.error("[RemindersScreen] save error:", err);
      const limit = String(err?.message || "").includes("REMINDER_LIMIT");
      setFormError(
        limit
          ? `Você pode ter até ${MAX_REMINDERS} lembretes`
          : "Não foi possível salvar. Tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(reminder, enabled) {
    // Atualiza na hora e desfaz se der erro
    setReminders((prev) => prev.map((r) => (r.id === reminder.id ? { ...r, enabled } : r)));
    try {
      if (enabled) setPermission(await getNotificationPermission(true));
      await updateReminder(reminder.id, { ...reminder, enabled });
      await reloadAndSync();
    } catch (err) {
      console.error("[RemindersScreen] toggle error:", err);
      setReminders((prev) =>
        prev.map((r) => (r.id === reminder.id ? { ...r, enabled: !enabled } : r)),
      );
      showPopup("Erro", "Não foi possível alterar o lembrete.");
    }
  }

  function handleDelete(reminder) {
    showPopup("Excluir lembrete", "Deseja excluir este lembrete?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteReminder(reminder.id);
            setEditing(null);
            await reloadAndSync();
          } catch (err) {
            console.error("[RemindersScreen] delete error:", err);
            showPopup("Erro", "Não foi possível excluir o lembrete.");
          }
        },
      },
    ]);
  }

  const hasEnabled = reminders.some((r) => r.enabled);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
      <LinearGradient
        colors={["#13E698", "#74B8DE"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.gradient}
      >
        <Text style={styles.headerTitle}>Lembretes</Text>
        <Text style={styles.headerSubtitle}>Do seu jeito, no seu horário</Text>
      </LinearGradient>

      <ScrollView
        style={styles.card}
        contentContainerStyle={styles.cardContent}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.breadcrumb}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={16} color="#1066E7" />
          <Text style={styles.breadcrumbText}>Voltar</Text>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator color="#1066E7" style={{ marginTop: 32 }} />
        ) : (
          <>
            {permission === "denied" && hasEnabled ? (
              <View style={styles.warning}>
                <Text style={styles.warningText}>
                  As notificações estão desativadas para o Motus neste celular.
                  Ative nas configurações para receber seus lembretes.
                </Text>
                <TouchableOpacity onPress={() => Linking.openSettings()}>
                  <Text style={styles.warningLink}>Abrir configurações</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {reminders.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="notifications-outline" size={36} color="#1066E7" />
                <Text style={styles.emptyTitle}>Nenhum lembrete ainda</Text>
                <Text style={styles.emptyText}>
                  Crie lembretes para meditar, praticar gratidão ou fazer seu
                  exercício da semana. Você escolhe o tipo, o horário e os dias.
                </Text>
              </View>
            ) : (
              reminders.map((reminder) => (
                <TouchableOpacity
                  key={reminder.id}
                  style={[styles.item, !reminder.enabled && styles.itemDisabled]}
                  onPress={() => openEdit(reminder)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTime}>
                      {formatReminderTime(reminder.hour, reminder.minute)}
                    </Text>
                    <Text style={styles.itemType}>{typeLabel(reminder)}</Text>
                    <Text style={styles.itemDays}>{daysLabel(reminder.days)}</Text>
                  </View>
                  <Switch
                    value={reminder.enabled}
                    onValueChange={(v) => handleToggle(reminder, v)}
                    trackColor={{ false: "#D9D9D9", true: "#9CC2F7" }}
                    thumbColor={reminder.enabled ? "#1066E7" : "#F4F4F4"}
                  />
                </TouchableOpacity>
              ))
            )}

            <TouchableOpacity
              style={[
                styles.addButton,
                reminders.length >= MAX_REMINDERS && styles.addButtonDisabled,
              ]}
              onPress={openNew}
              activeOpacity={0.8}
            >
              <Text style={styles.addButtonText}>+ Adicionar lembrete</Text>
            </TouchableOpacity>
            <Text style={styles.counter}>
              {reminders.length} de {MAX_REMINDERS} lembretes
            </Text>

            {__DEV__ && diagnostics ? (
              <View style={styles.debugBox}>
                <Text style={styles.debugTitle}>Diagnóstico (só em desenvolvimento)</Text>
                {diagnostics.error ? (
                  <Text style={styles.debugText}>Erro: {diagnostics.error}</Text>
                ) : (
                  <>
                    <Text style={styles.debugText}>Permissão: {diagnostics.permission}</Text>
                    <Text style={styles.debugText}>
                      Agendadas neste celular: {diagnostics.scheduled}
                    </Text>
                    <Text style={styles.debugText}>
                      Próximo disparo:{" "}
                      {diagnostics.next ? diagnostics.next.toLocaleString("pt-BR") : "nenhum"}
                    </Text>
                  </>
                )}
                <TouchableOpacity onPress={handleTestNotification}>
                  <Text style={styles.debugLink}>Enviar notificação de teste (10 s)</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={refreshDiagnostics}>
                  <Text style={styles.debugLink}>Atualizar diagnóstico</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <Modal
        visible={!!editing}
        animationType="slide"
        transparent
        onRequestClose={() => setEditing(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {editing ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.modalTitle}>
                  {editing.id ? "Editar lembrete" : "Novo lembrete"}
                </Text>

                <Text style={styles.label}>Tipo</Text>
                <View style={styles.chipsRow}>
                  {categories.map((cat) => {
                    const active =
                      editing.kind === "category" && editing.category_id === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() =>
                          setEditing({ ...editing, kind: "category", category_id: cat.id })
                        }
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {cat.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    style={[styles.chip, editing.kind === "exercise" && styles.chipActive]}
                    onPress={() =>
                      setEditing({ ...editing, kind: "exercise", category_id: null })
                    }
                  >
                    <Text
                      style={[
                        styles.chipText,
                        editing.kind === "exercise" && styles.chipTextActive,
                      ]}
                    >
                      Exercício semanal
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.label}>Horário</Text>
                <View style={styles.timeRow}>
                  <TimeStepper
                    value={editing.hour}
                    max={23}
                    label="Hora"
                    onChange={(hour) => setEditing({ ...editing, hour })}
                    onMinus={() => setEditing({ ...editing, ...shiftTime(editing.hour, editing.minute, -60) })}
                    onPlus={() => setEditing({ ...editing, ...shiftTime(editing.hour, editing.minute, 60) })}
                  />
                  <Text style={styles.timeColon}>:</Text>
                  <TimeStepper
                    value={editing.minute}
                    max={59}
                    label="Minutos"
                    onChange={(minute) => setEditing({ ...editing, minute })}
                    onMinus={() => setEditing({ ...editing, ...shiftTime(editing.hour, editing.minute, -1) })}
                    onPlus={() => setEditing({ ...editing, ...shiftTime(editing.hour, editing.minute, 1) })}
                  />
                </View>
                <Text style={styles.daysHint}>
                  Toque no número para digitar ou use as setas
                </Text>

                <Text style={styles.label}>Dias da semana</Text>
                <View style={styles.daysRow}>
                  {WEEK_ORDER.map((day) => {
                    const active = editing.days.includes(day);
                    return (
                      <TouchableOpacity
                        key={day}
                        style={[styles.day, active && styles.dayActive]}
                        onPress={() =>
                          setEditing({ ...editing, days: toggleDay(editing.days, day) })
                        }
                      >
                        <Text style={[styles.dayText, active && styles.dayTextActive]}>
                          {DAY_LETTERS[day]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={styles.daysHint}>{daysLabel(editing.days)}</Text>

                {formError ? <Text style={styles.formError}>{formError}</Text> : null}

                <TouchableOpacity
                  style={[styles.saveButton, saving && { opacity: 0.6 }]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveButtonText}>Salvar</Text>
                  )}
                </TouchableOpacity>

                {editing.id ? (
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(editing)}
                  >
                    <Text style={styles.deleteButtonText}>Excluir lembrete</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setEditing(null)}
                >
                  <Text style={styles.cancelButtonText}>Cancelar</Text>
                </TouchableOpacity>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/**
 * Campo de hora ou minutos: dá para digitar qualquer valor (0 a `max`)
 * ou ajustar de 1 em 1 pelas setas.
 */
function TimeStepper({ value, max, label, onChange, onMinus, onPlus }) {
  const [text, setText] = useState(String(value).padStart(2, "0"));
  const [focused, setFocused] = useState(false);

  // Mantém o campo igual ao valor quando ele muda pelas setas
  useEffect(() => {
    if (!focused) setText(String(value).padStart(2, "0"));
  }, [value, focused]);

  function handleChange(raw) {
    const digits = raw.replace(/\D/g, "").slice(0, 2);
    setText(digits);
    if (digits !== "") onChange(clampTime(Number(digits), max));
  }

  function handleBlur() {
    setFocused(false);
    const n = text === "" ? value : clampTime(Number(text), max);
    onChange(n);
    setText(String(n).padStart(2, "0"));
  }

  return (
    <View style={styles.stepper}>
      <TouchableOpacity onPress={onPlus} style={styles.stepperButton} hitSlop={8}>
        <Ionicons name="chevron-up" size={22} color="#1066E7" />
      </TouchableOpacity>
      <TextInput
        style={[styles.stepperValue, focused && styles.stepperValueFocused]}
        value={text}
        onChangeText={handleChange}
        onFocus={() => {
          setFocused(true);
          setText("");
        }}
        onBlur={handleBlur}
        keyboardType="number-pad"
        maxLength={2}
        selectTextOnFocus
        accessibilityLabel={label}
        placeholder={String(value).padStart(2, "0")}
        placeholderTextColor="#C7C7CC"
      />
      <TouchableOpacity onPress={onMinus} style={styles.stepperButton} hitSlop={8}>
        <Ionicons name="chevron-down" size={22} color="#1066E7" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#13E698" },
  gradient: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56 },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Whyte-Bold",
    color: "#FFFFFF",
    lineHeight: 34,
    includeFontPadding: false,
  },
  headerSubtitle: {
    fontSize: 17,
    fontFamily: "Whyte-Regular",
    color: "#FFFFFF",
    lineHeight: 22,
    marginTop: 4,
    includeFontPadding: false,
  },
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -30,
  },
  cardContent: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 48 },
  breadcrumb: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    paddingVertical: 4,
  },
  breadcrumbText: {
    fontSize: 16,
    fontFamily: "Whyte-Medium",
    color: "#1066E7",
    marginLeft: 4,
    lineHeight: 20,
    includeFontPadding: false,
  },
  warning: {
    backgroundColor: "#FFF4E5",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  warningText: {
    fontSize: 14,
    fontFamily: "Whyte-Regular",
    color: "#8A5A00",
    lineHeight: 20,
  },
  warningLink: {
    fontSize: 14,
    fontFamily: "Whyte-Medium",
    color: "#1066E7",
    lineHeight: 20,
    marginTop: 8,
  },
  empty: {
    alignItems: "center",
    backgroundColor: "#F0F1F5",
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: "Whyte-Medium",
    color: "#1C1C1E",
    lineHeight: 22,
    marginTop: 10,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Whyte-Regular",
    color: "#6E6E73",
    lineHeight: 20,
    textAlign: "center",
    marginTop: 6,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0F1F5",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  itemDisabled: { opacity: 0.55 },
  itemTime: {
    fontSize: 26,
    fontFamily: "Whyte-Bold",
    color: "#1C1C1E",
    lineHeight: 32,
    includeFontPadding: false,
  },
  itemType: {
    fontSize: 15,
    fontFamily: "Whyte-Medium",
    color: "#1066E7",
    lineHeight: 20,
    marginTop: 2,
  },
  itemDays: {
    fontSize: 13,
    fontFamily: "Whyte-Regular",
    color: "#6E6E73",
    lineHeight: 18,
    marginTop: 2,
  },
  addButton: {
    backgroundColor: "#1066E7",
    borderRadius: 12,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  addButtonDisabled: { backgroundColor: "#A9C4F2" },
  addButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Whyte-Medium",
    lineHeight: 20,
    includeFontPadding: false,
  },
  counter: {
    fontSize: 13,
    fontFamily: "Whyte-Regular",
    color: "#8E8E93",
    lineHeight: 18,
    textAlign: "center",
    marginTop: 10,
  },
  debugBox: {
    marginTop: 24,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D9D9D9",
    borderStyle: "dashed",
  },
  debugTitle: {
    fontSize: 13,
    fontFamily: "Whyte-Medium",
    color: "#6E6E73",
    lineHeight: 18,
    marginBottom: 6,
  },
  debugText: {
    fontSize: 13,
    fontFamily: "Whyte-Regular",
    color: "#3A3A3C",
    lineHeight: 18,
  },
  debugLink: {
    fontSize: 13,
    fontFamily: "Whyte-Medium",
    color: "#1066E7",
    lineHeight: 18,
    marginTop: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
    maxHeight: "90%",
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: "Whyte-Bold",
    color: "#1C1C1E",
    lineHeight: 28,
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontFamily: "Whyte-Medium",
    color: "#3A3A3C",
    lineHeight: 18,
    marginTop: 16,
    marginBottom: 10,
  },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#F0F1F5",
  },
  chipActive: { backgroundColor: "#1066E7" },
  chipText: {
    fontSize: 14,
    fontFamily: "Whyte-Regular",
    color: "#3A3A3C",
    lineHeight: 18,
    includeFontPadding: false,
  },
  chipTextActive: { color: "#FFFFFF", fontFamily: "Whyte-Medium" },
  timeRow: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  timeColon: {
    fontSize: 34,
    fontFamily: "Whyte-Bold",
    color: "#1C1C1E",
    lineHeight: 40,
    marginHorizontal: 8,
    includeFontPadding: false,
  },
  stepper: { alignItems: "center" },
  stepperButton: { padding: 4 },
  stepperValue: {
    fontSize: 34,
    fontFamily: "Whyte-Bold",
    color: "#1C1C1E",
    lineHeight: 40,
    minWidth: 64,
    paddingVertical: 2,
    textAlign: "center",
    includeFontPadding: false,
    borderRadius: 10,
    backgroundColor: "#F0F1F5",
  },
  stepperValueFocused: {
    backgroundColor: "#E6F0FF",
  },
  daysRow: { flexDirection: "row", justifyContent: "space-between" },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F0F1F5",
    alignItems: "center",
    justifyContent: "center",
  },
  dayActive: { backgroundColor: "#1066E7" },
  dayText: {
    fontSize: 14,
    fontFamily: "Whyte-Medium",
    color: "#6E6E73",
    lineHeight: 18,
    textAlign: "center",
    includeFontPadding: false,
  },
  dayTextActive: { color: "#FFFFFF" },
  daysHint: {
    fontSize: 13,
    fontFamily: "Whyte-Regular",
    color: "#6E6E73",
    lineHeight: 18,
    marginTop: 8,
    textAlign: "center",
  },
  formError: {
    fontSize: 13,
    fontFamily: "Whyte-Regular",
    color: "#D32F2F",
    lineHeight: 18,
    marginTop: 14,
    textAlign: "center",
  },
  saveButton: {
    backgroundColor: "#1066E7",
    borderRadius: 12,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Whyte-Medium",
    lineHeight: 20,
    includeFontPadding: false,
  },
  deleteButton: { alignItems: "center", paddingVertical: 14, marginTop: 12 },
  deleteButtonText: {
    color: "#FF4444",
    fontSize: 15,
    fontFamily: "Whyte-Medium",
    lineHeight: 20,
  },
  cancelButton: { alignItems: "center", paddingVertical: 10 },
  cancelButtonText: {
    color: "#6E6E73",
    fontSize: 15,
    fontFamily: "Whyte-Regular",
    lineHeight: 20,
  },
});
