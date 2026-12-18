// Run with Node 22 or newer using node --test.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, existsSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const file = name => join(__dirname, "..", name);
const html = readFileSync(file("index.html"), "utf8");
const script = readFileSync(file("script1.js"), "utf8");

function game(t, { mode = "classic", level = "easy", storage = new Map() } = {}) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date(2026, 1, 1, 12) });
  const document = {
    createElement: element,
    getElementById: id => elements[id],
    addEventListener(event, listener) { this[event] = listener; },
  };
  function element() {
    return {
      children: [],
      append(child) { this.children.push(child); },
      addEventListener(event, listener) { this[event] = listener; },
      setAttribute(key, value) { this[key] = value; },
      getAttribute(key) { return this[key]; },
      set textContent(text) { this.text = String(text); },
      get textContent() { return this.text; },
      focus() { document.activeElement = this; },
      showModal() { this.open = true; },
      close() { this.open = false; },
    };
  }
  const elements = Object.fromEntries(
    [...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, element()])
  );
  const context = {
    document, Date, window: {},
    localStorage: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    },
    // Keep pairs eight positions apart except in the seeded daily game.
    Math: Object.assign(Object.create(Math), { random: () => 0.999 }),
    performance: { now: () => Date.now() },
    setTimeout, clearTimeout,
  };
  vm.runInNewContext(script, context);
  if (mode) {
    elements[mode].click();
    if (mode === "classic") elements[level].click();
    elements.start.click();
  }
  const cards = elements.board.children;
  const flip = (...indexes) => indexes.forEach(i => cards[i].click());
  const pair = i => flip(i, i + 8);
  return { ...elements, document, cards, pair, flip, back: context.handleGameBack,
    tick: ms => t.mock.timers.tick(ms) };
}

test("Android Back pauses a round, dismisses dialogs and exits only from the menu", t => {
  const g = game(t);
  g.flip(0);
  assert.equal(g.back(), true);
  assert.equal(g.headline.textContent, "Paused");
  g.tick(80000);
  assert.equal(g.back(), true);
  g.flip(8);
  assert.equal(g.result.textContent, "1");
  g.help.click();
  assert.equal(g.back(), true);
  assert.equal(g.modal.open, false);
  g.tick(70000);
  assert.match(g.headline.textContent, /Time/);
  assert.equal(g.back(), true);
  assert.equal(g.setup.hidden, false);
  assert.equal(g.back(), false);
});

