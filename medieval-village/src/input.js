// Turns keyboard, mouse, touch and Xbox controller into one simple state.
// Everything else asks this module, so no other file listens to devices.
Village.Input = (() => {
  const keys = new Set(), presses = new Set(), drag = { x: 0, y: 0, panX: 0, panY: 0, zoom: 0 }, touches = new Map(); let pad = null, held = [], gap = 0;
  const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  function attach(canvas) {
    addEventListener('keydown', e => { if (e.target.matches && e.target.matches('input, select, textarea')) return; if (e.ctrlKey || e.metaKey || e.altKey) return; if (MOVE[e.code]) e.preventDefault(); if (!e.repeat) presses.add(e.code); keys.add(e.code); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); touches.clear(); });
    canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button }); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
    canvas.addEventListener('pointermove', e => { const p = touches.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (touches.size === 2) { const o = [...touches.values()].find(q => q !== p), a = Math.hypot(p.x - o.x, p.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); drag.zoom += (a - b) * 0.006; drag.panX += dx / 2; drag.panY += dy / 2; } else if (p.button === 2 || p.button === 1 || e.shiftKey) { drag.panX += dx; drag.panY += dy; } else { drag.x += dx; drag.y += dy; } p.x = e.clientX; p.y = e.clientY; });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => touches.delete(e.pointerId)); canvas.addEventListener('wheel', e => { e.preventDefault(); drag.zoom += Math.max(-1, Math.min(1, e.deltaY / 100)) * 0.12; }, { passive: false });
  }
  const soft = v => Math.abs(v) < 0.18 ? 0 : Math.sign(v) * (Math.abs(v) - 0.18) / 0.82;
  // Call once per frame. pressed(name) is true only on the frame a button goes down.
  function read() {
    let x = 0, y = 0; for (const k of keys) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(p => p && p.connected && p.mapping === 'standard') || null; let lookX = 0, lookY = 0, zoom = 0; const down = pad ? pad.buttons.map(b => b.pressed) : [], hit = i => !!down[i] && !held[i], pads = {};
    if (pad) { const ax = pad.axes; const mx = soft(ax[0]) + (down[15] ? 1 : 0) - (down[14] ? 1 : 0), my = -soft(ax[1]) + (down[12] ? 1 : 0) - (down[13] ? 1 : 0); if (mx || my) { x = Math.max(-1, Math.min(1, mx)); y = Math.max(-1, Math.min(1, my)); } lookX = soft(ax[2]); lookY = soft(ax[3]); zoom = (pad.buttons[6] ? pad.buttons[6].value : 0) - (pad.buttons[7] ? pad.buttons[7].value : 0); Object.assign(pads, { mode: hit(3), reset: hit(11), settings: hit(9), wave: hit(2) }); } held = down;
    const p = new Set(presses), d = { ...drag }; presses.clear(); drag.x = drag.y = drag.panX = drag.panY = drag.zoom = 0; const ZOOM = (keys.has('Minus') || keys.has('KeyE') ? 1 : 0) - (keys.has('Equal') || keys.has('KeyQ') ? 1 : 0);
    return { x, y, drag: d, lookX, lookY, zoom: zoom + ZOOM, run: keys.has('ShiftLeft') || keys.has('ShiftRight') || !!down[0], pad: !!pad, pressed: { mode: p.has('KeyV') || p.has('Tab') || pads.mode, reset: p.has('KeyR') || pads.reset, settings: p.has('Escape') || pads.settings, wave: p.has('KeyF') || pads.wave, labels: p.has('KeyL'), sim: p.has('KeyI'), pause: p.has('KeyP') } };
  }
  return { attach, read };
})();
