"use strict";

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

const timerEl = document.getElementById("timer");
const statusEl = document.getElementById("status");
const modeBadgeEl = document.getElementById("modeBadge");
const startButton = document.getElementById("startButton");
const pauseButton = document.getElementById("pauseButton");
const resetButton = document.getElementById("resetButton");
const skipButton = document.getElementById("skipButton");
const cycleCountEl = document.getElementById("cycleCount");
const sparkleField = document.getElementById("sparkleField");
const jackpotOverlay = document.getElementById("jackpotOverlay");
const jackpotTitle = document.getElementById("jackpotTitle");
const jackpotMessage = document.getElementById("jackpotMessage");
const jackpotClose = document.getElementById("jackpotClose");
const canvas = document.getElementById("confettiCanvas");
const ctx = canvas.getContext("2d");

let mode = "focus";
let remainingSeconds = FOCUS_SECONDS;
let isRunning = false;
let timerId = null;
let targetEndTime = null;
let completedFocusCycles = Number(localStorage.getItem("dopaminePomodoroCycles") || 0);
let audioContext = null;
let confettiAnimationId = null;
let confettiPieces = [];

cycleCountEl.textContent = String(completedFocusCycles);
createSparkles(78);
render();

startButton.addEventListener("click", () => {
  ensureAudioContext();
  if (!isRunning) startTimer();
});

pauseButton.addEventListener("click", () => {
  if (isRunning) pauseTimer();
  else startTimer();
});

resetButton.addEventListener("click", () => {
  stopInterval();
  remainingSeconds = mode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
  isRunning = false;
  targetEndTime = null;
  statusEl.textContent = mode === "focus"
    ? "開始ボタンを押して集中を始めよう"
    : "休憩を最初からやり直せます";
  render();
});

skipButton.addEventListener("click", () => {
  stopInterval();
  switchMode();
  isRunning = false;
  targetEndTime = null;
  statusEl.textContent = mode === "focus" ? "次の集中を始めよう" : "静かに5分休憩しよう";
  render();
});

jackpotClose.addEventListener("click", () => {
  closeJackpot();
  startTimer();
});

window.addEventListener("resize", resizeCanvas);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && isRunning && targetEndTime) tick();
});

function startTimer() {
  if (isRunning) return;
  isRunning = true;
  targetEndTime = Date.now() + remainingSeconds * 1000;
  statusEl.textContent = mode === "focus" ? "脳を一点に固定中……" : "水分補給・深呼吸・画面から離れる";
  tick();
  timerId = window.setInterval(tick, 250);
  render();
}

function pauseTimer() {
  if (!isRunning) return;
  if (targetEndTime) {
    remainingSeconds = Math.max(0, Math.ceil((targetEndTime - Date.now()) / 1000));
  }
  stopInterval();
  isRunning = false;
  targetEndTime = null;
  statusEl.textContent = "一時停止中。再開ボタンで戻れます";
  render();
}

function tick() {
  if (!isRunning || !targetEndTime) return;

  remainingSeconds = Math.max(0, Math.ceil((targetEndTime - Date.now()) / 1000));
  updateTimerDisplay();
  document.title = `${formatTime(remainingSeconds)}｜${mode === "focus" ? "集中" : "休憩"}`;

  if (remainingSeconds <= 0) finishCurrentMode();
}

function finishCurrentMode() {
  stopInterval();
  isRunning = false;
  targetEndTime = null;

  const completedMode = mode;
  if (completedMode === "focus") {
    completedFocusCycles += 1;
    localStorage.setItem("dopaminePomodoroCycles", String(completedFocusCycles));
    cycleCountEl.textContent = String(completedFocusCycles);
  }

  playJackpotSound(completedMode === "focus");
  openJackpot(completedMode);
  switchMode();
  render();
}

function switchMode() {
  mode = mode === "focus" ? "break" : "focus";
  remainingSeconds = mode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
  document.body.classList.toggle("mode-focus", mode === "focus");
  document.body.classList.toggle("mode-break", mode === "break");
  document.body.classList.remove("is-idle");
}

function render() {
  updateTimerDisplay();
  const focus = mode === "focus";
  modeBadgeEl.textContent = focus ? "集中モード" : "休憩モード";
  pauseButton.disabled = !isRunning && remainingSeconds === (focus ? FOCUS_SECONDS : BREAK_SECONDS);
  pauseButton.textContent = isRunning ? "一時停止" : "再開";
  startButton.disabled = isRunning;

  if (isRunning) {
    startButton.querySelector(".button-kicker").textContent = focus ? "現在進行中" : "休息中";
    startButton.querySelector(".button-main").textContent = focus ? "集中継続！！！！！！！！！！！！" : "いまは静かに休め";
  } else {
    startButton.querySelector(".button-kicker").textContent = focus ? "今すぐ押せ" : "休憩を開始";
    startButton.querySelector(".button-main").textContent = focus
      ? "ここに注目！！！！！！！！！！！！"
      : "5分だけ静かに休む";
  }
}

