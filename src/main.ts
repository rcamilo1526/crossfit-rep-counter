import './style.css';
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import { createDetector, type Detector } from './core/poseDetector';
import { OneEuroFilter } from './core/oneEuro';
import { RepCounter, type RepEvent } from './core/repCounter';
import { EXERCISES, getExercise, type ExerciseDef } from './core/exercises';
import type { Point3 } from './core/landmarks';
import { AutoDetector, type Track } from './core/autoDetect';
import { SubjectTracker } from './core/subjectTracker';
import { clientToVideo } from './ui/coords';
import { analyze } from './core/analysis';
import { renderSummary } from './ui/summaryView';
import { PRESETS, WodProgress, formatSegments, parseSegments, type WodDef } from './core/wod';
import { WorkoutClock, type ClockEvent, type ClockMode } from './core/workoutClock';
import { beep, setVoiceEnabled, speak } from './ui/audio';
import { formatTime } from './ui/format';

const TARGET_INFERENCE_FPS = 20;
const MIN_FRAME_GAP_MS = 1000 / TARGET_INFERENCE_FPS;
const CLOCK_TICK_MS = 100;
const SKELETON_UP = '#7bd88f';
const SKELETON_DOWN = '#f2c94c';
const SKELETON_OTHER = '#a8a39999';
const SKELETON_JOINT = '#ece8df';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const home = $('home');
const app = $('app');
const homeStart = $<HTMLButtonElement>('home-start');
const homeBtn = $<HTMLButtonElement>('home-btn');
const leaveDialog = $<HTMLDialogElement>('leave-dialog');
const video = $<HTMLVideoElement>('video');
const canvas = $<HTMLCanvasElement>('overlay');
const ctx = canvas.getContext('2d')!;
const stage = $('stage');
const startScreen = $('start-screen');
const startBtn = $<HTMLButtonElement>('start-btn');
const statusEl = $('status');
const hintEl = $('hint');
const countdownEl = $('countdown');
const countEl = $('count');
const countTargetEl = $('count-target');
const phaseEl = $('phase');
const clockEl = $('clock');
const feedbackEl = $('feedback');
const voiceToggle = $<HTMLInputElement>('voice-toggle');
const skeletonToggle = $<HTMLInputElement>('skeleton-toggle');
const multiToggle = $<HTMLInputElement>('multi-toggle');
const picker = $('exercise-picker');
const setupHintEl = $('setup-hint');
const modeSelect = $<HTMLSelectElement>('mode-select');
const minutesField = $('minutes-field');
const minutesInput = $<HTMLInputElement>('minutes-input');
const targetField = $('target-field');
const targetInput = $<HTMLInputElement>('target-input');
const workoutBtn = $<HTMLButtonElement>('workout-btn');
const wodEls = {
  builder: $('wod-builder'),
  preset: $<HTMLSelectElement>('wod-preset'),
  type: $<HTMLSelectElement>('wod-type'),
  roundsField: $('wod-rounds-field'),
  rounds: $<HTMLInputElement>('wod-rounds'),
  minutesLabel: $('wod-minutes-label'),
  minutes: $<HTMLInputElement>('wod-minutes'),
  text: $<HTMLTextAreaElement>('wod-text'),
  error: $('wod-error'),
  status: $('wod-status'),
  round: $('wod-round'),
  current: $('wod-current'),
  next: $('wod-next'),
};
const summaryDialog = $<HTMLDialogElement>('summary');
const summaryEls = {
  tiles: $('summary-tiles'),
  chartTitle: $('chart-title'),
  chart: $('summary-chart'),
  tip: $('chart-tip'),
  table: $<HTMLTableElement>('summary-table'),
  insights: $('summary-insights'),
};
const dbg = {
  metricLabel: $('dbg-metric-label'),
  angle: $('dbg-angle'),
  side: $('dbg-side'),
  fps: $('dbg-fps'),
  ms: $('dbg-ms'),
  backend: $('dbg-backend'),
};

const EXERCISE_KEY = 'rep-counter:exercise';
const MULTI_KEY = 'rep-counter:multi';
const MULTI_MAX_POSES = 4;

const AUTO_ID = 'auto';

