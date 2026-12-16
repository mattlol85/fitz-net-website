/**
 * Pure helpers for the HubSpace Christmas tree page: reading HubSpace's function list and
 * states, building the commands the controls send, colours for the preview, and matching a
 * scanned QR code to a device. No React here, so every rule is unit-tested on its own.
 *
 * A HubSpace function is `{ functionClass, functionInstance, type, values: [{ name, range }] }`;
 * a state is `{ functionClass, functionInstance, value, lastUpdateTime }`.
 */

export const stateKey = (functionClass, functionInstance) => `${functionClass}|${functionInstance ?? ''}`;
export const pretty = (s) => String(s ?? '').replace(/[-_]/g, ' ');
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Map of stateKey -> state. */
export function indexStates(states = []) {
  const map = new Map();
  states.forEach((s) => map.set(stateKey(s.functionClass, s.functionInstance), s));
  return map;
}

/** One entry per (class, instance), in HubSpace's order. */
export function uniqueFunctions(functions = []) {
  const seen = new Set();
  return functions.filter((f) => {
    const k = stateKey(f.functionClass, f.functionInstance);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export const functionsOf = (functions, functionClass) =>
  (functions || []).filter((f) => f.functionClass === functionClass);

/**
 * The function of a class, preferring instances in `preferred` order (null = no instance). Falls
 * back to a state the device reports without describing it.
 */
export function pickFunction(functions, states, functionClass, preferred = []) {
  const all = functionsOf(functions, functionClass);
  for (const inst of preferred) {
    const f = all.find((x) => (x.functionInstance ?? null) === inst);
    if (f) return f;
  }
  if (all.length) return all[0];
  for (const s of states.values()) {
    if (s.functionClass === functionClass) {
      return { functionClass, functionInstance: s.functionInstance ?? null, type: 'unknown', values: [] };
    }
  }
  return null;
}

export const valueOf = (states, f) => (f ? states.get(stateKey(f.functionClass, f.functionInstance))?.value : undefined);
export const rangeOf = (f) => (f?.values || []).find((v) => v?.range)?.range;
export const namesOf = (f) => (f?.values || []).map((v) => v?.name).filter((n) => n !== undefined && n !== null);
/** A command value for function `f`. */
export const command = (f, value) => ({
  functionClass: f.functionClass,
  functionInstance: f.functionInstance ?? null,
  value,
});

/** The functions the friendly controls use, found once per device. */
export function treeFunctions(functions, states) {
  const speeds = functionsOf(functions, 'speed');
  return {
    power: pickFunction(functions, states, 'power', ['light-power', null]),
    brightness: pickFunction(functions, states, 'brightness', [null, 'color', 'white']),
    mode: pickFunction(functions, states, 'color-mode', [null]),
    rgb: pickFunction(functions, states, 'color-rgb', [null]),
    temperature: pickFunction(functions, states, 'color-temperature', [null]),
    preset: pickFunction(functions, states, 'color-sequence', ['preset']),
    speed: speeds.find((f) => f.functionInstance === 'color-sequence') || pickFunction(functions, states, 'speed'),
  };
}

/** The mode tabs this tree supports: white, color, sequence (effects). */
export function availableModes(fns) {
  const names = fns.mode ? namesOf(fns.mode) : [];
  const modes = [];
  if (fns.temperature || names.includes('white')) modes.push('white');
  if (fns.rgb || names.includes('color')) modes.push('color');
  if (fns.preset || names.includes('sequence')) modes.push('sequence');
  return modes;
}

export function currentMode(fns, states) {
  const m = valueOf(states, fns.mode);
  if (m) return m;
  return fns.preset ? 'sequence' : fns.rgb ? 'color' : 'white';
}

/**
 * Every effect: the `preset` instance's names, plus each other color-sequence instance's names
 * (custom sequences), skipping preset names that only select such a group (e.g. "custom").
 */
export function effectsOf(functions) {
  const sequences = functionsOf(functions, 'color-sequence');
  const groups = new Set(sequences.map((f) => f.functionInstance).filter((i) => i && i !== 'preset'));
  const out = [];
  sequences.forEach((f) => {
    const group = f.functionInstance ?? 'preset';
    namesOf(f).forEach((name) => {
      if (group === 'preset' && groups.has(name)) return;
      out.push({ group, name, fn: f });
    });
  });
  return out;
}

export function currentEffect(functions, fns, states) {
  const preset = valueOf(states, fns.preset);
  if (preset === undefined) return null;
  const groupFn = functionsOf(functions, 'color-sequence').find(
    (f) => f.functionInstance === preset && preset !== 'preset'
  );
  if (groupFn) return { group: preset, name: valueOf(states, groupFn) };
  return { group: 'preset', name: preset };
}

/** Commands that turn the tree on first, if it's off. */
export function powerOnFirst(fns, states) {
  return fns.power && valueOf(states, fns.power) !== 'on' ? [command(fns.power, 'on')] : [];
}

/** Commands that switch color-mode, if the tree has one and supports `mode`. */
export function switchMode(fns, mode) {
  return fns.mode && namesOf(fns.mode).includes(mode) ? [command(fns.mode, mode)] : [];
}

/** Commands for an effect: the preset name, or the group plus the custom sequence. */
export function effectCommands(fns, states, effect) {
  const out = [...powerOnFirst(fns, states), ...switchMode(fns, 'sequence')];
  if (effect.group === 'preset') {
    out.push(command(effect.fn, effect.name));
  } else {
    if (fns.preset) out.push(command(fns.preset, effect.group));
    out.push(command(effect.fn, effect.name));
  }
  return out;
}

// ------------------------------------------------------------------------------- colours

export function hexToRgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export const rgbToHex = ({ r, g, b }) =>
  `#${[r, g, b].map((x) => Math.max(0, Math.min(255, Number(x) || 0)).toString(16).padStart(2, '0')).join('')}`;

/** Approximate colour of white light at `kelvin`, for the preview. */
export function kelvinToHex(kelvin) {
  const t = kelvin / 100;
  let r;
  let g;
  let b;
  if (t <= 66) {
    r = 255;
    g = 99.47 * Math.log(t) - 161.12;
    b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  } else {
    r = 329.7 * (t - 60) ** -0.1332;
    g = 288.12 * (t - 60) ** -0.0755;
    b = 255;
  }
  return rgbToHex({ r: Math.round(r), g: Math.round(g), b: Math.round(b) });
}

const MULTI = ['#ff2b2b', '#1fd65f', '#ffc23a', '#3d8bff', '#ff5fd1', '#ff8a1f'];

/** Preview colours for an effect, guessed from its name. */
export function effectPalette(name = '') {
  const n = String(name).toLowerCase();
  if (/candy|cane|peppermint/.test(n)) return ['#ff2323', '#ffffff'];
  if (/red.*green|green.*red|traditional/.test(n)) return ['#ff2323', '#17d35a'];
  if (/snow|winter|frost|ice|white/.test(n)) return ['#ffffff', '#9fd8ff', '#dff3ff'];
  if (/warm|gold|candle/.test(n)) return ['#ffcf73', '#ffb347', '#fff1c9'];
  if (/blue/.test(n)) return ['#2b6bff', '#7fd0ff', '#ffffff'];
  if (/fire|flame|halloween|orange/.test(n)) return ['#ff4b1f', '#ff9a1f', '#ffd23f'];
  if (/patriot|usa|july/.test(n)) return ['#ff2b2b', '#ffffff', '#2b5bff'];
  return MULTI;
}

export const effectGradient = (name) => {
  const p = effectPalette(name);
  return `linear-gradient(90deg, ${[...p, ...p, p[0]].join(', ')})`;
};

/** What the preview should show: bulb colours, brightness 0-1, animation and its speed. */
export function previewOf(functions, fns, states, override = {}) {
  const on = fns.power ? valueOf(states, fns.power) === 'on' : true;
  const brightness = Number(override.brightness ?? valueOf(states, fns.brightness) ?? 100);
  const mode = currentMode(fns, states);
  let colors = ['#ffd9a0'];
  let animated = false;
  let rainbow = false;
  if (mode === 'color') {
    const rgb = valueOf(states, fns.rgb)?.['color-rgb'];
    colors = [rgb ? rgbToHex(rgb) : '#ff2b2b'];
  } else if (mode === 'white') {
    const k = String(valueOf(states, fns.temperature) ?? '2700').match(/\d+/);
    colors = [kelvinToHex(k ? Number(k[0]) : 2700)];
  } else if (mode === 'sequence') {
    const effect = currentEffect(functions, fns, states);
    colors = effectPalette(effect?.name || '');
    animated = true;
    rainbow = /rainbow|fade|cycle|spectrum/.test(String(effect?.name || '').toLowerCase());
  }
  let speed = 1;
  if (fns.speed) {
    const r = rangeOf(fns.speed) || { min: 1, max: 10 };
    const v = Number(valueOf(states, fns.speed) ?? r.min);
    speed = 1.6 - ((v - r.min) / Math.max(1, r.max - r.min)) * 1.3;
  }
  return { on, brightness, colors, animated, rainbow, speed };
}

// ------------------------------------------------------------------------------- QR codes

/**
 * Whether a scanned QR code (or typed text) names this device: its metadevice id, hardware id or
 * a child id appears in the code, ignoring case and punctuation, or a typed fragment of at least
 * 6 characters is part of one of them.
 */
export function qrMatches(device, qr) {
  const q = norm(qr);
  if (q.length < 6) return false;
  return [device.id, device.deviceId, ...(device.children || [])]
    .map(norm)
    .filter((id) => id.length >= 6)
    .some((id) => q.includes(id) || id.includes(q));
}

export function looksLikeTree(device) {
  const text = `${device.name} ${device.model} ${device.image} ${device.manufacturer}`.toLowerCase();
  return /tree|christmas|holiday|xmas|garland|wreath/.test(text);
}

/** QR matches first, then things that look like a tree, then by name. */
export function rankDevices(devices, qr) {
  return devices
    .map((d) => ({ device: d, match: qrMatches(d, qr), tree: looksLikeTree(d) }))
    .sort(
      (a, b) =>
        Number(b.match) - Number(a.match) ||
        Number(b.tree) - Number(a.tree) ||
        String(a.device.name).localeCompare(String(b.device.name))
    );
}
