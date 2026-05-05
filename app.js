const modes = {
  focus: { label: "Focus time", inputId: "focus-minutes", color: "#d84d3d" },
  short: { label: "Short break", inputId: "short-minutes", color: "#2d6d8b" },
  long: { label: "Long break", inputId: "long-minutes", color: "#477a5b" },
};

const state = {
  mode: "focus",
  secondsLeft: 25 * 60,
  totalSeconds: 25 * 60,
  running: false,
  completed: Number(localStorage.getItem("pomodoro.completed") || 0),
  focusRound: Number(localStorage.getItem("pomodoro.round") || 1),
  sound: localStorage.getItem("pomodoro.sound") !== "off",
  timerId: null,
  lastTick: 0,
};

const timeEl = document.querySelector("#time");
const modeLabelEl = document.querySelector("#mode-label");
const startPauseBtn = document.querySelector("#start-pause");
const resetBtn = document.querySelector("#reset");
const skipBtn = document.querySelector("#skip");
const progressRing = document.querySelector("#progress-ring");
const completedCount = document.querySelector("#completed-count");
const roundCount = document.querySelector("#round-count");
const soundToggle = document.querySelector("#sound-toggle");
const taskInput = document.querySelector("#task-input");
const durationInputs = document.querySelectorAll("input[type='number']");
const tabs = document.querySelectorAll(".mode-tab");

taskInput.value = localStorage.getItem("pomodoro.task") || "";

function getMinutes(mode) {
  const input = document.querySelector(`#${modes[mode].inputId}`);
  return Math.max(1, Number(input.value || 1));
}

function getRoundTarget() {
  const input = document.querySelector("#rounds-before-long");
  return Math.max(2, Number(input.value || 4));
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function updateTitle() {
  const status = state.running ? "Running" : "Paused";
  document.title = `${formatTime(state.secondsLeft)} - ${status} Pomodoro`;
}

function render() {
  const elapsed = state.totalSeconds - state.secondsLeft;
  const progress = state.totalSeconds > 0 ? (elapsed / state.totalSeconds) * 360 : 0;
  const activeMode = modes[state.mode];

  timeEl.textContent = formatTime(state.secondsLeft);
  modeLabelEl.textContent = activeMode.label;
  startPauseBtn.textContent = state.running ? "Pause" : "Start";
  completedCount.textContent = state.completed;
  roundCount.textContent = state.focusRound;
  soundToggle.setAttribute("aria-pressed", String(state.sound));
  soundToggle.setAttribute("aria-label", state.sound ? "Sound on" : "Sound off");
  soundToggle.style.opacity = state.sound ? "1" : "0.5";
  progressRing.style.setProperty("--progress", `${progress}deg`);
  progressRing.style.setProperty("--red", activeMode.color);

  tabs.forEach((tab) => {
    const isActive = tab.dataset.mode === state.mode;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });

  updateTitle();
}

function setMode(mode, keepRunning = false) {
  state.mode = mode;
  state.totalSeconds = getMinutes(mode) * 60;
  state.secondsLeft = state.totalSeconds;
  state.running = keepRunning;
  state.lastTick = Date.now();
  render();
}

function persistProgress() {
  localStorage.setItem("pomodoro.completed", String(state.completed));
  localStorage.setItem("pomodoro.round", String(state.focusRound));
}

function playChime() {
  if (!state.sound) return;

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  const context = new AudioContext();
  const gain = context.createGain();
  const first = context.createOscillator();
  const second = context.createOscillator();

  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.2, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55);

  first.frequency.value = 660;
  second.frequency.value = 880;
  first.connect(gain);
  second.connect(gain);
  gain.connect(context.destination);
  first.start();
  second.start(context.currentTime + 0.12);
  first.stop(context.currentTime + 0.42);
  second.stop(context.currentTime + 0.58);
}

function completeCurrentMode(continueRunning = state.running) {
  playChime();

  if (state.mode === "focus") {
    state.completed += 1;
    const roundTarget = getRoundTarget();
    const nextMode = state.focusRound >= roundTarget ? "long" : "short";
    state.focusRound = state.focusRound >= roundTarget ? 1 : state.focusRound + 1;
    persistProgress();
    setMode(nextMode, continueRunning);
    return;
  }

  setMode("focus", continueRunning);
}

function tick() {
  if (!state.running) return;

  const now = Date.now();
  const elapsed = Math.floor((now - state.lastTick) / 1000);

  if (elapsed > 0) {
    state.secondsLeft = Math.max(0, state.secondsLeft - elapsed);
    state.lastTick = now;
    render();
  }

  if (state.secondsLeft <= 0) {
    completeCurrentMode();
  }
}

function start() {
  if (state.running) return;
  state.running = true;
  state.lastTick = Date.now();
  state.timerId = window.setInterval(tick, 250);
  render();
}

function pause() {
  state.running = false;
  window.clearInterval(state.timerId);
  render();
}

startPauseBtn.addEventListener("click", () => {
  if (state.running) {
    pause();
  } else {
    start();
  }
});

resetBtn.addEventListener("click", () => {
  pause();
  setMode(state.mode);
});

skipBtn.addEventListener("click", () => {
  completeCurrentMode(state.running);
});

soundToggle.addEventListener("click", () => {
  state.sound = !state.sound;
  localStorage.setItem("pomodoro.sound", state.sound ? "on" : "off");
  render();
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    pause();
    setMode(tab.dataset.mode);
  });
});

durationInputs.forEach((input) => {
  input.addEventListener("change", () => {
    input.value = Math.min(Number(input.max), Math.max(Number(input.min), Number(input.value || input.min)));
    if (input.id === modes[state.mode].inputId) {
      pause();
      setMode(state.mode);
    }
  });
});

taskInput.addEventListener("input", () => {
  localStorage.setItem("pomodoro.task", taskInput.value);
});

document.addEventListener("keydown", (event) => {
  if (event.target.matches("input, textarea")) return;

  if (event.code === "Space") {
    event.preventDefault();
    startPauseBtn.click();
  }

  if (event.key.toLowerCase() === "r") {
    resetBtn.click();
  }
});

setMode("focus");
