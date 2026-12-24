import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { supabase } from "./supabase";
import { isProfileComplete, parseAuthCallback } from "../utils/authCallback";

WebBrowser.maybeCompleteAuthSession();

export async function signInWithGoogle() {
  if (Platform.OS === "web") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin, queryParams: { prompt: "select_account" } },
    });
    if (error) throw error;
    return { redirected: true };
  }

  const redirectTo = Linking.createURL("auth/callback");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return { cancelled: true };

  const parsed = parseAuthCallback(result.url);
  if (parsed.error) throw new Error(parsed.error);

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: parsed.access_token,
    refresh_token: parsed.refresh_token,
  });
  if (sessionError) throw sessionError;
  return { cancelled: false };
}

export async function routeAfterLogin() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "Login";
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("birth_date, consent_terms, consent_health_data")
    .eq("user_id", user.id)
    .maybeSingle();
  return isProfileComplete(profile) ? "Home" : "CompleteProfile";
}
