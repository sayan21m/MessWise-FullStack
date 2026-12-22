import api from "./api.js";

export async function registerUser(payload) {
  const { data } = await api.post("/register", payload);
  return data;
}

export async function loginUser(payload) {
  const { data } = await api.post("/login", payload);
  return data;
}

export async function verifyEmail(token) {
  const { data } = await api.post("/verify-email", { token });
  return data;
}

export async function googleLogin(idToken) {
  const { data } = await api.post("/google-login", { id_token: idToken });
  return data;
}

export async function logoutUser(refreshToken) {
  const { data } = await api.post("/logout", { refresh_token: refreshToken });
  return data;
}

export async function requestPasswordReset(mail) {
  const { data } = await api.post("/forgot-password", { mail });
  return data;
}

export async function resetPassword(token, password) {
  const { data } = await api.post("/reset-password", { token, password });
  return data;
}
