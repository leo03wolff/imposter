// Speichern auf dem Gerät. Ist der Speicher gesperrt, läuft das Spiel ohne ihn weiter.
const PREFIX = "imposter.";

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* privater Modus oder Speicher voll */ }
}
