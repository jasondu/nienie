// Drive the page's actual pointer handlers, animation loop and physics at 60 Hz.
// Only the browser environment and rasterization are simulated. No npm packages.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '../dist', name), 'utf8');
const html = read('index.html');
const noop = () => {};

function eventTarget(obj) {
  const handlers = new Map();
  return Object.assign(obj, {
    addEventListener(type, fn) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(fn);
    },
    removeEventListener(type, fn) { handlers.get(type)?.delete(fn); },
    fire(type, params = {}) {
      const event = { type, target: this, preventDefault: noop, detail: 1, ...params };
      for (const fn of handlers.get(type) || []) fn.call(this, event);
      this['on' + type]?.(event);
    }
  });
}

function canvas2D() {
  const stack = [];
  const gradient = () => ({ addColorStop: noop });
  const ctx = {
    globalAlpha: 1, putImageData: noop,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * w * h) }),
    save() { stack.push(this.globalAlpha); },
    restore() { this.globalAlpha = stack.pop(); },
    createRadialGradient: gradient, createLinearGradient: gradient
  };
  const methods = 'setTransform translate rotate scale drawImage clearRect fillRect roundRect ' +
    'beginPath moveTo lineTo quadraticCurveTo bezierCurveTo closePath arc ellipse fill stroke clip';
  for (const key of methods.split(' ')) ctx[key] = noop;
  return ctx;
}

function element(tag, id) {
  const attrs = new Map();
  let ctx;
  return eventTarget({
    id, tagName: tag.toUpperCase(), dataset: {}, children: [], style: { setProperty: noop },
    open: false, showModal() { this.open = true; }, close() { this.open = false; },
    classList: { add: noop, remove: noop, toggle: noop }, animate: noop, setPointerCapture: noop,
    append(...items) { this.children.push(...items); },
    setAttribute(key, value) { attrs.set(key, String(value)); },
    getAttribute(key) { return attrs.get(key) ?? null; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 240, height: 280 }; },
    getContext(type) { return type === '2d' ? (ctx ??= canvas2D()) : null; }
  });
}

// Resolve only IDs present in the shipped page, so stale app bindings fail.
const nodes = new Map();
for (const [markup, tag, id] of html.matchAll(/<(\w+)\b[^>]*?\sid=["']([^"']+)["'][^>]*>/gi)) {
  const node = element(tag, id);
  for (const [, key, value] of markup.matchAll(/\s([\w-]+)="([^"]*)"/g)) node.setAttribute(key, value);
  node.hidden = /\shidden\b/.test(markup);
  nodes.set(id, node);
}
const byId = id => nodes.get(id) || null;
const document = eventTarget({
  getElementById: byId, createElement: element, querySelector: () => element('meta'),
  documentElement: element('html'), body: element('body'), hidden: false
});
let now = 1000, seed = 54321, seq = 0;
const frames = new Map(), timers = new Map();
const page = vm.createContext(eventTarget({
  document, navigator: {}, URL, URLSearchParams, location: new URL('https://example.test/'),
  history: { replaceState: noop }, matchMedia: () => ({ matches: false }), devicePixelRatio: 1,
  localStorage: { getItem: key => key === 'nieniele.sound' ? '0' : null, setItem: noop },
  ResizeObserver: class { observe() {} }, DeviceOrientationEvent: class {},
  Image: class { set src(value) { this.onload?.(); } },
  Math: Object.assign(Object.create(Math), {
    random: () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }),
  performance: { now: () => now },
  requestAnimationFrame(fn) { frames.set(++seq, fn); return seq; },
  cancelAnimationFrame: id => frames.delete(id),
  setTimeout(fn, delay = 0) { timers.set(++seq, { fn, due: now + delay }); return seq; },
  clearTimeout: id => timers.delete(id)
}));
page.window = page;
for (const [, attrs, inline] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  const src = attrs.match(/\bsrc=["']([^"'?#]+)/i)?.[1];
  let code = src ? read(src) : inline;
  if (src === 'app.js') {
    // Expose state for assertions inside this VM only. Skip software triangle rasterization.
    code = code.replace(/}\)\(\);?\s*$/, `
      window.inspectPress = () => ({ flavor, cracked, contacts, yolk, mesh });
      mesh.screen.paint = () => {};
    })();`);
  }
  vm.runInContext(code, page, { filename: src || 'index.html' });
}
assert.equal(typeof page.inspectPress, 'function', 'app.js must load the VM test probe');

function tick(n) {
  for (let i = 0; i < n; i++) {
    now += 1000 / 60;
    for (const [id, t] of [...timers]) if (t.due <= now && timers.delete(id)) t.fn();
    for (const [id, fn] of [...frames]) if (frames.delete(id)) fn(now);
  }
}
async function ready() {
  await new Promise(resolve => setImmediate(resolve)); // Settle the image promises.
  tick(2);
}
function pointer(type, x = 0, y = 0) {
  const box = byId('scene').getBoundingClientRect();
  byId('target').fire(type, {
    pointerId: 1, pointerType: 'touch', button: 0, pressure: type === 'pointerup' ? 0 : .5,
    clientX: box.left + (1 + x) * box.width / 2,
    clientY: box.top + (1 + y) * box.height / 2
  });
}
function checkFresh() {
  const { flavor, contacts, cracked, yolk } = page.inspectPress();
  assert.equal(flavor, 5, 'expected the egg');
  assert.equal(contacts.size, 0);
  assert.equal(cracked, 0);
  assert.equal(yolk.opened, false);
  assert.equal(yolk.particles.length, 0);
  assert.equal(byId('gravity').hidden, false);
  assert.equal(byId('choose').hidden, true);
}

