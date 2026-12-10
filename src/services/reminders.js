/**
 * Lembretes (RF-008): a configuração fica na conta (tabela user_reminders, migration 012)
 * e as notificações são locais, agendadas neste aparelho com expo-notifications.
 */

import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { Platform } from "react-native";
import { supabase } from "./supabase";
import { reminderContent, reminderTarget, toExpoWeekday } from "../utils/reminders";

const CHANNEL_ID = "reminders";
// Notificações não existem na versão web do app
const SUPPORTED = Platform.OS !== "web";

if (SUPPORTED) {
  // Mostra o lembrete mesmo com o app aberto
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  // Ao sair da conta, os lembretes dela deixam de tocar neste aparelho
  // (outra pessoa pode entrar no mesmo celular)
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    }
  });
}

async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Lembretes",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/**
 * Situação da permissão de notificações.
 * Com `ask = true`, pede ao sistema se ainda não foi decidido.
 * Retorna "granted", "denied" ou "unsupported".
 */
export async function getNotificationPermission(ask = false) {
  if (!SUPPORTED) return "unsupported";
  await ensureChannel();
  let { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status !== "granted" && ask && canAskAgain) {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  return status === "granted" ? "granted" : "denied";
}

/** Categorias de áudio que podem virar lembrete (o exercício semanal é um tipo à parte). */
export async function fetchReminderCategories() {
  const { data, error } = await supabase
    .from("categories")
    .select("id, title, color")
    .neq("title", "Exercícios Semanais")
    .order("order", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchReminders() {
  const { data, error } = await supabase
    .from("user_reminders")
    .select("id, kind, category_id, hour, minute, days, enabled")
    .order("hour", { ascending: true })
    .order("minute", { ascending: true });
  if (error) throw error;
  return data || [];
}

function toRow(reminder) {
  return {
    kind: reminder.kind,
    category_id: reminder.kind === "category" ? reminder.category_id : null,
    hour: reminder.hour,
    minute: reminder.minute,
    days: reminder.days,
    enabled: reminder.enabled,
  };
}

export async function createReminder(reminder) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada. Entre novamente.");
  const { error } = await supabase
    .from("user_reminders")
    .insert({ ...toRow(reminder), user_id: user.id });
  if (error) throw error;
}

export async function updateReminder(id, reminder) {
  const { error } = await supabase
    .from("user_reminders")
    .update({ ...toRow(reminder), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteReminder(id) {
  const { error } = await supabase.from("user_reminders").delete().eq("id", id);
  if (error) throw error;
}

/**
 * Diagnóstico (só para desenvolvimento): permissão, quantos lembretes estão
 * agendados neste aparelho e quando o próximo vai tocar.
 */
export async function getReminderDiagnostics() {
  if (!SUPPORTED) return { permission: "unsupported", scheduled: 0, next: null };
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  let next = null;
  for (const item of scheduled) {
    try {
      const t = await Notifications.getNextTriggerDateAsync(item.trigger);
      if (t && (!next || t < next)) next = t;
    } catch (_) {
      // gatilho sem próxima data calculável: ignora
    }
  }
  return {
    permission: `${status}${canAskAgain ? "" : " (não pode pedir de novo)"}`,
    scheduled: scheduled.length,
    next: next ? new Date(next) : null,
  };
}

/** Diagnóstico: dispara uma notificação de teste daqui a `seconds` segundos. */
export async function sendTestNotification(seconds = 10) {
  if (!SUPPORTED) return;
  const permission = await getNotificationPermission(true);
  if (permission !== "granted") throw new Error("Permissão de notificação negada");
  await Notifications.scheduleNotificationAsync({
    content: { title: "Motus", body: "Notificação de teste: está funcionando! 🌿" },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL_ID,
    },
  });
}

/** Cancela todos os lembretes agendados neste aparelho (ex.: ao sair da conta). */
export async function clearScheduledReminders() {
  if (!SUPPORTED) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Reagenda neste aparelho os lembretes ativos da conta.
 * Sem permissão, só limpa o que estava agendado (RNE-014: nada é enviado sem a
 * pessoa ter habilitado).
 */
export async function syncScheduledReminders(reminders, categories) {
  if (!SUPPORTED) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const permission = await getNotificationPermission(false);
  if (permission !== "granted") return;

  const byId = Object.fromEntries((categories || []).map((c) => [c.id, c]));
  for (const reminder of reminders) {
    if (!reminder.enabled) continue;
    const category = byId[reminder.category_id];
    if (reminder.kind === "category" && !category) continue;
    const target = reminderTarget(reminder.kind, category);

    for (const day of reminder.days) {
      const content = reminderContent(reminder.kind, category?.title, day);
      await Notifications.scheduleNotificationAsync({
        content: { ...content, data: { reminderId: reminder.id, ...target } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: toExpoWeekday(day),
          hour: reminder.hour,
          minute: reminder.minute,
          channelId: CHANNEL_ID,
        },
      });
    }
  }
}

// Toques já tratados nesta execução do app (a Home pode montar de novo e receber
// a mesma resposta; sem isso, abriria a tela outra vez)
const handledResponses = new Set();

/**
 * Ao tocar num lembrete, abre a tela dele (categoria ou exercícios semanais).
 * Usado na Home, que é a primeira tela depois do login, então funciona tanto
 * com o app aberto quanto quando o toque abre o app.
 */
export const useReminderNavigation = SUPPORTED
  ? function useReminderNavigation(navigation) {
      const response = Notifications.useLastNotificationResponse();
      useEffect(() => {
        if (!response) return;
        const id = response.notification.request.identifier + response.notification.date;
        if (handledResponses.has(id)) return;
        handledResponses.add(id);
        const { screen, params } = response.notification.request.content.data || {};
        if (screen && screen !== "Home") navigation.navigate(screen, params);
      }, [response, navigation]);
    }
  : function useReminderNavigation() {};

/** Busca os lembretes da conta e reagenda neste aparelho. Erros não travam o app. */
export async function refreshScheduledReminders() {
  if (!SUPPORTED) return;
  try {
    const [reminders, categories] = await Promise.all([
      fetchReminders(),
      fetchReminderCategories(),
    ]);
    await syncScheduledReminders(reminders, categories);
  } catch (error) {
    console.error("[reminders] erro ao reagendar:", error);
  }
}
