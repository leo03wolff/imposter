// Schrift so groß wie möglich, aber nie breiter oder höher als erlaubt.
export function fit(el, max, min, tooTall = () => false) {
  let size = max;
  el.style.overflowWrap = "normal";
  el.style.fontSize = `${size}px`;
  while (size > min && (el.scrollWidth > el.clientWidth || tooTall())) {
    size -= 2;
    el.style.fontSize = `${size}px`;
  }
  el.style.overflowWrap = "";
}