const savedExercise = loadSetting(EXERCISE_KEY);
let exercise: ExerciseDef = getExercise(savedExercise);
let counter = new RepCounter(exercise.config);
let angleFilter = new OneEuroFilter(1.0, 0.01);
const clock = new WorkoutClock();
const autoDetector = new AutoDetector();
/** Auto mode: detect the movement first, then count it. */
let autoMode = false;
const tracker = new SubjectTracker();
/** Active WOD (only while a WOD workout is set up/running). */
let wod: WodProgress | null = null;
multiToggle.checked = loadSetting(MULTI_KEY) === '1';

let detector: Detector | null = null;
let detectorLoad: Promise<Detector> | null = null;
let stream: MediaStream | null = null;
let facingMode: 'user' | 'environment' = 'user';
let screen: 'home' | 'training' = 'home';
let paused = true;
let cameraVersion = 0;
let starting: Promise<boolean> | null = null;
let leaveFromBack = false;
let homeNavigationPending = false;
let loopRunning = false;
let frameId = 0;
let lastInferenceAt = 0;
let lastTimestamp = 0;
let fpsWindow: number[] = [];
let inferMsAvg = 0;
let feedbackTimer = 0;
let summaryTimer = 0;
let noPoseHint = 'Step into frame';

// ---------- Camera + model ----------

async function startCamera(version: number): Promise<void> {
  const requestedStream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    audio: false,
  });
  // The permission prompt can outlive the visit to training.
  if (version !== cameraVersion) {
    requestedStream.getTracks().forEach((track) => track.stop());
    return;
  }
  stream = requestedStream;
  video.srcObject = stream;
  await video.play();
  if (version !== cameraVersion) return;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  stage.classList.toggle('mirrored', facingMode === 'user');
}

function stopCamera(): void {
  cameraVersion++;
  starting = null;
  paused = true;
  if (loopRunning) {
    if ('cancelVideoFrameCallback' in video) video.cancelVideoFrameCallback(frameId);
    else cancelAnimationFrame(frameId);
    loopRunning = false;
  }
  stream?.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
  stream = null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  showHint(null);
  tracker.reset();
  angleFilter.reset();
  fpsWindow.length = 0;
  inferMsAvg = 0;
}

async function loadDetector(): Promise<Detector> {
  let numPoses = multiToggle.checked ? MULTI_MAX_POSES : 1;
  let loaded: Detector | null = null;
  try {
    loaded = await createDetector(numPoses);
    while ((numPoses === MULTI_MAX_POSES) !== multiToggle.checked) {
      numPoses = multiToggle.checked ? MULTI_MAX_POSES : 1;
      await loaded.landmarker.setOptions({ numPoses });
    }
    detector = loaded;
    return loaded;
  } catch (err) {
    loaded?.landmarker.close();
    throw err;
  } finally {
    detectorLoad = null;
  }
}

/** Starts camera + model once. Returns false if it failed (error shown on the start screen). */
function ensureStarted(): Promise<boolean> {
  if (screen !== 'training') return Promise.resolve(false);
  if (starting) return starting;
  if (loopRunning) return Promise.resolve(true);
  paused = false;
  const version = ++cameraVersion;
  starting = startTrainingCamera(version);
  return starting;
}

async function startTrainingCamera(version: number): Promise<boolean> {
  startScreen.hidden = false;
  startBtn.hidden = true;
  statusEl.className = 'status';
  statusEl.textContent = 'Camera on…';
  try {
    await startCamera(version);
    if (version !== cameraVersion) return false;
    statusEl.textContent = 'Warming up…';
    const readyDetector = detector ?? await (detectorLoad ??= loadDetector());
    if (version !== cameraVersion) return false;
    dbg.backend.textContent = readyDetector.delegate;
    startScreen.hidden = true;
    if (startScreen.contains(document.activeElement)) homeBtn.focus();
    loopRunning = true;
    scheduleNextFrame();
    return true;
  } catch (err) {
    if (version !== cameraVersion) return false;
    console.error(err);
    stopCamera();
    statusEl.className = 'status error';
    statusEl.textContent =
      err instanceof DOMException && err.name === 'NotAllowedError'
        ? 'No camera access. Allow it, then retry.'
        : `Camera failed: ${err instanceof Error ? err.message : String(err)}`;
    startBtn.hidden = false;
    return false;
  } finally {
    if (version === cameraVersion) starting = null;
  }
}

// ---------- Pose loop ----------

