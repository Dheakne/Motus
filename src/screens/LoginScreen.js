/**
 * LoginScreen - tela de login por email e senha.
 */

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { showPopup } from "../components/AppPopup";
import { SafeAreaView } from "react-native-safe-area-context";
import { login } from "../api/authApi";
import { EyeIcon, EyeOffIcon } from "../components/Icons";
import { routeAfterLogin, signInWithGoogle } from "../services/googleAuth";
import { isProfileComplete } from "../utils/authCallback";
import { authErrorMessage } from "../utils/authErrors";

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleGoogleLogin() {
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.cancelled || result.redirected) return;
      const route = await routeAfterLogin();
      navigation.reset({ index: 0, routes: [{ name: route }] });
    } catch (err) {
      console.error("Erro no login com Google:", err);
      showPopup(
        "Erro no login com Google",
        authErrorMessage(err, "Não foi possível entrar com o Google. Tente novamente."),
      );
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleLogin() {
    if (!email || !password) {
      showPopup("Erro", "Preencha todos os campos");
      return;
    }

    setLoading(true);
    try {
      const data = await login(email, password);
      const route = isProfileComplete(data?.profile) ? "Home" : "CompleteProfile";
      navigation.reset({ index: 0, routes: [{ name: route }] });
    } catch (err) {
      showPopup(
        "Erro no login",
        authErrorMessage(err, "Não foi possível entrar. Tente novamente."),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
      {/* Gradiente no topo */}
      <LinearGradient
        colors={["#13E698", "#74B8DE"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.gradient}
      />

      {/* Card branco sobrepõe o gradiente */}
      <View style={styles.card}>
        {/* Título */}
        <Text style={styles.title}>Bem-vindo!</Text>
        <Text style={styles.subtitle}>Faça login na sua conta</Text>

        {/* Campo Email */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Email</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={16} color="#9CA3AF" />
            <TextInput
              style={styles.input}
              placeholder="seuemail@gmail.com"
              placeholderTextColor="#A1A4B2"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>
        </View>

        {/* Campo Senha */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Senha</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={16} color="#9CA3AF" />
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor="#A1A4B2"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <EyeOffIcon size={20} color="#A1A4B2" />
              ) : (
                <EyeIcon size={20} color="#A1A4B2" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Esqueceu senha */}
        <TouchableOpacity
          style={styles.forgotPasswordContainer}
          onPress={() => navigation.navigate("ForgotPassword")}
        >
          <Text style={styles.forgotPassword}>Esqueceu sua senha?</Text>
        </TouchableOpacity>

        {/* Divisor */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>Ou</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Continuar com Google */}
        <TouchableOpacity
          style={styles.googleButton}
          onPress={handleGoogleLogin}
          disabled={googleLoading || loading}
        >
          {googleLoading ? (
            <ActivityIndicator color="#1066E7" />
          ) : (
            <View style={styles.googleButtonContent}>
              <Ionicons name="logo-google" size={18} color="#3F414E" />
              <Text style={styles.googleButtonText}>Continuar com o Google</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Botão Iniciar sessão */}
        <TouchableOpacity
          style={styles.loginButton}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.loginButtonText}>Iniciar sessão</Text>
          )}
        </TouchableOpacity>

        {/* Link para Inscrever-se */}
        <View style={styles.signupContainer}>
          <Text style={styles.signupText}>Não tem uma conta? </Text>
          <TouchableOpacity onPress={() => navigation.navigate("SignUp")}>
            <Text style={styles.signupLink}>Inscreva-se</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#13E698",
  },
  gradient: {
    height: 120,
  },
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -30,
    paddingHorizontal: 32,
    paddingTop: 56,
    paddingBottom: 24,
    marginBottom: -33,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    fontFamily: "Whyte-Bold",
    lineHeight: 31,
    color: "#1C1C1E",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Whyte-Regular",
    lineHeight: 31,
    color: "#6E6E73",
    textAlign: "center",
    marginBottom: 36,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 15,
    fontFamily: "Whyte-Regular",
    lineHeight: 31,
    color: "#6E6E73",
    marginBottom: 5,
  },
  inputContainer: {
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#1C1C1E",
  },
  eyeButton: {
    padding: 8,
  },
  eyeIcon: {
    fontSize: 16,
  },
  forgotPasswordContainer: {
    alignItems: "flex-end",
    marginBottom: 32,
    marginTop: 8,
  },
  forgotPassword: {
    fontSize: 15,
    fontFamily: "Whyte-Regular",
    lineHeight: 31,
    color: "#1066E7",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E5EA",
  },
  dividerText: {
    marginHorizontal: 16,
    fontSize: 13,
    fontFamily: "Whyte-Regular",
    lineHeight: 31,
    color: "#6E6E73",
  },
  googleButton: {
    alignItems: "center",
    marginBottom: 28,
  },
  googleButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  googleButtonText: {
    fontSize: 15,
    fontFamily: "Whyte-Medium",
    lineHeight: 31,
    color: "#1C1C1E",
    fontWeight: "600",
  },
  loginButton: {
    backgroundColor: "#1066E7",
    borderRadius: 25,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: 20,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Whyte-Medium",
    fontWeight: "600",
    lineHeight: 31,
    includeFontPadding: false,
    textAlignVertical: "center",
    ...(Platform.OS === "android" ? { transform: [{ translateY: 2 }] } : {}),
  },
  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  signupText: {
    fontSize: 17,
    fontFamily: "Whyte-Regular",
    color: "#6E6E73",
    lineHeight: 31,
  },
  signupLink: {
    fontSize: 17,
    fontFamily: "Whyte-Medium",
    lineHeight: 31,
    color: "#1066E7",
    fontWeight: "600",
  },
});
