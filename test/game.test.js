// Run with Node 22 or newer using node --test.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const html = readFileSync(join(__dirname, "../index.html"), "utf8");
const script = readFileSync(join(__dirname, "../script1.js"), "utf8");

function game(t) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"] });
  function element() {
    return {
      children: [],
      append(child) { this.children.push(child); },
      replaceChildren() { this.children = []; },
      addEventListener(event, listener) { this[event] = listener; },
    };
  }
  const elements = Object.fromEntries(
    [...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, element()])
  );
  vm.runInNewContext(script, {
    document: { getElementById: id => elements[id], createElement: element },
    // Keep the deck in its original order so pairs are eight positions apart.
    Math: Object.assign(Object.create(Math), { random: () => 0.999 }),
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout,
  });
  elements.easy.click();
  return elements;
}

test("the page loads its own script without inline handlers or HTML insertion", () => {
  assert.match(html, /script-src 'self'/);
  assert.match(html, /<script src="script1.js" defer><\/script>/);
  assert.doesNotMatch(html, /\son\w+\s*=/i);
  assert.doesNotMatch(script, /innerHTML|outerHTML|insertAdjacentHTML/);
});

test("a card cannot match itself and a pair only scores once", t => {
  const { board, result } = game(t);
  const cards = board.children;
  cards[0].click();
  cards[0].click();
  assert.equal(result.textContent, "0");
  cards[8].click();
  assert.equal(result.textContent, "1");
  cards[0].click();
  cards[8].click();
  assert.equal(result.textContent, "1");
});

test("a mismatch blocks further flips until both cards are hidden", t => {
  const { board } = game(t);
  const cards = board.children;
  cards[0].click();
  cards[1].click();
  t.mock.timers.tick(649);
  cards[2].click();
  assert.equal(cards[2].children[0].src, "peru.jpg");
  t.mock.timers.tick(1);
  assert.ok(cards.every(card => !card.disabled && card.children[0].src === "peru.jpg"));
});

test("changing level resets score and cancels the old round", t => {
  const { board, result, timer, medium } = game(t);
  assert.equal(timer.textContent, "70s");
  const cards = board.children;
  cards[0].click();
  cards[8].click();
  cards[1].click();
  cards[2].click();
  t.mock.timers.tick(200);
  medium.click();
  board.children[1].click();
  t.mock.timers.tick(800);
  assert.equal(result.textContent, "0");
  assert.equal(timer.textContent, "50s");
  assert.ok(board.children[1].disabled);
  assert.ok(cards[1].disabled);
});

test("expiration cancels a pending mismatch and ends the round", t => {
  const { board, timer, hard, message } = game(t);
  hard.click();
  assert.equal(timer.textContent, "40s");
  t.mock.timers.tick(39900);
  board.children[0].click();
  board.children[1].click();
  t.mock.timers.tick(100);
  t.mock.timers.tick(650);
  assert.equal(board.children.length, 0);
  assert.equal(timer.textContent, "0s");
  assert.match(message.textContent, /Time/);
});

test("winning stops the countdown and preserves the final score", t => {
  const { board, result, message } = game(t);
  assert.equal(board.children.length, 16);
  for (let i = 0; i < 8; i++) {
    board.children[i].click();
    board.children[i + 8].click();
  }
  t.mock.timers.tick(71000);
  assert.equal(result.textContent, "8");
  assert.match(message.textContent, /won/);
});