function scheduleNextFrame(): void {
  if ('requestVideoFrameCallback' in video) {
    frameId = video.requestVideoFrameCallback(onFrame);
  } else {
    frameId = requestAnimationFrame(onFrame);
  }
}

function onFrame(): void {
  if (paused) return;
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

  // With several people in view, follow one athlete; otherwise there's only one pose.
  const idx = result.landmarks.length > 1 || multiToggle.checked ? tracker.select(result.landmarks) : 0;
  const image = idx === null ? undefined : result.landmarks[idx];
  const world = idx === null ? undefined : result.worldLandmarks[idx];

  drawSkeletons(result.landmarks, idx);
  noPoseHint = result.landmarks.length ? 'Tap your athlete' : 'Step into frame';

  if (autoMode && !autoDetector.locked) {
    detectMovement(image, world, now);
  } else {
    countMovement(image, world, now);
  }

  renderPhase();
  dbg.ms.textContent = `${inferMsAvg.toFixed(1)} ms`;
}

function countMovement(image: Point3[] | undefined, world: Point3[] | undefined, now: number): void {
  const m = image && world ? exercise.measure(image, world) : { ok: false as const, hint: noPoseHint };
  if (!m.ok) {
    showHint(m.hint);
    counter.update(null, now);
    angleFilter.reset();
    dbg.angle.textContent = '—';
    dbg.side.textContent = '—';
  } else {
    showHint(null);
    const angle = angleFilter.filter(m.value, now);
    handleRepEvent(counter.update(angle, now, m), now);
    dbg.angle.textContent = `${angle.toFixed(0)}°`;
    dbg.side.textContent = m.side;
  }
}

function detectMovement(image: Point3[] | undefined, world: Point3[] | undefined, now: number): void {
  if (!image || !world) {
    showHint(noPoseHint);
    return;
  }
  const leader = autoDetector.leader(now);
  showHint(leader ? `Reading: ${leader.def.name} (${leader.reps}/${autoDetector.repsToLock})` : `Do ${autoDetector.repsToLock} reps`);
  dbg.angle.textContent = '—';
  dbg.side.textContent = '—';
  const locked = autoDetector.update(image, world, now);
  if (locked) adoptDetected(locked, now);
}

/** Switch to the detected movement, keeping its counter, and credit the reps done while detecting. */
function adoptDetected(track: Track, now: number): void {
  exercise = track.def;
  counter = track.counter;
  angleFilter = track.filter;
  showHint(null);
  renderPicker();
  const goAt = clock.isTimed ? clock.startedAt : null;
  let finished: ClockEvent | null = null;
  for (const t of autoDetector.lockedReps(now)) {
    if (goAt !== null && t < goAt) continue;
    finished = clock.addRep(t, exercise.id).finished ?? finished;
  }
  renderCount();
  speak(`${exercise.name}. ${clock.reps.length}`);
  if (finished) handleClockEvent(finished);
}

function trackFps(now: number): void {
  fpsWindow.push(now);
  while (fpsWindow.length && now - fpsWindow[0] > 1000) fpsWindow.shift();
  dbg.fps.textContent = String(fpsWindow.length);
}

// ---------- Reps + clock ----------

function handleRepEvent(event: RepEvent | null, now: number): void {
  if (!event) return;
  if (event.type === 'no-rep') {
    if (!clock.acceptsReps) return;
    clock.addNoRep(now, exercise.id, event.reason);
    showFeedback(event.reason);
    speak('No rep');
    return;
  }
  const { accepted, finished } = clock.addRep(now, exercise.id);
  if (!accepted) return;
  countEl.classList.add('flash');
  setTimeout(() => countEl.classList.remove('flash'), 250);
  if (finished) {
    renderCount();
    handleClockEvent(finished);
    return;
  }
  if (wod) {
    advanceWod(now);
    return;
  }
  renderCount();
  speak(String(clock.reps.length));
}

/** Move the WOD forward by one rep: switch movement, announce what's next, finish when done. */
function advanceWod(now: number): void {
  if (!wod) return;
  const events = wod.addRep(now);
  let announced = false;
  for (const e of events) {
    if (e.type === 'finished') {
      renderWod();
      const fin = clock.complete(now);
      if (fin) handleClockEvent(fin);
      return;
    }
    if (e.type === 'segmentDone') {
      setActiveExercise(getExercise(e.next.exerciseId));
      beep(990, 200);
      const roundDone = events.some((event) => event.type === 'roundDone');
      if (roundDone) speak(`Round ${wod.round}.`);
      speak(wodNextCue(e.next.reps, e.next.exerciseId), !roundDone);
      announced = true;
    }
  }
  if (!announced) speak(String(wod.repsInSegment));
  renderWod();
}

