import api from "./api.js";

export async function listMesses() {
  try {
    const { data } = await api.get("/mess");
    return data.data || [];
  } catch (error) {
    if (error?.response?.status === 404) {
      return [];
    }
    throw error;
  }
}

export async function createMess(messName) {
  const { data } = await api.post("/mess", { mess_name: messName });
  return data.data;
}

export async function getMess(messId) {
  const { data } = await api.get(`/mess/${messId}`);
  return data.data;
}

export async function listInvitations() {
  const { data } = await api.get("/mess/invitations");
  return data.data || [];
}

export async function sendInvitation(messId, invitedEmail) {
  const { data } = await api.post(`/mess/${messId}/invitations`, {
    invited_email: invitedEmail,
  });
  return data.data;
}

export async function acceptInvitation(token) {
  const { data } = await api.post("/mess/accept-invitation", { token });
  return data.data;
}

export async function listMembers(messId) {
  const { data } = await api.get(`/mess/${messId}/members`);
  return data.data || [];
}

export async function updateMemberRole(messId, memberUserId, role) {
  const { data } = await api.patch(`/mess/${messId}/members/${memberUserId}`, { role });
  return data.data;
}

export async function removeMember(messId, memberUserId) {
  const { data } = await api.delete(`/mess/${messId}/members/${memberUserId}`);
  return data.data;
}