function updateTimerDisplay() {
  timerEl.textContent = formatTime(remainingSeconds);
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function stopInterval() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function createSparkles(count) {
  const colors = ["#ffffff", "#ffd84d", "#35f3ff", "#ff2bd6"];
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < count; i += 1) {
    const sparkle = document.createElement("span");
    sparkle.className = "sparkle";
    sparkle.style.left = `${Math.random() * 100}%`;
    sparkle.style.top = `${Math.random() * 100}%`;
    sparkle.style.setProperty("--size", `${2 + Math.random() * 4}px`);
    sparkle.style.setProperty("--duration", `${2.2 + Math.random() * 4.8}s`);
    sparkle.style.setProperty("--delay", `${-Math.random() * 6}s`);
    sparkle.style.setProperty("--glow", colors[Math.floor(Math.random() * colors.length)]);
    fragment.appendChild(sparkle);
  }

  sparkleField.appendChild(fragment);
}

function openJackpot(completedMode) {
  const focusCompleted = completedMode === "focus";
  jackpotTitle.textContent = focusCompleted ? "大 当 た り" : "休 憩 終 了";
  jackpotMessage.textContent = focusCompleted
    ? "25分間の集中、完全勝利！ 次は5分休憩です。"
    : "脳のクールダウン完了。次の25分へ突入！";
  jackpotOverlay.classList.add("is-visible");
  jackpotOverlay.setAttribute("aria-hidden", "false");
  jackpotClose.textContent = focusCompleted ? "静かな休憩へ" : "次の集中へ";
  startConfetti(focusCompleted ? 190 : 85);
  jackpotClose.focus();
}

function closeJackpot() {
  jackpotOverlay.classList.remove("is-visible");
  jackpotOverlay.setAttribute("aria-hidden", "true");
  stopConfetti();
}

function ensureAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === "suspended") audioContext.resume();
}

function playJackpotSound(isBigWin) {
  ensureAudioContext();
  if (!audioContext) return;

  const now = audioContext.currentTime;
  const master = audioContext.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + (isBigWin ? 2.6 : 1.5));
  master.connect(audioContext.destination);

  const notes = isBigWin
    ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093]
    : [659.25, 783.99, 1046.5, 783.99];

  notes.forEach((frequency, index) => {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const start = now + index * (isBigWin ? 0.16 : 0.2);
    osc.type = index % 2 === 0 ? "square" : "triangle";
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(index % 2 === 0 ? 0.13 : 0.09, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.3);
  });
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function startConfetti(count) {
  stopConfetti();
  resizeCanvas();
  const colors = ["#ffd84d", "#ff2bd6", "#35f3ff", "#ffffff", "#ff4d64", "#8b5cff"];
  confettiPieces = Array.from({ length: count }, () => ({
    x: Math.random() * window.innerWidth,
    y: -20 - Math.random() * window.innerHeight * 0.8,
    w: 5 + Math.random() * 9,
    h: 8 + Math.random() * 14,
    vx: -2.5 + Math.random() * 5,
    vy: 2.8 + Math.random() * 5.5,
    rotation: Math.random() * Math.PI,
    vr: -0.18 + Math.random() * 0.36,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 220 + Math.random() * 120
  }));
  animateConfetti();
}

function animateConfetti() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  confettiPieces.forEach((piece) => {
    piece.x += piece.vx;
    piece.y += piece.vy;
    piece.vy += 0.018;
    piece.rotation += piece.vr;
    piece.life -= 1;

    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rotation);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    ctx.restore();

    if (piece.y > window.innerHeight + 40 && piece.life > 0) {
      piece.y = -30;
      piece.x = Math.random() * window.innerWidth;
    }
  });

  confettiPieces = confettiPieces.filter((piece) => piece.life > 0);
  if (confettiPieces.length > 0 && jackpotOverlay.classList.contains("is-visible")) {
    confettiAnimationId = requestAnimationFrame(animateConfetti);
  }
}

function stopConfetti() {
  if (confettiAnimationId !== null) {
    cancelAnimationFrame(confettiAnimationId);
    confettiAnimationId = null;
  }
  confettiPieces = [];
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
}
