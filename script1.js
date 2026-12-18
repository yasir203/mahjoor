"use strict";

const byId = id => document.getElementById(id);
const board = byId("board");
const modal = byId("modal");
const modes = { classic: "Classic", zen: "Zen", daily: "Daily", versus: "Versus" };
const levels = { easy: 70, medium: 50, hard: 40 };
const decks = {
  pixel: ["bot", "star", "planet", "ghost", "rocket", "cherry", "saucer", "skull"],
  original: ["Oggy", "Shinchan", "doramon", "lion", "minion", "jerry", "tom", "tweet"],
};

// Storage is optional, including when the game is opened directly from disk.
function read(key) {
  try { return localStorage.getItem("pairs." + key); } catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem("pairs." + key, String(value)); } catch { /* session only */ }
}

let deck = read("deck") === "original" ? "original" : "pixel";
let sound = read("sound") === "on";
let audio;
function chime(...notes) {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    notes.forEach((hz, i) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + i * 0.095;
      tone.type = "triangle";
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.17);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.18);
    });
  } catch { /* Sound is optional. */ }
}

function localDay() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

function shuffle(day) {
  // Seed just the daily challenge. The date is fixed when a round starts.
  let seed = day;
  const cards = Array.from({ length: 16 }, (_, i) => i % 8);
  for (let i = cards.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const random = day ? seed / 4294967296 : Math.random();
    const j = Math.floor(random * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

let mode = "classic";
let level = "easy";
let round = null;
let nextTick;
let phase;
const records = new Map();

function timeLimit() {
  if (mode === "classic") return levels[level];
  return mode === "daily" ? 60 : 0;
}

function recordKey() {
  return [deck, mode, mode === "classic" ? level : ""].join(".");
}

function best(day) {
  const key = recordKey();
  const value = records.get(key) ?? read(key) ?? "";
  const [date, points] = value.split("/");
  return date === String(day) && /^\d{1,4}$/.test(points) ? Number(points) : 0;
}

function updateBest(day) {
  byId("record").hidden = mode === "versus";
  byId("best").textContent = best(day) || "—";
}

function updateHud(elapsed) {
  const limit = timeLimit();
  const seconds = limit ? Math.max(0, limit - Math.floor(elapsed / 1000)) : Math.floor(elapsed / 1000);
  const timer = byId("timer");
  timer.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  timer.className = limit && seconds <= 10 ? "urgent" : "";
  byId("timeLabel").textContent = limit ? "Time" : "Played";
  byId("moves").textContent = round?.moves ?? 0;
  byId("result").textContent = round ? round.matched.size / 2 : 0;
  byId("pointsLabel").textContent = mode === "versus" ? "Turn" : "Score";
  byId("points").textContent = mode === "versus" ? "P" + ((round?.player ?? 0) + 1) : round?.score ?? 0;
}

function showCards(cards, visible, matched) {
  cards.forEach((face, index) => {
    const button = board.children[index];
    const image = button.children[0];
    const up = visible.has(index);
    const found = matched.has(index);
    const name = decks[deck][face];
    const src = deck === "pixel" ? "art/" + name + ".png" : name + ".jpg";
    const nextImage = up ? src : "art/back.png";
    if (image.getAttribute("src") !== nextImage) image.src = nextImage;
    button.className = up ? "up " + deck + (found ? " matched" : "") : "";
    button.setAttribute("aria-label", round
      ? "Card " + (index + 1) + (up ? ", " + name : ", hidden") + (found ? ", matched" : "")
      : "Start game with card " + (index + 1));
    button.setAttribute("aria-disabled", String(Boolean(round && (up || round.wait))));
  });
}

function paint() {
  const r = round;
  const visible = new Set([...r.matched, ...r.selected]);
  if (r.wait === "peek") r.cards.forEach((_, i) => visible.add(i));
  showCards(r.cards, visible, r.matched);
  updateHud(r.elapsed);
  byId("hint").disabled = r.usedHint || !!r.wait || r.selected.length > 0;
  byId("hint").textContent = r.usedHint ? "Peek used" : "Peek × 1";
  for (const i of [0, 1]) {
    const label = byId("p" + (i + 1));
    label.textContent = "P" + (i + 1) + " · " + r.pairs[i] + " pairs";
    label.className = r.player === i ? "active" : "";
  }
}

function menu() {
  clearTimeout(nextTick);
  round = null;
  phase = "menu";
  byId("playing").hidden = true;
  byId("setup").hidden = false;
  for (const name of Object.keys(modes)) byId(name).setAttribute("aria-pressed", String(mode === name));
  for (const name of Object.keys(levels)) byId(name).setAttribute("aria-pressed", String(level === name));
  byId("levels").hidden = mode !== "classic";
  byId("description").textContent = {
    classic: "Find 8 pairs in " + levels[level] + " seconds.",
    zen: "Play at your own pace. No time limit.",
    daily: "Today’s shuffle · 60 seconds · No peek",
    versus: "Two players. One device. Most pairs wins.",
  }[mode];
  byId("deckName").textContent = deck === "pixel" ? "Pixel deck" : "Original deck";
  updateBest(mode === "daily" ? localDay() : 0);
  updateHud(0);
  // Decorative preview only. Never expose the daily layout before play.
  showCards([0, 2, 4, 5, 1, 2, 0, 3, 6, 5, 3, 1, 7, 4, 6, 7], new Set([0, 3, 5, 10, 12, 14]), new Set());
}

function start() {
  clearTimeout(nextTick);
  const day = mode === "daily" ? localDay() : 0;
  round = {
    cards: shuffle(day), day, matched: new Set(), selected: [], moves: 0, score: 0,
    player: 0, pairs: [0, 0], streak: 0, usedHint: false, wait: null,
    elapsed: 0, origin: performance.now(),
  };
  phase = "play";
  byId("setup").hidden = true;
  byId("playing").hidden = false;
  byId("duel").hidden = mode !== "versus";
  byId("hint").hidden = mode === "daily" || mode === "versus";
  byId("playingMode").textContent = modes[mode] + (mode === "classic" ? " · " + level : "");
  byId("message").textContent = mode === "versus" ? "Player 1 starts." : "Find all eight pairs!";
  updateBest(day);
  paint();
  board.children[0].focus({ preventScroll: true });
  chime(392, 523);
  tick();
}

// Only one outstanding timer. Hiding cards and scoring use the same active
// clock, so pausing, restarting and background tabs cannot leak callbacks.
function advance() {
  if (phase !== "play") return false;
  const r = round;
  r.elapsed = performance.now() - r.origin;
  if (timeLimit() && r.elapsed >= timeLimit() * 1000) {
    finish(false);
    return false;
  }
  if (r.wait && r.elapsed >= r.until) {
    r.selected = [];
    r.wait = null;
    if (mode === "versus") {
      r.player = 1 - r.player;
      byId("message").textContent = "Player " + (r.player + 1) + "’s turn.";
    } else {
      byId("message").textContent = "Pick a pair.";
    }
    paint();
  }
  return true;
}

function tick() {
  clearTimeout(nextTick);
  if (!advance()) return;
  updateHud(round.elapsed);
  let delay = 1000 - round.elapsed % 1000;
  if (round.wait) delay = Math.min(delay, round.until - round.elapsed);
  nextTick = setTimeout(tick, Math.ceil(delay));
}

function waitFor(action, duration) {
  round.wait = action;
  round.until = round.elapsed + duration;
  paint();
  tick();
}

function peek() {
  if (!advance() || round.usedHint || round.wait || round.selected.length || byId("hint").hidden) return;
  round.usedHint = true;
  round.streak = 0;
  byId("message").textContent = "Memorize the cards!";
  chime(660, 880);
  waitFor("peek", 2000);
}

function flip(index) {
  if (phase === "menu") {
    start();
    board.children[index].focus({ preventScroll: true });
  }
  if (!advance()) return;
  const r = round;
  if (r.wait || r.matched.has(index) || r.selected.includes(index)) return;
  r.selected.push(index);
  if (r.selected.length === 1) {
    chime(350);
    byId("message").textContent = "Choose a second card.";
    paint();
    return;
  }
  r.moves++;
  if (r.cards[r.selected[0]] !== r.cards[index]) {
    r.streak = 0;
    byId("message").textContent = mode === "versus" ? "Pass the turn." : "Try again!";
    chime(240, 180);
    waitFor("miss", 650);
    return;
  }
  r.selected.forEach(i => r.matched.add(i));
  r.selected = [];
  r.pairs[r.player]++;
  r.streak++;
  const points = 100 + Math.min(4, r.streak - 1) * 25;
  r.score += points;
  byId("message").textContent = mode === "versus" ? "Match! Take another turn."
    : (r.streak === 1 ? "Match!" : r.streak + " in a row!") + " +" + points;
  paint();
  if (r.matched.size === 16) finish(true);
  else chime(523, 659, 784);
}

function popup(kind, title, text, action) {
  clearTimeout(nextTick);
  phase = kind;
  byId("badge").src = "art/" + ({ win: "star", loss: "ghost", help: "bot", pause: "saucer" })[kind] + ".png";
  byId("headline").textContent = title;
  byId("summary").textContent = text;
  byId("rules").hidden = kind !== "help";
  byId("accept").textContent = action;
  byId("leave").hidden = !round;
  board.hidden = true;
  modal.showModal();
  byId("accept").focus();
}

function finish(won) {
  const r = round;
  let title = won ? "You won!" : "Time’s up!";
  let summary = r.matched.size / 2 + " pairs · " + r.moves + " moves";
  if (mode === "versus") {
    const [one, two] = r.pairs;
    title = one === two ? "It’s a tie!" : "Player " + (one > two ? 1 : 2) + " wins!";
    summary = "Player 1: " + one + "  ·  Player 2: " + two;
  } else if (won) {
    const bonus = Math.max(0, timeLimit() - Math.ceil(r.elapsed / 1000)) * 5;
    r.score += bonus;
    if (bonus) summary += "\n+" + bonus + " time bonus";
    summary += "\n" + r.score + " points";
    if (r.score > best(r.day)) {
      const value = r.day + "/" + r.score;
      records.set(recordKey(), value);
      save(recordKey(), value);
      updateBest(r.day);
      title = "New best!";
    }
  }
  updateHud(r.elapsed);
  if (won) chime(523, 659, 784, 1047);
  else chime(330, 262, 196);
  popup(won ? "win" : "loss", title, summary, "Play again");
}

function pause(help = false) {
  if (phase === "play" && !advance()) return;
  if (help) popup("help", "How to play", "", round ? "Resume" : "Got it");
  else if (round && phase === "play") popup("pause", "Paused", "The clock is stopped.", "Resume");
}

// Android Back pauses play, dismisses dialogs, or returns control to the OS.
function handleGameBack() {
  if (phase === "menu") return false;
  if (phase === "play") pause();
  else closePopup(phase === "win" || phase === "loss");
  return true;
}

function closePopup(toMenu = false) {
  modal.close();
  board.hidden = false;
  if (toMenu || !round) {
    menu();
    byId("start").focus();
  } else if (phase === "win" || phase === "loss") {
    start();
  } else {
    phase = "play";
    round.origin = performance.now() - round.elapsed;
    tick();
  }
}

for (let i = 0; i < 16; i++) {
  const button = document.createElement("button");
  const image = document.createElement("img");
  image.alt = "";
  image.draggable = false;
  button.append(image);
  button.addEventListener("click", () => flip(i));
  button.addEventListener("keydown", event => {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[event.key];
    if (!offset) return;
    event.preventDefault();
    board.children[(i + offset + 16) % 16].focus();
  });
  board.append(button);
}

function onClick(id, handler) {
  byId(id).addEventListener("click", handler);
}

for (const name of Object.keys(modes)) onClick(name, () => { mode = name; menu(); });
for (const name of Object.keys(levels)) onClick(name, () => { level = name; menu(); });
onClick("deck", () => {
  deck = deck === "pixel" ? "original" : "pixel";
  save("deck", deck);
  menu();
});
onClick("start", start);
onClick("restart", start);
onClick("menu", menu);
onClick("pause", () => pause());
onClick("help", () => pause(true));
onClick("hint", peek);
onClick("accept", () => closePopup());
onClick("leave", () => closePopup(true));
byId("sound").setAttribute("aria-pressed", String(sound));
onClick("sound", () => {
  sound = !sound;
  save("sound", sound ? "on" : "off");
  byId("sound").setAttribute("aria-pressed", String(sound));
  chime(523, 784);
});
modal.addEventListener("cancel", event => {
  event.preventDefault();
  handleGameBack();
});
document.addEventListener("keydown", event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.key.toLowerCase() !== "p") return;
  if (phase === "pause") closePopup();
  else if (phase === "play") pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "play") pause();
});
menu();
