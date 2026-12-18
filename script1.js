"use strict";

const faces = [
  "Oggy", "Shinchan", "doramon", "lion", "minion", "jerry", "tom", "tweet",
];
const board = document.getElementById("board");
const result = document.getElementById("result");
const timer = document.getElementById("timer");
const message = document.getElementById("message");

let countdown;
let hidePair;

function stopTimers() {
  clearTimeout(countdown);
  clearTimeout(hidePair);
}

function startGame(seconds) {
  stopTimers();
  board.replaceChildren();
  result.textContent = "0";
  message.textContent = "Find all eight pairs.";
  const deadline = performance.now() + seconds * 1000;
  let score = 0;
  let first = null;
  let locked = false;

  function timeExpired() {
    if (performance.now() < deadline) return false;
    stopTimers();
    locked = true;
    board.replaceChildren();
    timer.textContent = "0s";
    message.textContent = "Time’s up! Choose a level to try again.";
    return true;
  }

  function tick() {
    if (timeExpired()) return;
    const remaining = deadline - performance.now();
    timer.textContent = Math.ceil(remaining / 1000) + "s";
    countdown = setTimeout(tick, remaining % 1000 || 1000);
  }

  function cover(card) {
    card.image.src = "peru.jpg";
    card.image.alt = "Hidden card " + card.number;
    card.button.disabled = false;
  }

  function flip(card) {
    if (locked || card.button.disabled || timeExpired()) return;
    card.button.disabled = true;
    card.image.src = card.face + ".jpg";
    card.image.alt = card.face;
    if (!first) {
      first = card;
      message.textContent = "Choose another card.";
      return;
    }

    const previous = first;
    first = null;
    if (previous.face !== card.face) {
      locked = true;
      message.textContent = "Try again.";
      hidePair = setTimeout(() => {
        if (timeExpired()) return;
        cover(previous);
        cover(card);
        locked = false;
      }, 650);
      return;
    }

    score++;
    result.textContent = String(score);
    message.textContent = "Match found!";
    if (score === faces.length) {
      locked = true;
      stopTimers();
      message.textContent = "You won! Choose a level to play again.";
    }
  }

  const deck = [...faces, ...faces];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  deck.forEach((face, index) => {
    const button = document.createElement("button");
    const image = document.createElement("img");
    const card = { button, image, face, number: index + 1 };
    button.type = "button";
    cover(card);
    button.append(image);
    button.addEventListener("click", () => flip(card));
    board.append(button);
  });
  tick();
}

for (const [level, seconds] of Object.entries({ easy: 70, medium: 50, hard: 40 })) {
  document.getElementById(level).addEventListener("click", () => startGame(seconds));
}
