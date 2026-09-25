import './style.css';
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import { createDetector, type Detector } from './core/poseDetector';
import { OneEuroFilter } from './core/oneEuro';
import { RepCounter, type RepEvent } from './core/repCounter';
import { EXERCISES, getExercise, type ExerciseDef } from './core/exercises';

const TARGET_INFERENCE_FPS = 20;
const MIN_FRAME_GAP_MS = 1000 / TARGET_INFERENCE_FPS;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const video = $<HTMLVideoElement>('video');
const canvas = $<HTMLCanvasElement>('overlay');
const ctx = canvas.getContext('2d')!;
const stage = $('stage');
const startScreen = $('start-screen');
const statusEl = $('status');
const hintEl = $('hint');
const countEl = $('count');
const phaseEl = $('phase');
const feedbackEl = $('feedback');
const voiceToggle = $<HTMLInputElement>('voice-toggle');
const skeletonToggle = $<HTMLInputElement>('skeleton-toggle');
const picker = $('exercise-picker');
const setupHintEl = $('setup-hint');
const dbg = {
  metricLabel: $('dbg-metric-label'),
  angle: $('dbg-angle'),
  side: $('dbg-side'),
  fps: $('dbg-fps'),
  ms: $('dbg-ms'),
  backend: $('dbg-backend'),
};

const EXERCISE_KEY = 'rep-counter:exercise';

let exercise: ExerciseDef = getExercise(loadSetting(EXERCISE_KEY));
let counter = new RepCounter(exercise.config);
const angleFilter = new OneEuroFilter(1.0, 0.01);

let detector: Detector | null = null;
let stream: MediaStream | null = null;
let facingMode: 'user' | 'environment' = 'user';
let lastInferenceAt = 0;
let lastTimestamp = 0;
let fpsWindow: number[] = [];
let inferMsAvg = 0;
let feedbackTimer = 0;

// ---------- Camera ----------

