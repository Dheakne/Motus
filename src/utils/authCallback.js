export function parseAuthCallback(url) {
  if (!url) return { error: "Login cancelado" };
  const params = {};
  const parts = [url.split("#")[1], url.split("?")[1]?.split("#")[0]];
  for (const part of parts) {
    if (!part) continue;
    for (const pair of part.split("&")) {
      const [key, value = ""] = pair.split("=");
      if (key) params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, " "));
    }
  }
  if (params.error || params.error_description) {
    return { error: params.error_description || params.error };
  }
  if (!params.access_token || !params.refresh_token) {
    return { error: "Não foi possível concluir o login com o Google" };
  }
  return { access_token: params.access_token, refresh_token: params.refresh_token };
}

export function isProfileComplete(profile) {
  return !!(
    profile &&
    profile.birth_date &&
    profile.consent_terms === true &&
    profile.consent_health_data === true
  );
}

export function namesFromGoogle(metadata = {}) {
  const given = (metadata.given_name || "").trim();
  const family = (metadata.family_name || "").trim();
  if (given) return { name: given, lastName: family };
  const full = (metadata.full_name || metadata.name || "").trim();
  if (!full) return { name: "", lastName: "" };
  const [first, ...rest] = full.split(/\s+/);
  return { name: first, lastName: rest.join(" ") };
}
