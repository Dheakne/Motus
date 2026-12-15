/**
 * AudioPlayerScreen - player de áudio das sessões de meditação.
 * Recebe os dados da sessão via route.params e usa Expo AV para controle real
 * de áudio (play, pause, barra de progresso).
 */

import { Ionicons } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import { Audio } from "expo-av";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { showPopup } from "../components/AppPopup";
import { SafeAreaView } from "react-native-safe-area-context";
import { getSession } from "../api/sessionApi";
import { BackIcon } from "../components/Icons";
import { supabase } from "../services/supabase";
import {
  accumulateListened,
  canRegisterCompletion,
  levelFromPoints,
  pointsForSession,
  startOfDayISO,
} from "../utils/sessionProgress";

export default function AudioPlayerScreen({ route, navigation }) {
  const { session, categoryTitle } = route.params;

  const soundRef = useRef(null);
  // Escuta real (RNE-002): refs porque o callback do player é criado uma vez só
  const listenedMsRef = useRef(0);
  const lastPositionRef = useRef(0);
  const completingRef = useRef(false);
  const [sound, setSound] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(session.duration * 60 * 1000);
  const [volume, setVolume] = useState(1);

  useEffect(() => {
    setupAudio();

    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    };
  }, []);

  async function setupAudio() {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
      });
    } catch (error) {
      console.error("Erro ao configurar áudio:", error);
    }
  }

  async function loadAndPlayAudio() {
    try {
      setIsLoading(true);

      if (sound) {
        await sound.playAsync();
        setIsPlaying(true);
        setIsLoading(false);
        return;
      }

      let audioUrl = session.audio_url;
      if (session.is_premium) {
        const { session: allowed } = await getSession(session.id);
        audioUrl = allowed.audio_url;
      }

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: true, volume },
        onPlaybackStatusUpdate,
      );

      soundRef.current = newSound;
      setSound(newSound);
      setIsPlaying(true);
      setIsLoading(false);
    } catch (error) {
      setIsLoading(false);
      if (error?.error === "PREMIUM_REQUIRED") {
        navigation.replace("Plans");
        return;
      }
      console.error("Erro ao carregar áudio:", error);
      showPopup("Erro", "Não foi possível carregar o áudio");
    }
  }

  function onPlaybackStatusUpdate(status) {
    if (status.isLoaded) {
      // Só conta o tempo que tocou de fato; saltos (avançar, pular) não contam
      if (status.isPlaying || status.didJustFinish) {
        listenedMsRef.current = accumulateListened(
          listenedMsRef.current,
          lastPositionRef.current,
          status.positionMillis,
        );
      }
      lastPositionRef.current = status.positionMillis;

      setCurrentTime(status.positionMillis);
      setDuration(status.durationMillis || duration);
      setIsPlaying(status.isPlaying);

      if (status.didJustFinish) {
        setIsPlaying(false);
        setCurrentTime(0);
        const listenedMs = listenedMsRef.current;
        // Zera para uma nova escuta na mesma tela precisar de novo dos 60 s
        listenedMsRef.current = 0;
        lastPositionRef.current = 0;
        if (canRegisterCompletion(listenedMs)) {
          markSessionAsComplete(listenedMs);
        }
      }
    }
  }

  async function handlePlayPause() {
    if (!sound) {
      await loadAndPlayAudio();
      return;
    }

    try {
      if (isPlaying) {
        await sound.pauseAsync();
        setIsPlaying(false);
      } else {
        await sound.playAsync();
        setIsPlaying(true);
      }
    } catch (error) {
      console.error("Erro ao play/pause:", error);
      showPopup("Erro", "Não foi possível controlar o áudio");
    }
  }

  async function handleSkipForward() {
    if (!sound) return;

    try {
      const status = await sound.getStatusAsync();
      if (status.isLoaded) {
        const newPosition = Math.min(status.positionMillis + 10000, duration);
        await sound.setPositionAsync(newPosition);
      }
    } catch (error) {
      console.error("Erro ao avançar:", error);
    }
  }

  async function handleSkipBackward() {
    if (!sound) return;

    try {
      const status = await sound.getStatusAsync();
      if (status.isLoaded) {
        const newPosition = Math.max(status.positionMillis - 10000, 0);
        await sound.setPositionAsync(newPosition);
      }
    } catch (error) {
      console.error("Erro ao retroceder:", error);
    }
  }

  async function handleVolumeChange(value) {
    setVolume(value);
    if (sound) {
      try {
        await sound.setVolumeAsync(value);
      } catch (error) {
        console.error("Erro ao ajustar volume:", error);
      }
    }
  }

  async function markSessionAsComplete(listenedMs) {
    // Evita registro duplicado se o player avisar o fim duas vezes seguidas
    if (completingRef.current) return;
    completingRef.current = true;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // RNE-010: pontos só na primeira conclusão desta sessão no dia
      const { data: rewarded, error: rewardedErr } = await supabase
        .from("user_sessions")
        .select("id")
        .eq("user_id", user.id)
        .eq("session_id", session.id)
        .gt("points_earned", 0)
        .gte("completed_at", startOfDayISO())
        .limit(1);
      if (rewardedErr) throw rewardedErr;

      const pointsEarned = pointsForSession(session.duration, rewarded.length > 0);

      // Toda conclusão válida é registrada (alimenta as métricas do painel),
      // mesmo as repetidas, que entram com zero pontos
      const { error: insertErr } = await supabase.from("user_sessions").insert([
        {
          user_id: user.id,
          session_id: session.id,
          completed: true,
          progress_seconds: Math.round(listenedMs / 1000),
          completed_at: new Date().toISOString(),
          points_earned: pointsEarned,
        },
      ]);
      if (insertErr) throw insertErr;

      if (pointsEarned > 0) {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("total_points")
          .eq("user_id", user.id)
          .single();

        if (profile) {
          const totalPoints = (profile.total_points || 0) + pointsEarned;
          await supabase
            .from("user_profiles")
            .update({
              total_points: totalPoints,
              // RNE-011: nível sempre derivado do total de pontos
              level: levelFromPoints(totalPoints),
            })
            .eq("user_id", user.id);
        }

        showPopup(
          "Parabéns!",
          `Você completou a sessão e ganhou ${pointsEarned} pontos!`,
          undefined,
          { tone: "success" },
        );
      } else {
        showPopup(
          "Sessão concluída",
          "Que bom que você voltou a esta prática! Os pontos dela já foram somados hoje. Amanhã ela vale pontos de novo.",
          undefined,
          { tone: "success" },
        );
      }
    } catch (error) {
      console.error("Erro ao marcar como completo:", error);
    } finally {
      completingRef.current = false;
    }
  }

  function formatTime(milliseconds) {
    const totalSeconds = Math.floor(Math.max(milliseconds, 0) / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  const progressPercentage =
    duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;
  const remainingTime = Math.max(duration - currentTime, 0);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <BackIcon size={24} color="#1C1C1E" />
      </TouchableOpacity>

      <View style={styles.content}>
        <View style={styles.cover}>
          <Ionicons name="musical-notes" size={80} color="#6E6E6E" />
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {categoryTitle}: {session.title}
        </Text>

        <View style={styles.progressSection}>
          <View style={styles.progressBar}>
            <View
              style={[styles.progressFill, { width: `${progressPercentage}%` }]}
            />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
            <Text style={styles.timeText}>-{formatTime(remainingTime)}</Text>
          </View>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            onPress={handleSkipBackward}
            disabled={!sound}
            style={styles.sideButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name="play-back"
              size={32}
              color={sound ? "#1C1C1E" : "#C7C7CC"}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handlePlayPause}
            disabled={isLoading}
            style={styles.playButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {isLoading ? (
              <ActivityIndicator color="#1C1C1E" size="large" />
            ) : (
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={56}
                color="#1C1C1E"
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSkipForward}
            disabled={!sound}
            style={styles.sideButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name="play-forward"
              size={32}
              color={sound ? "#1C1C1E" : "#C7C7CC"}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.volumeRow}>
          <Ionicons name="volume-low" size={20} color="#6E6E6E" />
          <Slider
            style={styles.volumeSlider}
            minimumValue={0}
            maximumValue={1}
            value={volume}
            onValueChange={handleVolumeChange}
            minimumTrackTintColor="#1066E7"
            maximumTrackTintColor="#D9D9D9"
            thumbTintColor="#1066E7"
          />
          <Ionicons name="volume-high" size={20} color="#6E6E6E" />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  backButton: {
    width: 40,
    height: 40,
    marginTop: 8,
    marginLeft: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
    paddingHorizontal: 32,
    alignItems: "center",
    paddingTop: 24,
  },
  cover: {
    width: 220,
    height: 220,
    borderRadius: 24,
    backgroundColor: "#D9D9D9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 36,
  },
  title: {
    fontSize: 22,
    fontFamily: "Whyte-Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    textAlign: "center",
    marginBottom: 32,
    lineHeight:31,
  },
  progressSection: {
    width: "100%",
    marginBottom: 28,
  },
  progressBar: {
    height: 4,
    backgroundColor: "#D9D9D9",
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#1066E7",
    borderRadius: 2,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  timeText: {
    fontSize: 12,
    fontFamily: "Whyte-Medium",
    color: "#6E6E6E",
    lineHeight:31,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 36,
    marginBottom: 36,
  },
  sideButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  playButton: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
  },
  volumeRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 12,
  },
  volumeSlider: {
    flex: 1,
    height: 32,
  },
});