async function startCamera(): Promise<void> {
  stream?.getTracks().forEach((t) => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  stage.classList.toggle('mirrored', facingMode === 'user');
}

// ---------- Main loop ----------

function scheduleNextFrame(): void {
  if ('requestVideoFrameCallback' in video) {
    video.requestVideoFrameCallback(() => onFrame());
  } else {
    requestAnimationFrame(() => onFrame());
  }
}

function onFrame(): void {
  const now = performance.now();
  if (detector && !document.hidden && video.readyState >= 2 && now - lastInferenceAt >= MIN_FRAME_GAP_MS) {
    lastInferenceAt = now;
    processFrame(now);
  }
  scheduleNextFrame();
}

function processFrame(now: number): void {
  // detectForVideo requires strictly increasing timestamps.
  const ts = Math.max(now, lastTimestamp + 1);
  lastTimestamp = ts;

  const t0 = performance.now();
  const result = detector!.landmarker.detectForVideo(video, ts);
  const inferMs = performance.now() - t0;
  inferMsAvg = inferMsAvg ? inferMsAvg * 0.9 + inferMs * 0.1 : inferMs;
  trackFps(now);

  const image = result.landmarks[0];
  const world = result.worldLandmarks[0];

  drawSkeleton(image);

  const m = image && world ? exercise.measure(image, world) : { ok: false as const, hint: 'No person detected' };
  if (!m.ok) {
    showHint(m.hint);
    counter.update(null, now);
    angleFilter.reset();
    dbg.angle.textContent = '—';
    dbg.side.textContent = '—';
  } else {
    showHint(null);
    const angle = angleFilter.filter(m.value, now);
    handleEvent(counter.update(angle, now));
    dbg.angle.textContent = `${angle.toFixed(0)}°`;
    dbg.side.textContent = m.side;
  }

  renderPhase();
  dbg.ms.textContent = `${inferMsAvg.toFixed(1)} ms`;
}

function trackFps(now: number): void {
  fpsWindow.push(now);
  while (fpsWindow.length && now - fpsWindow[0] > 1000) fpsWindow.shift();
  dbg.fps.textContent = String(fpsWindow.length);
}

// ---------- Rendering ----------

function drawSkeleton(landmarks: { x: number; y: number; visibility?: number }[] | undefined): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!landmarks || !skeletonToggle.checked) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.lineWidth = 4;
  ctx.strokeStyle = counter.phase === 'down' ? '#ffb020' : '#3ddc84';
  ctx.beginPath();
  for (const { start, end } of PoseLandmarker.POSE_CONNECTIONS) {
    const a = landmarks[start];
    const b = landmarks[end];
    if ((a.visibility ?? 1) < 0.5 || (b.visibility ?? 1) < 0.5) continue;
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
  }
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (const p of landmarks) {
    if ((p.visibility ?? 1) < 0.5) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderPhase(): void {
  const labels = { waiting: exercise.startLabel, up: 'UP', down: 'DOWN' };
  phaseEl.textContent = labels[counter.phase];
  phaseEl.className = `phase ${counter.phase}`;
}

function showHint(text: string | null): void {
  hintEl.hidden = !text;
  if (text) hintEl.textContent = text;
}

function showFeedback(text: string): void {
  feedbackEl.textContent = text;
  clearTimeout(feedbackTimer);
  feedbackTimer = window.setTimeout(() => (feedbackEl.textContent = ''), 1500);
}

function handleEvent(event: RepEvent | null): void {
  if (!event) return;
  if (event.type === 'rep') {
    countEl.textContent = String(event.count);
    countEl.classList.add('flash');
    setTimeout(() => countEl.classList.remove('flash'), 250);
    speak(String(event.count));
  } else {
    showFeedback(event.reason);
    speak('No rep');
  }
}

function speak(text: string): void {
  if (!voiceToggle.checked || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.2;
  speechSynthesis.speak(u);
}

// ---------- Wiring ----------

$('start-btn').addEventListener('click', async () => {
  const btn = $<HTMLButtonElement>('start-btn');
  btn.disabled = true;
  statusEl.className = 'status';
  try {
    statusEl.textContent = 'Starting camera…';
    await startCamera();
    statusEl.textContent = 'Loading pose model…';
    detector ??= await createDetector();
    dbg.backend.textContent = detector.delegate;
    startScreen.hidden = true;
    speak('Ready');
    scheduleNextFrame();
  } catch (err) {
    console.error(err);
    statusEl.className = 'status error';
    statusEl.textContent =
      err instanceof DOMException && err.name === 'NotAllowedError'
        ? 'Camera permission denied. Allow camera access and try again.'
        : `Could not start: ${(err as Error).message}`;
    btn.disabled = false;
  }
});

function resetCount(): void {
  counter.reset();
  angleFilter.reset();
  countEl.textContent = '0';
  feedbackEl.textContent = '';
  renderPhase();
}

$('reset-btn').addEventListener('click', resetCount);

// ---------- Exercise picker ----------

function selectExercise(next: ExerciseDef): void {
  exercise = next;
  counter = new RepCounter(exercise.config);
  saveSetting(EXERCISE_KEY, exercise.id);
  for (const btn of picker.querySelectorAll('button')) {
    btn.setAttribute('aria-checked', String(btn.dataset.id === exercise.id));
  }
  setupHintEl.textContent = exercise.setupHint;
  dbg.metricLabel.textContent = exercise.metricLabel;
  resetCount();
}

for (const ex of EXERCISES) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.role = 'radio';
  btn.dataset.id = ex.id;
  btn.textContent = ex.name;
  btn.addEventListener('click', () => {
    if (ex.id === exercise.id) return;
    selectExercise(ex);
    if (startScreen.hidden) speak(ex.name);
  });
  picker.append(btn);
}
selectExercise(exercise);

// Browser storage can be unavailable (private mode, blocked site data); the app works without it.
function loadSetting(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveSetting(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

$('flip-btn').addEventListener('click', async () => {
  facingMode = facingMode === 'user' ? 'environment' : 'user';
  if (stream) await startCamera();
});
