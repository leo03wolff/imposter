// Die Aufdeck-Karte. Offen ist sie nur, solange ein einzelner Finger zieht
// oder der Halten-Button gedrückt ist. Jeder andere Ausgang schließt sie.

const SEEN_AT = 0.85; // ab diesem Anteil des Wegs ist das Wort vollständig zu sehen

export function createCard({ card, slider, hold, onOpen, onSeen, onHold }) {
  let pointer = null; // ID des ziehenden Fingers
  let holding = false;
  let startY = 0;
  let startOffset = 0;
  let travel = 0;
  let timer = 0;

  const offset = () => -new DOMMatrixReadOnly(getComputedStyle(slider).transform).m42;
  const place = (up) => { slider.style.transform = up ? `translate3d(0,${-up}px,0)` : ""; };

  function open() {
    clearTimeout(timer);
    // Weg = Feldhöhe minus 10 px Rahmen, siehe .card in style.css
    travel = (card.clientHeight - slider.querySelector(".grip").offsetHeight) / 2 - 10;
    card.classList.add("open");
    onOpen();
  }

  function sealed() {
    clearTimeout(timer);
    slider.classList.remove("falling");
    place(0);
    card.classList.remove("open");
  }

  // Loslassen: zurückfallen, danach das Wort ganz ausblenden.
  function drop() {
    if (pointer === null && !holding) return;
    pointer = null;
    if (holding) { holding = false; onHold(false); }
    slider.classList.add("falling");
    place(0);
    timer = setTimeout(sealed, 280);
  }

  // Sofort zu, ohne Bewegung: Personenwechsel, App im Hintergrund.
  function close() {
    pointer = null;
    if (holding) { holding = false; onHold(false); }
    sealed();
  }

  card.addEventListener("pointerdown", (e) => {
    if (pointer !== null || holding || !e.isPrimary || e.button !== 0) return;
    const from = offset(); // auch mitten im Zurückfallen wieder greifbar
    slider.classList.remove("falling");
    open();
    pointer = e.pointerId;
    startY = e.clientY;
    startOffset = from;
    place(from);
    try { card.setPointerCapture(pointer); } catch { /* Finger schon wieder weg */ }
  });

  card.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointer) return;
    const up = Math.min(travel, Math.max(0, startOffset + startY - e.clientY));
    place(up);
    if (up >= travel * SEEN_AT) onSeen();
  });

  const release = (e) => { if (e.pointerId === pointer) drop(); };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) card.addEventListener(type, release);

  // Halten-Button: Finger, Maus, Leertaste oder Enter
  function press() {
    if (pointer !== null || holding) return;
    holding = true;
    open();
    slider.classList.add("falling");
    place(travel);
    onSeen();
    onHold(true);
  }
  hold.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    press();
    try { hold.setPointerCapture(e.pointerId); } catch { /* wie oben */ }
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) hold.addEventListener(type, drop);
  hold.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  hold.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") drop(); });

  // Zweiter Finger irgendwo auf dem Bildschirm
  addEventListener("pointerdown", (e) => { if (!e.isPrimary) drop(); }, true);
  addEventListener("touchstart", (e) => { if (e.touches.length > 1) drop(); }, { capture: true, passive: true });

  addEventListener("blur", close);
  addEventListener("pagehide", close);
  addEventListener("resize", close);
  document.addEventListener("visibilitychange", () => { if (document.hidden) close(); });

  // iOS: kein Scrollen, kein Gummiband, kein Kontextmenü
  for (const el of [card, hold]) {
    el.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  return { close };
}