async function run() {
  await ready();
  checkFresh();
  const dots = byId('flavors').children;
  const egg = dots.find(b => b.getAttribute('aria-label') === '流心咸鸭蛋');
  const berry = dots.find(b => b.getAttribute('aria-label') === '草莓奶霜');
  assert.equal(egg.getAttribute('aria-pressed'), 'true');
  const gravity = byId('gravity'), menu = byId('menu');
  assert.equal(gravity.getAttribute('aria-pressed'), 'false');

  pointer('pointerdown');
  tick(21);
  const dent = page.inspectPress();
  assert.equal(dent.contacts.size, 1);
  assert.equal(dent.cracked, 0, 'egg should still be intact after 350 ms');
  assert.equal(dent.yolk.opened, false);
  assert.equal(dent.yolk.particles.length, 0);
  assert.ok(dent.mesh.egg, 'the egg must use the grooved pressure model');
  assert.ok(dent.mesh.nodes.some(p => p.z < -.05), 'pressure should visibly dent the shell');

  tick(15);
  const burst = page.inspectPress();
  assert.ok(burst.cracked > 0 && burst.yolk.opened, 'egg should burst within 600 ms');
  pointer('pointerup');
  tick(30);
  const released = page.inspectPress();
  assert.equal(released.contacts.size, 0);
  assert.ok(released.yolk.opened, 'release should keep the rupture open');
  assert.ok(released.yolk.gold > 0 && released.yolk.whites > 0, 'both fillings should flow');
  assert.ok(released.yolk.surface.frame.data.some(v => v > 0), 'liquid surface should be visible');

  byId('reset').fire('click');
  await ready();
  checkFresh();

  // A short tap pops on release. A cancelled contact must leave the toy intact.
  pointer('pointerdown', .36, .25);
  tick(4);
  pointer('pointercancel', .36, .25);
  tick(3);
  checkFresh();
  pointer('pointerdown', .36, .25);
  tick(4);
  pointer('pointerup', .36, .25);
  tick(17);
  assert.ok(page.inspectPress().yolk.gold > 0);
  byId('reset').fire('click');
  await ready();

  const tag = byId('hanger');
  tag.fire('pointerdown', { pointerId: 8, button: 0, clientX: 200 });
  tag.fire('pointermove', { pointerId: 8, clientX: 100 });
  tag.fire('pointerup', { pointerId: 8, clientX: 86 });
  tag.fire('click');
  await ready();
  assert.equal(page.inspectPress().flavor, 0);
  assert.ok(!menu.open, 'swiping the label should not open the picker');
  for (const i of [1,2,3,4,5]) {
    byId('next').fire('click');
    await ready();
    assert.equal(page.inspectPress().flavor, i);
  }
  checkFresh();

  byId('help').fire('click');
  assert.ok(byId('guide').open);
  byId('done').fire('click');
  assert.ok(!byId('guide').open);
  byId('hanger').fire('click');
  assert.ok(menu.open);
  byId('back').fire('click');
  assert.ok(!menu.open);

  gravity.fire('click');
  assert.equal(gravity.getAttribute('aria-busy'), 'true');
  page.fire('deviceorientation', { beta: 0, gamma: 45 });
  assert.equal(gravity.getAttribute('aria-pressed'), 'true');
  assert.ok(page.inspectPress().yolk.targetX > 0);

  berry.fire('click');
  await ready();
  assert.equal(page.inspectPress().flavor, 0, 'flavor switch');
  assert.equal(berry.getAttribute('aria-pressed'), 'true');
  assert.equal(egg.getAttribute('aria-pressed'), 'false');
  assert.equal(gravity.hidden, true);
  assert.equal(gravity.getAttribute('aria-pressed'), 'false');
  assert.equal(byId('choose').hidden, false);
  pointer('pointerdown');
  tick(36);
  pointer('pointerup');
  tick(2);
  const other = page.inspectPress();
  assert.ok(other.cracked > 0, 'ordinary shell should still crack');
  assert.equal(other.yolk.opened, false);
  assert.equal(other.yolk.particles.length, 0);

  byId('choose').fire('click');
  assert.ok(menu.open);
  const eggChoice = byId('choices').children.find(b =>
    b.children.some(child => child.textContent === egg.getAttribute('aria-label')));
  eggChoice.fire('click');
  await ready();
  assert.ok(!menu.open);
  checkFresh();
  page.fire('deviceorientation', { beta: 0, gamma: -45 });
  assert.equal(gravity.getAttribute('aria-pressed'), 'true');
  assert.ok(page.inspectPress().yolk.targetX < 0);
  gravity.fire('click');
  assert.equal(gravity.getAttribute('aria-pressed'), 'false');
  console.log('Press integration passed: dent, burst, release, reset, dialogs, flavors and gravity.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
