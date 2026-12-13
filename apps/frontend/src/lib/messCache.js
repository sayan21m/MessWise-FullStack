const STORAGE_KEY = "messwise.messIdByCode";

function readCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCache(cache) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
}

export function rememberMessId(messCode, messId) {
  if (!messCode || !messId) return;
  const cache = readCache();
  cache[messCode] = messId;
  writeCache(cache);
}

export function resolveMessId(mess) {
  if (!mess) return null;
  if (mess.mess_id) return mess.mess_id;
  if (mess.mess?.mess_id) return mess.mess.mess_id;

  const code = mess.mess_code || mess.mess?.mess_code;
  if (!code) return null;

  return readCache()[code] || null;
}

export function withResolvedMessId(mess) {
  const mess_id = resolveMessId(mess);
  return mess_id ? { ...mess, mess_id } : { ...mess };
}
