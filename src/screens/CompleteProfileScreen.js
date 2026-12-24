import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { showPopup } from "../components/AppPopup";
import { SafeAreaView } from "react-native-safe-area-context";
import { clearSession, completeProfile } from "../api/authApi";
import { supabase } from "../services/supabase";
import { namesFromGoogle } from "../utils/authCallback";
import { birthDateError } from "../utils/birthDate";

function formatBirthDate(value) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export default function CompleteProfileScreen({ navigation }) {
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedHealth, setAcceptedHealth] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const user = data?.user;
      if (!user) return;
      setEmail(user.email || "");
      const names = namesFromGoogle(user.user_metadata);
      setName((current) => current || names.name);
      setLastName((current) => current || names.lastName);
    });
  }, []);

  async function leave() {
    try {
      await clearSession();
      await supabase.auth.signOut();
    } catch (_) {
    }
    navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  }

  async function handleSubmit() {
    if (!name.trim()) {
      setError("Informe seu nome");
      return;
    }
    const dateError = birthDateError(birthDate);
    if (dateError) {
      setError(dateError);
      return;
    }
    setError("");
    setSaving(true);
    try {
      await completeProfile({
        name: name.trim(),
        lastName: lastName.trim(),
        birthDate,
        consent_terms: acceptedTerms,
        consent_health_data: acceptedHealth,
      });
      navigation.reset({ index: 0, routes: [{ name: "Home" }] });
    } catch (err) {
      if (err?.error === "UNDERAGE") {
        showPopup(
          "Cadastro não concluído",
          "O Motus é destinado a pessoas com 18 anos ou mais.",
          [{ text: "OK", onPress: leave }],
        );
        return;
      }
      setError(
        err?.error === "INVALID_BIRTH_DATE"
          ? "Data de nascimento inválida. Use o formato DD/MM/AAAA"
          : err?.message || "Não foi possível concluir o cadastro. Tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }

  const canSubmit = acceptedTerms && acceptedHealth && !saving;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
        <LinearGradient
          colors={["#13E698", "#74B8DE"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.gradient}
        >
          <Text style={styles.headerTitle}>Complete seu cadastro</Text>
          <Text style={styles.headerSubtitle}>Falta só um passo</Text>
        </LinearGradient>

        <ScrollView
          style={styles.card}
          contentContainerStyle={styles.cardContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {email ? (
            <Text style={styles.intro}>
              Você entrou com <Text style={styles.introBold}>{email}</Text>.
              Para continuar, precisamos da sua data de nascimento e do seu
              consentimento.
            </Text>
          ) : null}

          <Text style={styles.label}>Nome<Text style={styles.required}> *</Text></Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Nome"
              placeholderTextColor="#A1A4B2"
            />
          </View>

          <Text style={styles.label}>Sobrenome</Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={lastName}
              onChangeText={setLastName}
              placeholder="Sobrenome(s)"
              placeholderTextColor="#A1A4B2"
            />
          </View>

          <Text style={styles.label}>Data de nascimento<Text style={styles.required}> *</Text></Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={birthDate}
              onChangeText={(v) => setBirthDate(formatBirthDate(v))}
              placeholder="DD/MM/AAAA"
              placeholderTextColor="#A1A4B2"
              keyboardType="number-pad"
              maxLength={10}
            />
          </View>

          <View style={styles.checkboxGroup}>
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setAcceptedTerms((v) => !v)}
              activeOpacity={0.8}
            >
              <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                {acceptedTerms && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>
                Li e aceito os{" "}
                <Text style={styles.link} onPress={() => navigation.navigate("Terms")}>
                  Termos de Uso
                </Text>{" "}
                e a{" "}
                <Text style={styles.link} onPress={() => navigation.navigate("Privacy")}>
                  Política de Privacidade
                </Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setAcceptedHealth((v) => !v)}
              activeOpacity={0.8}
            >
              <View style={[styles.checkbox, acceptedHealth && styles.checkboxChecked]}>
                {acceptedHealth && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>
                Consinto com o tratamento dos meus dados relacionados a saúde
                mental, conforme descrito na Política de Privacidade (art. 11
                LGPD)
              </Text>
            </TouchableOpacity>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.button, !canSubmit && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={!canSubmit}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Concluir cadastro</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.leaveButton} onPress={leave}>
            <Text style={styles.leaveText}>Sair e usar outra conta</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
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
  cardContent: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 48 },
  intro: {
    fontSize: 15,
    fontFamily: "Whyte-Regular",
    color: "#3A3A3C",
    lineHeight: 21,
    marginBottom: 8,
  },
  introBold: { fontFamily: "Whyte-Medium", color: "#1C1C1E" },
  required: {
    color: "#FF3B30",
  },
  label: {
    fontSize: 15,
    fontFamily: "Whyte-Medium",
    color: "#1C1C1E",
    lineHeight: 20,
    marginTop: 16,
    marginBottom: 8,
  },
  inputWrapper: {
    backgroundColor: "#F2F3F7",
    borderRadius: 12,
    height: 52,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  input: {
    fontSize: 16,
    fontFamily: "Whyte-Regular",
    color: "#1C1C1E",
  },
  checkboxGroup: { marginTop: 24, marginBottom: 8, gap: 14 },
  checkboxRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#A1A4B2",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: "#1066E7", borderColor: "#1066E7" },
  checkmark: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  checkboxLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Whyte-Regular",
    color: "#1C1C1E",
    lineHeight: 19,
  },
  link: { color: "#1066E7", fontFamily: "Whyte-Medium" },
  error: {
    fontSize: 13,
    fontFamily: "Whyte-Regular",
    color: "#D32F2F",
    lineHeight: 18,
    textAlign: "center",
    marginTop: 14,
  },
  button: {
    backgroundColor: "#1066E7",
    borderRadius: 12,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  buttonDisabled: { backgroundColor: "#A9C4F2" },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Whyte-Medium",
    lineHeight: 20,
    includeFontPadding: false,
  },
  leaveButton: { alignItems: "center", paddingVertical: 14, marginTop: 8 },
  leaveText: {
    color: "#6E6E73",
    fontSize: 15,
    fontFamily: "Whyte-Regular",
    lineHeight: 20,
  },
});