function handleClockEvent(event: ClockEvent): void {
  switch (event.type) {
    case 'countdown':
      countdownEl.hidden = false;
      countdownEl.textContent = String(event.secondsLeft);
      beep(660);
      speak(String(event.secondsLeft));
      break;
    case 'go':
      countdownEl.textContent = 'GO';
      setTimeout(() => (countdownEl.hidden = true), 600);
      beep(1100, 350);
      speak('Go!');
      break;
    case 'finished': {
      countdownEl.hidden = true;
      beep(440, 600);
      const reps = clock.reps.length;
      const time = formatTime(clock.elapsedMs(performance.now()));
      const msg = wod
        ? wodFinishMessage(event.reason, time)
        : event.reason === 'target'
          ? `Done. ${reps} reps, ${time}`
          : event.reason === 'stopped'
            ? `Stopped. ${reps} reps, ${time}`
            : `Time! ${reps} reps`;
      showFeedback(msg, 6000);
      speak(msg);
      clearTimeout(summaryTimer);
      summaryTimer = window.setTimeout(openSummary, 1500);
      break;
    }
  }
  renderWorkoutControls();
}

setInterval(() => {
  if (screen !== 'training') return;
  const now = performance.now();
  for (const e of clock.tick(now)) handleClockEvent(e);
  renderClock(now);
}, CLOCK_TICK_MS);

function workoutActive(): boolean {
  return clock.status === 'countdown' || clock.status === 'running';
}

function stopWorkout(): void {
  const event = clock.stop(performance.now());
  if (event) handleClockEvent(event);
}

function wodFinishMessage(reason: string, time: string): string {
  const w = wod!;
  if (reason === 'target') return `${w.def.name} done. ${time}`;
  const score = w.roundsPlusReps() ?? '';
  if (reason === 'stopped') return `Stopped. ${score || time}`;
  return `Time! ${score}`;
}

function readClockMode(): ClockMode {
  const minutes = Math.max(0.25, Number(minutesInput.value) || 1);
  const target = Math.max(1, Math.round(Number(targetInput.value) || 1));
  switch (modeSelect.value) {
    case 'wod': {
      const wodMs = Math.max(1, Number(wodEls.minutes.value) || 1) * 60_000;
      return wodEls.type.value === 'amrap' ? { kind: 'amrap', durationMs: wodMs } : { kind: 'forTime', capMs: wodMs };
    }
    case 'amrap':
      return { kind: 'amrap', durationMs: minutes * 60_000 };
    case 'forTime':
      return { kind: 'forTime', targetReps: target };
    default:
      return { kind: 'free' };
  }
}

function openSummary(): void {
  if (screen !== 'training' || leaveDialog.open) return;
  const now = performance.now();
  const startAt = clock.startedAt ?? now;
  const a = analyze(clock.reps, clock.noReps, startAt, startAt + clock.elapsedMs(now), (id) => getExercise(id).name);
  if (wod) a.insights.unshift(...wodInsights(wod, startAt, now));
  renderSummary(a, summaryEls, (id) => getExercise(id).name);
  if (!summaryDialog.open) summaryDialog.showModal();
}

function wodInsights(w: WodProgress, startAt: number, now: number): string[] {
  const out: string[] = [];
  const time = formatTime(clock.elapsedMs(now));
  const score = w.roundsPlusReps();
  out.push(`${w.def.name}: ${score === null ? `finished in ${time}` : score}.`);
  if (w.roundTimes.length) {
    const splits = w.roundTimes.map((t, i) => formatTime(t - (i === 0 ? startAt : w.roundTimes[i - 1])));
    out.push(`Round splits: ${splits.join(', ')}.`);
  }
  return out;
}

function resetAll(): void {
  wod = null;
  renderWod();
  if (autoMode) {
    autoDetector.reset();
    renderPicker();
  }
  counter.reset();
  angleFilter.reset();
  clock.setMode(readClockMode());
  countdownEl.hidden = true;
  feedbackEl.textContent = '';
  renderCount();
  renderPhase();
  renderWorkoutControls();
  renderClock(performance.now());
}