test("all styles, scripts, and images load locally without HTML insertion", t => {
  assert.match(html, /script-src 'self'/);
  assert.match(html, /<script src="script1.js" defer><\/script>/);
  assert.doesNotMatch(html, /\son\w+\s*=/i);
  assert.doesNotMatch(script, /innerHTML|outerHTML|insertAdjacentHTML|fetch\(|XMLHttpRequest/);
  const css = readFileSync(file("style1.css"), "utf8");
  for (const [, path] of (html + css).matchAll(/(?:src=|href=|url\()"([^"]+)"/g)) {
    assert.ok(existsSync(file(path)), path);
  }
  const g = game(t);
  for (const deck of ["pixel", "original"]) {
    if (deck === "original") {
      g.menu.click();
      g.deck.click();
      g.start.click();
    }
    g.hint.click();
    const sources = new Set(g.cards.map(c => c.children[0].src));
    assert.equal(sources.size, 8);
    for (const path of sources) assert.ok(existsSync(file(path)), path);
  }
});

test("preview shuffles on first click, arrow keys move focus, duplicate picks do not score", t => {
  const g = game(t, { mode: null });
  assert.equal(g.cards.length, 16);
  g.flip(0, 0);
  assert.equal(g.result.textContent, "0");
  assert.equal(g.moves.textContent, "0");
  g.cards[0].keydown({ key: "ArrowDown", preventDefault() {} });
  assert.equal(g.document.activeElement, g.cards[4]);
  g.flip(8, 0, 8);
  assert.equal(g.result.textContent, "1");
  assert.equal(g.moves.textContent, "1");
});

test("mismatch blocks a third flip for 650ms and resets the streak", t => {
  const g = game(t);
  g.pair(0);
  g.pair(1);
  assert.equal(g.points.textContent, "225");
  g.flip(2, 3);
  g.tick(649);
  g.flip(4);
  assert.equal(g.cards[4].children[0].src, "art/back.png");
  g.tick(1);
  assert.equal(g.cards[2].children[0].src, "art/back.png");
  g.pair(2);
  assert.equal(g.points.textContent, "325");
});

test("restarting and changing level reset points and cancel the old mismatch", t => {
  const g = game(t);
  assert.equal(g.timer.textContent, "1:10");
  g.pair(0);
  g.flip(1, 2);
  g.tick(200);
  g.restart.click();
  assert.equal(g.points.textContent, "0");
  g.menu.click();
  g.medium.click();
  g.start.click();
  g.flip(1);
  g.tick(800);
  assert.equal(g.result.textContent, "0");
  assert.equal(g.timer.textContent, "0:50");
  assert.equal(g.cards[1].children[0].src, "art/star.png");
});

test("timeout overrides an unresolved pair and replay starts a fresh clock", t => {
  const g = game(t, { level: "hard" });
  g.tick(39900);
  g.flip(0, 1);
  g.tick(100);
  g.tick(650);
  assert.equal(g.board.hidden, true);
  assert.equal(g.timer.textContent, "0:00");
  assert.match(g.headline.textContent, /Time/);
  g.accept.click();
  assert.equal(g.timer.textContent, "0:40");
  assert.equal(g.moves.textContent, "0");
});

test("winning stops the clock, caps combos and saves separate personal bests", t => {
  const storage = new Map();
  const g = game(t, { storage });
  g.tick(1100);
  for (let i = 0; i < 8; i++) g.pair(i);
  g.tick(71000);
  assert.equal(g.result.textContent, "8");
  assert.equal(g.headline.textContent, "New best!");
  assert.equal(g.points.textContent, "1690");
  assert.equal(storage.get("pairs.pixel.classic.easy"), "0/1690");
  g.leave.click();
  g.medium.click();
  assert.equal(g.best.textContent, "—");
  g.easy.click();
  assert.equal(g.best.textContent, "1690");
  g.deck.click();
  assert.equal(g.best.textContent, "—");
});

test("pause conceals the board, freezes peek duration and only allows one peek", t => {
  const g = game(t);
  g.hint.click();
  g.tick(600);
  g.pause.click();
  assert.ok(g.board.hidden);
  g.tick(80000);
  g.accept.click();
  g.tick(1399);
  assert.equal(g.cards[0].children[0].src, "art/bot.png");
  g.tick(1);
  assert.equal(g.timer.textContent, "1:08");
  g.hint.click();
  assert.equal(g.cards[0].children[0].src, "art/back.png");
});

test("Zen works without storage, has no deadline and pauses on visibility changes", t => {
  const g = game(t, { mode: "zen", storage: null });
  g.tick(90000);
  assert.equal(g.timer.textContent, "1:30");
  g.document.hidden = true;
  g.document.visibilitychange();
  assert.ok(g.modal.open);
  g.tick(90000);
  g.accept.click();
  for (let i = 0; i < 8; i++) g.pair(i);
  assert.equal(g.points.textContent, "1350");
  assert.equal(g.best.textContent, "1350");
});

test("daily uses the same pairs all day, refreshes tomorrow, and blocks hints", t => {
  const g = game(t, { mode: "daily" });
  const sample = () => {
    const faces = [];
    for (let i = 0; i < 16; i++) {
      g.restart.click();
      g.flip(i);
      faces.push(g.cards[i].children[0].src);
    }
    return faces;
  };
  g.hint.click();
  assert.ok(g.cards.every(c => c.children[0].src === "art/back.png"));
  const first = sample();
  assert.equal(new Set(first).size, 8);
  assert.deepEqual(first, sample());
  g.menu.click();
  g.tick(86400000);
  g.start.click();
  assert.notDeepEqual(first, sample());
});

test("versus keeps the turn on matches and hands over only after a miss", t => {
  const g = game(t, { mode: "versus" });
  g.pair(0);
  assert.equal(g.points.textContent, "P1");
  g.flip(1, 2);
  g.tick(649);
  assert.equal(g.points.textContent, "P1");
  g.tick(1);
  assert.equal(g.points.textContent, "P2");
  for (let i = 1; i < 8; i++) g.pair(i);
  assert.equal(g.headline.textContent, "Player 2 wins!");
  assert.ok(g.record.hidden);
});
