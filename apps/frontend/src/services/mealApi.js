import api from "./api.js";

export async function listMeals(messId) {
  const { data } = await api.get(`/mess/${messId}/meals`);
  return data.data || [];
}

export async function getMealTotal(messId, month) {
  const { data } = await api.get(`/mess/${messId}/meals/total`, { params: { month } });
  return data.data;
}

export async function getMealRate(messId, month) {
  const { data } = await api.get(`/mess/${messId}/meals/rate`, { params: { month } });
  return data.data;
}

export async function createMeal(messId, payload) {
  const { data } = await api.post(`/mess/${messId}/meals`, payload);
  return data.data;
}

export async function updateMeal(messId, mealId, payload) {
  const { data } = await api.patch(`/mess/${messId}/meals/${mealId}`, payload);
  return data.data;
}

export async function deleteMeal(messId, mealId) {
  const { data } = await api.delete(`/mess/${messId}/meals/${mealId}`);
  return data.data;
}