// ---------- Rendering ----------

function drawSkeletons(poses: Point3[][], trackedIdx: number | null): void {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!skeletonToggle.checked) return;
  poses.forEach((lm, i) => {
    if (i !== trackedIdx) drawSkeleton(lm, SKELETON_OTHER, 2, false);
  });
  if (trackedIdx !== null && poses[trackedIdx]) {
    drawSkeleton(poses[trackedIdx], counter.phase === 'down' ? SKELETON_DOWN : SKELETON_UP, 4, true);
  }
}

function drawSkeleton(landmarks: Point3[], color: string, lineWidth: number, joints: boolean): void {
  const w = canvas.width;
  const h = canvas.height;

  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (const { start, end } of PoseLandmarker.POSE_CONNECTIONS) {
    const a = landmarks[start];
    const b = landmarks[end];
    if ((a.visibility ?? 1) < 0.5 || (b.visibility ?? 1) < 0.5) continue;
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
  }
  ctx.stroke();
  if (!joints) return;

  ctx.fillStyle = SKELETON_JOINT;
  for (const p of landmarks) {
    if ((p.visibility ?? 1) < 0.5) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderCount(): void {
  countTargetEl.hidden = !wod;
  if (wod) {
    countEl.textContent = String(wod.repsInSegment);
    countTargetEl.textContent = `/ ${wod.current.reps}`;
  } else {
    countEl.textContent = String(clock.reps.length);
  }
}

function wodNextCue(reps: number, exerciseId: string): string {
  return `Next: ${reps} ${getExercise(exerciseId).name}`;
}

function renderWod(): void {
  wodEls.status.hidden = !wod;
  wodEls.next.hidden = !wod;
  renderCount();
  if (!wod) return;
  const d = wod.def;
  wodEls.round.textContent = `${d.name.toUpperCase()} · ROUND ${wod.round}${d.type === 'forTime' ? ` / ${d.rounds}` : ''}`;
  wodEls.current.textContent = wod.finished ? 'Finished' : getExercise(wod.current.exerciseId).name;
  const next = wod.finished ? null : wod.upNext;
  wodEls.next.textContent = next ? wodNextCue(next.reps, next.exerciseId) : wod.finished ? '' : 'Last one';
}

function renderPhase(): void {
  if (autoMode && !autoDetector.locked) {
    phaseEl.textContent = 'READING…';
    phaseEl.className = 'phase';
    return;
  }
  const labels = { waiting: exercise.startLabel, up: 'UP', down: 'DOWN' };
  phaseEl.textContent = labels[counter.phase];
  phaseEl.className = `phase ${counter.phase}`;
}

function renderClock(now: number): void {
  clockEl.hidden = !clock.isTimed;
  if (!clock.isTimed) return;
  clockEl.textContent = formatTime(clock.displayMs(now));
  clockEl.className = `clock ${clock.status}`;
}

function renderWorkoutControls(): void {
  const mode = modeSelect.value;
  minutesField.hidden = mode !== 'amrap';
  targetField.hidden = mode !== 'forTime';
  workoutBtn.hidden = mode === 'free';
  wodEls.builder.hidden = mode !== 'wod';
  const amrap = wodEls.type.value === 'amrap';
  wodEls.roundsField.hidden = amrap;
  wodEls.minutesLabel.textContent = amrap ? 'Duration (min)' : 'Cap (min)';
  const active = workoutActive();
  for (const el of [wodEls.preset, wodEls.type, wodEls.rounds, wodEls.minutes, wodEls.text]) el.disabled = active;
  for (const btn of picker.querySelectorAll('button')) btn.disabled = active && wod !== null;
  workoutBtn.textContent = active ? 'Stop' : clock.status === 'finished' ? 'Go again' : 'Start the clock';
  workoutBtn.classList.toggle('stop', active);
  modeSelect.disabled = active;
  minutesInput.disabled = active;
  targetInput.disabled = active;
}

function showHint(text: string | null): void {
  hintEl.hidden = !text;
  if (text) hintEl.textContent = text;
}

function showFeedback(text: string, ms = 1500): void {
  feedbackEl.textContent = text;
  clearTimeout(feedbackTimer);
  feedbackTimer = window.setTimeout(() => (feedbackEl.textContent = ''), ms);
}

// ---------- Screens ----------

function showHome(): void {
  screen = 'home';
  clearTimeout(summaryTimer);
  summaryDialog.close();
  app.hidden = true;
  home.hidden = false;
  window.scrollTo(0, 0);
  homeStart.focus({ preventScroll: true });
}

function showTraining(): void {
  screen = 'training';
  home.hidden = true;
  app.hidden = false;
  window.scrollTo(0, 0);
  homeBtn.focus({ preventScroll: true });
}

function leaveTraining(): void {
  stopCamera();
  counter.reset();
  if (!autoDetector.locked) autoDetector.reset();
  renderPhase();
  showHome();
}

function backToHome(): void {
  if (homeNavigationPending) return;
  homeNavigationPending = true;
  history.back();
}

function requestHome(fromBack = false): void {
  if (screen !== 'training') return;
  if (!workoutActive()) {
    if (fromBack) leaveTraining();
    else backToHome();
    return;
  }
  leaveFromBack ||= fromBack;
  summaryDialog.close();
  if (!leaveDialog.open) leaveDialog.showModal();
}

function cancelLeave(): void {
  if (leaveFromBack) history.pushState({ screen: 'training' }, '');
  leaveFromBack = false;
  leaveDialog.close();
}

history.replaceState({ screen: 'home' }, '');
window.addEventListener('popstate', (event) => {
  homeNavigationPending = false;
  if (event.state?.screen === 'training') {
    if (screen === 'home') backToHome();
    else leaveFromBack = false;
    return;
  }
  requestHome(true);
});

homeStart.addEventListener('click', async () => {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    $('home-unsupported').hidden = false;
    return;
  }
  showTraining();
  history.pushState({ screen: 'training' }, '');
  if (await ensureStarted()) speak('Ready');
});

homeBtn.addEventListener('click', () => requestHome());
$('overlay-home').addEventListener('click', () => requestHome());
$('leave-cancel').addEventListener('click', cancelLeave);
leaveDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  cancelLeave();
});
$('leave-confirm').addEventListener('click', () => {
  leaveDialog.close();
  stopWorkout();
  if (leaveFromBack) leaveTraining();
  else backToHome();
  leaveFromBack = false;
});

