/**
 * VoiceProfile — lightweight speaker verification using spectral features.
 * No ML library needed. Stores a voice fingerprint in localStorage.
 */

export interface VoiceProfile {
  spectralCentroid: number[];   // average per-sample
  spectralRolloff:  number[];
  zeroCrossRate:    number[];
  mfccLike:         number[][];  // 13 simplified cepstral bins
  sampleCount:      number;
  createdAt:        number;
}

const STORAGE_KEY = 'jarvis_voice_profile';
const FFT_SIZE    = 2048;
const NUM_BINS    = 13;

// ─── Storage ──────────────────────────────────────────────────────────────────
export function loadProfile(): VoiceProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function saveProfile(p: VoiceProfile) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
}

export function clearProfile() {
  localStorage.removeItem(STORAGE_KEY);
}

// ─── Feature extraction (normalized 0-1 magnitude input) ─────────────────────
function extractFeaturesNorm(mag: Float32Array, sampleRate: number) {
  const N    = mag.length;
  const nyq  = sampleRate / 2;
  const binHz = nyq / N;

  let totalMag = 0;
  for (let i = 0; i < N; i++) totalMag += mag[i];
  if (totalMag === 0) totalMag = 1;

  let centroid = 0;
  for (let i = 0; i < N; i++) centroid += (i * binHz * mag[i]);
  centroid /= totalMag;

  let cumMag = 0, rolloff = 0;
  const threshold = 0.85 * totalMag;
  for (let i = 0; i < N; i++) {
    cumMag += mag[i];
    if (cumMag >= threshold) { rolloff = i * binHz; break; }
  }

  const voiceStart = Math.floor(80 / binHz);
  const voiceEnd   = Math.min(N - 1, Math.ceil(4000 / binHz));
  let voiceEnergy  = 0;
  for (let i = voiceStart; i <= voiceEnd; i++) voiceEnergy += mag[i];
  const zcr = voiceEnergy / totalMag;

  const mfcc = new Array(NUM_BINS).fill(0);
  const logMin = Math.log(80);
  const logMax = Math.log(Math.min(nyq, 8000));
  for (let b = 0; b < NUM_BINS; b++) {
    const fLow  = Math.exp(logMin + (b / NUM_BINS) * (logMax - logMin));
    const fHigh = Math.exp(logMin + ((b + 1) / NUM_BINS) * (logMax - logMin));
    const iLow  = Math.max(0, Math.floor(fLow / binHz));
    const iHigh = Math.min(N - 1, Math.ceil(fHigh / binHz));
    let energy  = 0;
    for (let i = iLow; i <= iHigh; i++) energy += mag[i];
    mfcc[b] = Math.log(energy / (iHigh - iLow + 1) + 1e-6);
  }

  return { centroid, rolloff, zcr, mfcc };
}

// ─── Feature extraction (dB input — kept for backward compat) ─────────────────
function extractFeatures(fftData: Float32Array, sampleRate: number) {
  const N    = fftData.length;
  const nyq  = sampleRate / 2;
  const binHz = nyq / N;

  // Convert dB FFT to linear magnitude
  const mag = new Float32Array(N);
  let totalMag = 0;
  for (let i = 0; i < N; i++) {
    mag[i] = Math.pow(10, fftData[i] / 20);
    totalMag += mag[i];
  }
  if (totalMag === 0) totalMag = 1;

  // Spectral centroid (weighted mean frequency)
  let centroid = 0;
  for (let i = 0; i < N; i++) centroid += (i * binHz * mag[i]);
  centroid /= totalMag;

  // Spectral rolloff (frequency below which 85% energy is contained)
  let cumMag = 0, rolloff = 0;
  const threshold = 0.85 * totalMag;
  for (let i = 0; i < N; i++) {
    cumMag += mag[i];
    if (cumMag >= threshold) { rolloff = i * binHz; break; }
  }

  // Zero crossing rate on time domain — approximate from FFT phase (skip: use energy spread)
  // Instead use energy in voice frequency bands (80–4000 Hz)
  const voiceStart = Math.floor(80 / binHz);
  const voiceEnd   = Math.min(N - 1, Math.ceil(4000 / binHz));
  let voiceEnergy  = 0;
  for (let i = voiceStart; i <= voiceEnd; i++) voiceEnergy += mag[i];
  const zcr = voiceEnergy / totalMag; // proxy for voice activity ratio

  // 13 log-spaced spectral bins (simplified MFCC without DCT)
  const mfcc = new Array(NUM_BINS).fill(0);
  const logMin = Math.log(80);
  const logMax = Math.log(Math.min(nyq, 8000));
  for (let b = 0; b < NUM_BINS; b++) {
    const fLow  = Math.exp(logMin + (b / NUM_BINS) * (logMax - logMin));
    const fHigh = Math.exp(logMin + ((b + 1) / NUM_BINS) * (logMax - logMin));
    const iLow  = Math.max(0, Math.floor(fLow / binHz));
    const iHigh = Math.min(N - 1, Math.ceil(fHigh / binHz));
    let energy  = 0;
    for (let i = iLow; i <= iHigh; i++) energy += mag[i];
    mfcc[b] = Math.log(energy / (iHigh - iLow + 1) + 1e-6);
  }

  return { centroid, rolloff, zcr, mfcc };
}

