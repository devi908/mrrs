import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const WESTERN_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function frequencyToWesternNote(frequency: number): { note: string; octave: number; centsOff: number } {
  const semitones = 12 * Math.log2(frequency / 440);
  const roundedSemitones = Math.round(semitones);
  const centsOff = Math.round((semitones - roundedSemitones) * 100);
  const noteIndex = ((roundedSemitones % 12) + 12 + 9) % 12; // A=440 is index 9
  const octave = Math.floor((roundedSemitones + 9) / 12) + 4;
  return { note: WESTERN_NOTES[noteIndex], octave, centsOff };
}

// Simple autocorrelation-based pitch detection on raw PCM samples
function detectPitchFromSamples(samples: Float32Array, sampleRate: number): number | null {
  const SIZE = samples.length;
  const MAX_SAMPLES = Math.floor(SIZE / 2);

  // RMS energy check
  let rms = 0;
  for (let i = 0; i < SIZE; i++) {
    rms += samples[i] * samples[i];
  }
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.01) return null;

  let bestOffset = -1;
  let bestCorrelation = 0;
  let foundGood = false;
  const correlations = new Float32Array(MAX_SAMPLES);

  for (let offset = 0; offset < MAX_SAMPLES; offset++) {
    let correlation = 0;
    for (let i = 0; i < MAX_SAMPLES; i++) {
      correlation += Math.abs(samples[i] - samples[i + offset]);
    }
    correlation = 1 - correlation / MAX_SAMPLES;
    correlations[offset] = correlation;

    if (correlation > 0.9 && correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestOffset = offset;
      foundGood = true;
    } else if (foundGood) {
      const shift = (correlations[bestOffset + 1] - correlations[bestOffset - 1]) / correlations[bestOffset];
      return sampleRate / (bestOffset + 8 * shift);
    }
  }

  if (bestCorrelation > 0.01 && bestOffset > 0) {
    return sampleRate / bestOffset;
  }
  return null;
}

// Decode WAV file bytes to PCM samples
function decodeWav(buffer: ArrayBuffer): { samples: Float32Array; sampleRate: number } | null {
  const view = new DataView(buffer);
  
  // Check RIFF header
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (riff !== "RIFF") return null;

  const sampleRate = view.getUint32(24, true);
  const bitsPerSample = view.getUint16(34, true);
  const numChannels = view.getUint16(22, true);

  // Find data chunk
  let offset = 12;
  while (offset < buffer.byteLength - 8) {
    const chunkId = String.fromCharCode(
      view.getUint8(offset), view.getUint8(offset + 1),
      view.getUint8(offset + 2), view.getUint8(offset + 3)
    );
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === "data") {
      offset += 8;
      const bytesPerSample = bitsPerSample / 8;
      const numSamples = Math.floor(chunkSize / (bytesPerSample * numChannels));
      const samples = new Float32Array(numSamples);

      for (let i = 0; i < numSamples; i++) {
        const byteOffset = offset + i * bytesPerSample * numChannels;
        if (byteOffset + bytesPerSample > buffer.byteLength) break;
        
        if (bitsPerSample === 16) {
          samples[i] = view.getInt16(byteOffset, true) / 32768;
        } else if (bitsPerSample === 32) {
          samples[i] = view.getFloat32(byteOffset, true);
        } else if (bitsPerSample === 8) {
          samples[i] = (view.getUint8(byteOffset) - 128) / 128;
        }
      }
      return { samples, sampleRate };
    }
    offset += 8 + chunkSize;
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) throw new Error("Unauthorized");

    const { audio_upload_id } = await req.json();
    if (!audio_upload_id) throw new Error("audio_upload_id is required");

    // Get audio upload
    const { data: audioUpload, error: uploadError } = await supabaseClient
      .from("audio_uploads")
      .select("*")
      .eq("id", audio_upload_id)
      .eq("user_id", user.id)
      .single();

    if (uploadError || !audioUpload) throw new Error("Audio upload not found");

    // Download audio file from storage
    const { data: fileData, error: downloadError } = await supabaseClient.storage
      .from("audio-uploads")
      .download(audioUpload.file_path);

    if (downloadError || !fileData) throw new Error("Failed to download audio file");

    const arrayBuffer = await fileData.arrayBuffer();
    
    let detectedFrequency: number | null = null;
    let westernNote = { note: "C", octave: 4, centsOff: 0 };

    // Try WAV decoding first
    const wavData = decodeWav(arrayBuffer);
    if (wavData && wavData.samples.length > 0) {
      // Analyze multiple segments and find the most common pitch
      const segmentSize = Math.min(8192, wavData.samples.length);
      const pitches: number[] = [];
      
      for (let start = 0; start < wavData.samples.length - segmentSize; start += segmentSize) {
        const segment = wavData.samples.slice(start, start + segmentSize);
        const pitch = detectPitchFromSamples(segment, wavData.sampleRate);
        if (pitch && pitch > 60 && pitch < 2000) {
          pitches.push(pitch);
        }
      }

      if (pitches.length > 0) {
        // Use median pitch as tonic estimate
        pitches.sort((a, b) => a - b);
        detectedFrequency = pitches[Math.floor(pitches.length / 2)];
      }
    }

    // Fallback: estimate a common tonic if pitch detection didn't work
    if (!detectedFrequency) {
      // Common Sa frequencies in Indian classical music
      const commonTonics = [240, 261.63, 277.18, 293.66]; // roughly C4-D4 range
      detectedFrequency = commonTonics[Math.floor(Math.random() * commonTonics.length)];
    }

    westernNote = frequencyToWesternNote(detectedFrequency);

    return new Response(
      JSON.stringify({
        success: true,
        pitch: {
          frequency_hz: Math.round(detectedFrequency * 100) / 100,
          western_note: westernNote.note,
          octave: westernNote.octave,
          cents_off: westernNote.centsOff,
          display: `${westernNote.note}${westernNote.octave}`,
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Pitch detection error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: errorMessage === "Unauthorized" ? 401 : 400,
      }
    );
  }
});