// ---------- Wiring ----------

startBtn.addEventListener('click', async () => {
  if (await ensureStarted()) speak('Ready');
});

$('reset-btn').addEventListener('click', resetAll);
$('summary-btn').addEventListener('click', openSummary);
$('summary-close').addEventListener('click', () => summaryDialog.close());

$('flip-btn').addEventListener('click', async () => {
  if (starting) return;
  facingMode = facingMode === 'user' ? 'environment' : 'user';
  if (!stream) return;
  stopCamera();
  await ensureStarted();
});

voiceToggle.addEventListener('change', () => setVoiceEnabled(voiceToggle.checked));

multiToggle.addEventListener('change', async () => {
  saveSetting(MULTI_KEY, multiToggle.checked ? '1' : '0');
  tracker.reset();
  await detector?.landmarker.setOptions({ numPoses: multiToggle.checked ? MULTI_MAX_POSES : 1 });
  showFeedback(multiToggle.checked ? 'Tap your athlete' : 'Single person mode', 3000);
});

// Tap a person on the video to follow them.
stage.addEventListener('click', (e) => {
  if (!stream || !multiToggle.checked) return;
  const p = clientToVideo(e.clientX, e.clientY, canvas.getBoundingClientRect(), video.videoWidth, video.videoHeight, stage.classList.contains('mirrored'));
  if (!p) return;
  tracker.pickAt(p.x, p.y);
  angleFilter.reset();
  showFeedback('Following this athlete', 1500);
});

modeSelect.addEventListener('change', resetAll);
minutesInput.addEventListener('change', resetAll);
targetInput.addEventListener('change', resetAll);

workoutBtn.addEventListener('click', async () => {
  if (workoutActive()) {
    stopWorkout();
    return;
  }
  if (starting) return;
  let def: WodDef | null = null;
  if (modeSelect.value === 'wod') {
    const parsed = readWodDef();
    wodEls.error.textContent = parsed.errors.join('\n');
    if (!parsed.def) return;
    def = parsed.def;
  }
  if (!(await ensureStarted())) return;
  resetAll();
  if (def) {
    wod = new WodProgress(def);
    setActiveExercise(getExercise(wod.current.exerciseId));
    renderWod();
  }
  clock.start(performance.now());
  renderWorkoutControls();
});