// ─── Record a single 2-second sample and return features ─────────────────────
// onLevel(0-1): called ~10x/sec so the UI can show a live meter from the SAME stream
// Throws a human-readable string on failure.
export async function recordSample(
  deviceId?: string,
  onLevel?: (level: number) => void,
): Promise<{
  centroid: number; rolloff: number; zcr: number; mfcc: number[];
}> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Your browser does not support microphone access. Use Chrome or Edge.');
  }

  // Start with the simplest possible constraint — if that fails, nothing will work
  const constraints: MediaStreamConstraints = { audio: true, video: false };

  let stream: MediaStream;
  let rafId = 0;

  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err: any) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      throw new Error('Microphone permission denied. Click the 🔒 in the address bar → allow Microphone → refresh.');
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      throw new Error('No microphone found. Plug in your mic and try again.');
    }
    throw new Error(`Mic error: ${err.name} — ${err.message}`);
  }

  try {
    const ctx = new AudioContext();
    // Chrome often starts AudioContext suspended — must resume before reading
    if (ctx.state === 'suspended') await ctx.resume();

    const source = ctx.createMediaStreamSource(stream);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = 0.3;
    source.connect(analyser);

    const timeAnalyser = ctx.createAnalyser();
    timeAnalyser.fftSize = 256;
    source.connect(timeAnalyser);

    // Drive the level meter via rAF
    if (onLevel) {
      const timeBuf = new Float32Array(timeAnalyser.fftSize);
      function levelLoop() {
        rafId = requestAnimationFrame(levelLoop);
        timeAnalyser.getFloatTimeDomainData(timeBuf);
        let sum = 0;
        for (const v of timeBuf) sum += v * v;
        onLevel!(Math.min(1, Math.sqrt(sum / timeBuf.length) * 6));
      }
      levelLoop();
    }

    // Wait for AudioContext to warm up — first ~200ms often returns silence
    await new Promise(r => setTimeout(r, 250));

    // Use BYTE frequency data (0-255) — never returns -Infinity unlike float data
    const snapshots: Uint8Array[] = [];
    await new Promise<void>(resolve => {
      let elapsed = 0;
      const interval = setInterval(() => {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        snapshots.push(new Uint8Array(data));
        elapsed += 200;
        if (elapsed >= 2000) { clearInterval(interval); resolve(); }
      }, 200);
    });

    cancelAnimationFrame(rafId);
    if (onLevel) onLevel(0);
    const sampleRate = ctx.sampleRate;
    await ctx.close();
    stream.getTracks().forEach(t => t.stop());

    // Convert byte snapshots to float for feature extraction (0-255 → 0.0-1.0)
    let centSum = 0, rollSum = 0, zcrSum = 0;
    const mfccSum = new Array(NUM_BINS).fill(0);

    for (const snap of snapshots) {
      // Convert Uint8Array to Float32Array normalized to 0-1
      const floatSnap = new Float32Array(snap.length);
      for (let i = 0; i < snap.length; i++) floatSnap[i] = snap[i] / 255;
      const { centroid, rolloff, zcr, mfcc } = extractFeaturesNorm(floatSnap, sampleRate);
      centSum += centroid; rollSum += rolloff; zcrSum += zcr;
      for (let i = 0; i < NUM_BINS; i++) mfccSum[i] += mfcc[i];
    }

    const validCount = snapshots.length;
    if (validCount === 0) {
      throw new Error('No snapshots captured — audio context may have failed to start.');
    }

    return {
      centroid: centSum / validCount,
      rolloff:  rollSum / validCount,
      zcr:      zcrSum / validCount,
      mfcc:     mfccSum.map(v => v / validCount),
    };
  } catch (err) {
    stream.getTracks().forEach(t => t.stop());
    cancelAnimationFrame(rafId);
    if (onLevel) onLevel(0);
    throw err;
  }
}

// ─── Build a profile from multiple samples ────────────────────────────────────
export function buildProfile(samples: Array<{
  centroid: number; rolloff: number; zcr: number; mfcc: number[];
}>): VoiceProfile {
  const n = samples.length;
  const centroids = samples.map(s => s.centroid);
  const rolloffs  = samples.map(s => s.rolloff);
  const zcrs      = samples.map(s => s.zcr);
  const mfccs     = samples.map(s => s.mfcc);

  return {
    spectralCentroid: centroids,
    spectralRolloff:  rolloffs,
    zeroCrossRate:    zcrs,
    mfccLike:         mfccs,
    sampleCount:      n,
    createdAt:        Date.now(),
  };
}

// ─── Cosine similarity ────────────────────────────────────────────────────────
function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na  += a[i] * a[i];
    nb  += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

// ─── Verify: score 0-1 (higher = more likely same speaker) ───────────────────
export function verifyVoice(profile: VoiceProfile, sample: {
  centroid: number; rolloff: number; zcr: number; mfcc: number[];
}): number {
  const avgCentroid = profile.spectralCentroid.reduce((a, b) => a + b, 0) / profile.sampleCount;
  const avgRolloff  = profile.spectralRolloff.reduce((a, b) => a + b, 0)  / profile.sampleCount;
  const avgZcr      = profile.zeroCrossRate.reduce((a, b) => a + b, 0)    / profile.sampleCount;
  const avgMfcc     = profile.mfccLike[0].map((_, i) =>
    profile.mfccLike.reduce((sum, m) => sum + m[i], 0) / profile.sampleCount
  );

  // Normalize and compare spectral centroid (most discriminative)
  const maxCent = Math.max(avgCentroid, sample.centroid, 1);
  const centScore = 1 - Math.abs(avgCentroid - sample.centroid) / maxCent;

  const maxRoll = Math.max(avgRolloff, sample.rolloff, 1);
  const rollScore = 1 - Math.abs(avgRolloff - sample.rolloff) / maxRoll;

  const zcrScore = 1 - Math.abs(avgZcr - sample.zcr);

  // MFCC cosine similarity (most reliable)
  const mfccScore = (cosine(avgMfcc, sample.mfcc) + 1) / 2; // normalize -1..1 → 0..1

  // Weighted average — MFCC is most discriminative
  return mfccScore * 0.55 + centScore * 0.25 + rollScore * 0.10 + zcrScore * 0.10;
}
