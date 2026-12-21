import api from "./api.js";

export async function listTransactions(messId) {
  const { data } = await api.get(`/mess/${messId}/all-transactions`);
  return data.data || [];
}

export async function getMessBalance(messId) {
  const { data } = await api.get(`/mess/${messId}/total-balance`);
  return Number(data.data ?? 0);
}

export async function cashIn(messId, payload) {
  const { data } = await api.post(`/mess/${messId}/cashin`, payload);
  return data.data;
}

export async function cashOut(messId, payload) {
  const { data } = await api.post(`/mess/${messId}/cashout`, payload);
  return data.data;
}

export async function updateTransaction(messId, transactionId, payload) {
  const { data } = await api.patch(`/mess/${messId}/${transactionId}/update-transaction`, payload);
  return data.data;
}

export async function deleteTransaction(messId, transactionId) {
  const { data } = await api.delete(`/mess/${messId}/${transactionId}`);
  return data.data;
}

export async function getDue(messId, { userId, month } = {}) {
  const { data } = await api.get(`/mess/${messId}/due`, {
    params: { user_id: userId, month },
  });
  return data.data;
}

export async function getDueHistory(messId, userId) {
  const { data } = await api.get(`/mess/${messId}/due/history`, {
    params: { user_id: userId },
  });
  return data.data || [];
}

export async function clearDue(messId, { userId, month }) {
  const { data } = await api.post(`/mess/${messId}/due/clear`, { user_id: userId, month });
  return data.data;
}
