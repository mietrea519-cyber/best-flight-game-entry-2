// Pilot input: keyboard + mouse stick. Mouse position steers like a yoke —
// right banks right, up (toward the top of the screen) climbs — and the
// arrow keys / A,D nudge the same axes for keyboard-only pilots.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const ctl = {
    pitch: 0, bank: 0, throttleUp: false, throttleDown: false,
    boost: false, brake: false,
  };

  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k))
      e.preventDefault();
    if (!e.repeat) hooks.onKey(k);
    keys.add(k);
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener("pointerleave", () => { mouse.active = false; });
  canvas.addEventListener("pointerdown", (e) => hooks.onClick(e));

  const dead = (v) => (Math.abs(v) < 0.07 ? 0 : v);

  // Fold the raw devices into one pilot intent each frame.
  function poll() {
    let bank = mouse.active ? dead(mouse.x) * 1.15 : 0;
    let pitch = mouse.active ? dead(-mouse.y) * 1.1 : 0;
    if (keys.has("arrowleft") || keys.has("a")) bank -= 0.85;
    if (keys.has("arrowright") || keys.has("d")) bank += 0.85;
    if (keys.has("arrowup")) pitch += 0.8;
    if (keys.has("arrowdown")) pitch -= 0.8;
    ctl.bank = Math.max(-1, Math.min(1, bank));
    ctl.pitch = Math.max(-1, Math.min(1, pitch));
    ctl.throttleUp = keys.has("w") || keys.has("pageup");
    ctl.throttleDown = keys.has("s") || keys.has("pagedown");
    ctl.boost = keys.has("shift");
    ctl.brake = keys.has(" ");
    return ctl;
  }

  return { poll, mouse };
}
