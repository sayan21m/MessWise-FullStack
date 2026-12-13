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
