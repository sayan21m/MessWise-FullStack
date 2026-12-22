import api from "./api.js";

export async function getMonthlySummary(messId, month) {
  const { data } = await api.get(`/mess/${messId}/summary`, { params: { month } });
  return data.data;
}
