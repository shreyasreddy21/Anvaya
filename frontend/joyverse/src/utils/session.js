const SESSION_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const EMOTION_TTL_MS = 6 * 60 * 60 * 1000; // matches session TTL

export function setSession(role) {
  localStorage.setItem('userRole', role);
  localStorage.setItem('sessionExpiry', String(Date.now() + SESSION_TTL_MS));
}

export function isSessionActive() {
  const role   = localStorage.getItem('userRole');
  const expiry = localStorage.getItem('sessionExpiry');
  if (!role) return false;
  // No expiry = session stored before TTL was introduced → treat as expired
  if (!expiry || Date.now() > Number(expiry)) {
    clearSession();
    return false;
  }
  return true;
}

export function getUserRole() {
  return localStorage.getItem('userRole');
}

export function setSelectedEmotion(key) {
  localStorage.setItem('selectedEmotion', key);
  localStorage.setItem('selectedEmotionExpiry', String(Date.now() + EMOTION_TTL_MS));
}

export function getSelectedEmotion() {
  const key    = localStorage.getItem('selectedEmotion');
  const expiry = localStorage.getItem('selectedEmotionExpiry');
  if (!key) return null;
  if (!expiry || Date.now() > Number(expiry)) {
    localStorage.removeItem('selectedEmotion');
    localStorage.removeItem('selectedEmotionExpiry');
    return null;
  }
  return key;
}

export function clearSession() {
  ['token', 'username', 'therapistId', 'userRole', 'sessionExpiry', 'selectedEmotion', 'selectedEmotionExpiry']
    .forEach(k => localStorage.removeItem(k));
}