// ---------- WOD builder ----------

function readWodDef(): { def: WodDef | null; errors: string[] } {
  const { segments, errors } = parseSegments(wodEls.text.value);
  if (errors.length) return { def: null, errors };
  const preset = PRESETS[Number(wodEls.preset.value)];
  return {
    def: {
      name: preset?.name ?? 'WOD',
      type: wodEls.type.value === 'amrap' ? 'amrap' : 'forTime',
      rounds: Math.max(1, Math.round(Number(wodEls.rounds.value) || 1)),
      minutes: Math.max(1, Number(wodEls.minutes.value) || 1),
      segments,
    },
    errors: [],
  };
}

function loadPreset(p: WodDef): void {
  wodEls.type.value = p.type;
  wodEls.rounds.value = String(p.rounds);
  wodEls.minutes.value = String(p.minutes);
  wodEls.text.value = formatSegments(p.segments, (id) => getExercise(id).name);
  wodEls.error.textContent = '';
}

wodEls.preset.append(new Option('Custom', ''));
PRESETS.forEach((p, i) => {
  const desc = p.type === 'amrap' ? `AMRAP ${p.minutes}` : `${p.rounds} rounds for time`;
  wodEls.preset.append(new Option(`${p.name} (${desc})`, String(i)));
});
wodEls.preset.value = '1';
loadPreset(PRESETS[1]);

wodEls.preset.addEventListener('change', () => {
  const p = PRESETS[Number(wodEls.preset.value)];
  if (wodEls.preset.value !== '' && p) loadPreset(p);
  resetAll();
});
for (const el of [wodEls.type, wodEls.rounds, wodEls.minutes, wodEls.text]) {
  el.addEventListener('input', () => {
    wodEls.preset.value = '';
    wodEls.error.textContent = '';
  });
  el.addEventListener('change', resetAll);
}

// ---------- Exercise picker ----------

/** Switch the counted movement without touching the workout log (used by WODs and the picker). */
function setActiveExercise(next: ExerciseDef): void {
  autoMode = false;
  exercise = next;
  counter = new RepCounter(exercise.config);
  angleFilter = new OneEuroFilter(1.0, 0.01);
  autoDetector.reset();
  renderPicker();
  renderPhase();
}

function selectExercise(next: ExerciseDef | typeof AUTO_ID): void {
  if (next === AUTO_ID) {
    autoMode = true;
    autoDetector.reset();
    renderPicker();
  } else {
    setActiveExercise(next);
  }
  saveSetting(EXERCISE_KEY, autoMode ? AUTO_ID : exercise.id);
  // Mid-workout switches keep the log; otherwise start fresh.
  if (clock.status !== 'running' && clock.status !== 'countdown') resetAll();
  renderPhase();
}

function renderPicker(): void {
  const detected = autoMode && autoDetector.locked ? exercise : null;
  for (const btn of picker.querySelectorAll('button')) {
    const isAuto = btn.dataset.id === AUTO_ID;
    btn.setAttribute('aria-checked', String(autoMode ? isAuto : btn.dataset.id === exercise.id));
    if (isAuto) btn.textContent = detected ? `Auto: ${detected.name}` : 'Auto';
  }
  setupHintEl.textContent = autoMode && !detected
    ? 'Just move. 2 reps and it locks in. Whole body in frame.'
    : exercise.setupHint;
  dbg.metricLabel.textContent = autoMode && !detected ? 'Metric' : exercise.metricLabel;
}

for (const ex of [AUTO_ID, ...EXERCISES] as const) {
  const id = ex === AUTO_ID ? AUTO_ID : ex.id;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.role = 'radio';
  btn.dataset.id = id;
  btn.textContent = ex === AUTO_ID ? 'Auto' : ex.name;
  if (ex === AUTO_ID) btn.classList.add('auto');
  btn.addEventListener('click', () => {
    if (ex === AUTO_ID ? autoMode : !autoMode && ex.id === exercise.id) return;
    selectExercise(ex);
    if (startScreen.hidden) speak(ex === AUTO_ID ? 'Auto' : ex.name);
  });
  picker.append(btn);
}
selectExercise(savedExercise === AUTO_ID ? AUTO_ID : exercise);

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
