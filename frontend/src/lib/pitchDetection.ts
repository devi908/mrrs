// Autocorrelation-based pitch detection
export function detectPitch(buffer: Float32Array, sampleRate: number): number | null {
  const SIZE = buffer.length;
  const MAX_SAMPLES = Math.floor(SIZE / 2);
  let bestOffset = -1;
  let bestCorrelation = 0;
  let foundGoodCorrelation = false;

  // Check if signal has enough energy
  let rms = 0;
  for (let i = 0; i < SIZE; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.01) return null;

  let correlations = new Float32Array(MAX_SAMPLES);

  for (let offset = 0; offset < MAX_SAMPLES; offset++) {
    let correlation = 0;
    for (let i = 0; i < MAX_SAMPLES; i++) {
      correlation += Math.abs(buffer[i] - buffer[i + offset]);
    }
    correlation = 1 - correlation / MAX_SAMPLES;
    correlations[offset] = correlation;

    if (correlation > 0.9 && correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestOffset = offset;
      foundGoodCorrelation = true;
    } else if (foundGoodCorrelation) {
      // Short-circuit - we've found a good correlation then a bad one
      const shift =
        (correlations[bestOffset + 1] - correlations[bestOffset - 1]) /
        correlations[bestOffset];
      return sampleRate / (bestOffset + 8 * shift);
    }
  }

  if (bestCorrelation > 0.01) {
    return sampleRate / bestOffset;
  }

  return null;
}

// Indian classical music note names (swaras)
const SWARAS = ["Sa", "Re♭", "Re", "Ga♭", "Ga", "Ma", "Ma#", "Pa", "Dha♭", "Dha", "Ni♭", "Ni"];
const WESTERN_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export interface NoteInfo {
  swara: string;
  western: string;
  octave: number;
  frequency: number;
  centsOff: number;
}

export function frequencyToNote(frequency: number, baseFreq: number = 261.63): NoteInfo {
  // Calculate semitones from C4
  const semitones = 12 * Math.log2(frequency / 261.63);
  const roundedSemitones = Math.round(semitones);
  const centsOff = Math.round((semitones - roundedSemitones) * 100);
  
  const noteIndex = ((roundedSemitones % 12) + 12) % 12;
  const octave = Math.floor(roundedSemitones / 12) + 4;

  // Map to swara based on base frequency offset
  const baseSemitones = Math.round(12 * Math.log2(baseFreq / 261.63));
  const swaraIndex = ((roundedSemitones - baseSemitones) % 12 + 12) % 12;

  return {
    swara: SWARAS[swaraIndex],
    western: WESTERN_NOTES[noteIndex],
    octave,
    frequency,
    centsOff,
  };
}

// 12 chromatic notes based on A=440Hz, Pa Sa Sa Sa configuration
const NOTE_NAMES = ["A", "A#", "B", "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#"] as const;

function generateTunings() {
  const tunings: Record<string, { sa: number; pa: number; label: string }> = {};
  // A4 = 440Hz, each semitone is 2^(1/12) apart
  NOTE_NAMES.forEach((note, i) => {
    const sa = 440 * Math.pow(2, i / 12); // Starting from A=440
    const pa = sa * Math.pow(2, 7 / 12); // Perfect fifth (7 semitones above Sa)
    tunings[note] = { sa, pa, label: note };
  });
  return tunings;
}

export const TANPURA_TUNINGS = generateTunings();
export type TanpuraTuning = string;

// Raga scale data
export const RAGA_SCALES: Record<string, { aroha: string; avaroha: string; thaat: string; vadi: string; samvadi: string; time: string; mood: string }> = {
  "Yaman": {
    aroha: "Sa Re Ga Ma# Pa Dha Ni Sa'",
    avaroha: "Sa' Ni Dha Pa Ma# Ga Re Sa",
    thaat: "Kalyan",
    vadi: "Ga",
    samvadi: "Ni",
    time: "Evening (7-10 PM)",
    mood: "Romantic, Devotional",
  },
  "Bhairav": {
    aroha: "Sa Re♭ Ga Ma Pa Dha♭ Ni Sa'",
    avaroha: "Sa' Ni Dha♭ Pa Ma Ga Re♭ Sa",
    thaat: "Bhairav",
    vadi: "Dha♭",
    samvadi: "Re♭",
    time: "Early Morning (4-7 AM)",
    mood: "Serious, Devotional",
  },
  "Bhimpalasi": {
    aroha: "Sa Ga♭ Ma Pa Ni♭ Sa'",
    avaroha: "Sa' Ni♭ Dha Pa Ma Ga♭ Re Sa",
    thaat: "Kafi",
    vadi: "Ma",
    samvadi: "Sa",
    time: "Afternoon (3-6 PM)",
    mood: "Romantic, Tender",
  },
  "Darbari Kanada": {
    aroha: "Sa Re Ga♭ Ma Pa Dha♭ Ni♭ Sa'",
    avaroha: "Sa' Dha♭ Ni♭ Pa Ma Ga♭ Re Sa",
    thaat: "Asavari",
    vadi: "Re",
    samvadi: "Pa",
    time: "Late Night (12-3 AM)",
    mood: "Majestic, Serious",
  },
  "Malkauns": {
    aroha: "Sa Ga♭ Ma Dha♭ Ni♭ Sa'",
    avaroha: "Sa' Ni♭ Dha♭ Ma Ga♭ Sa",
    thaat: "Bhairavi",
    vadi: "Ma",
    samvadi: "Sa",
    time: "Late Night",
    mood: "Meditative, Serious",
  },
  "Bhupali": {
    aroha: "Sa Re Ga Pa Dha Sa'",
    avaroha: "Sa' Dha Pa Ga Re Sa",
    thaat: "Kalyan",
    vadi: "Ga",
    samvadi: "Dha",
    time: "Evening",
    mood: "Serene, Peaceful",
  },
  "Durga": {
    aroha: "Sa Re Ma Pa Dha Sa'",
    avaroha: "Sa' Dha Pa Ma Re Sa",
    thaat: "Bilawal",
    vadi: "Ma",
    samvadi: "Sa",
    time: "Night (9 PM-12 AM)",
    mood: "Devotional, Peaceful",
  },
  "Kafi": {
    aroha: "Sa Re Ga♭ Ma Pa Dha Ni♭ Sa'",
    avaroha: "Sa' Ni♭ Dha Pa Ma Ga♭ Re Sa",
    thaat: "Kafi",
    vadi: "Pa",
    samvadi: "Sa",
    time: "Late Night",
    mood: "Romantic, Yearning",
  },
};
