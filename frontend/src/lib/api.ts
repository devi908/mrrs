import { supabase } from "@/integrations/supabase/client";
import ragaDatabase from "@/data/ragaDatabase.json";

export interface PitchInfo {
  frequency_hz: number;
  western_note: string;
  octave: number;
  cents_off: number;
  display: string;
}

export interface RagaScaleInfo {
  aarohana: string;
  avarohana: string;
}

export interface PredictionResult {
  id: string;
  raga: string;
  confidence: number;
  all_predictions: Array<{
    raga: string;
    confidence: number;
    thaat?: string;
    time?: string;
  }>;
  features: Record<string, any>;
  processing_time_ms: number;
  raga_info: {
    name: string;
    thaat: string;
    time_of_day: string;
    mood: string;
    aroha: string;
    avaroha: string;
    vadi: string;
    samvadi: string;
    pakad: string;
    description: string;
  } | null;
  pitch?: PitchInfo;
  scale?: RagaScaleInfo;
}

export interface AudioUpload {
  id: string;
  filename: string;
  original_filename: string;
  file_path: string;
  file_size: number;
  duration_seconds: number | null;
  sample_rate: number | null;
  mime_type: string;
  created_at: string;
}

export interface PredictionHistory {
  id: string;
  predicted_raga: string;
  confidence: number;
  all_predictions: any[];
  features_extracted: Record<string, any>;
  status: string;
  processing_time_ms: number | null;
  created_at: string;
  audio_uploads: {
    id: string;
    original_filename: string;
    duration_seconds: number | null;
    created_at: string;
  };
  model_versions: {
    name: string;
    model_type: string;
    version: string;
  } | null;
}

export async function uploadAudio(file: File): Promise<AudioUpload> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const fileExt = file.name.split(".").pop();
  const fileName = `${crypto.randomUUID()}.${fileExt}`;
  const filePath = `${user.id}/${fileName}`;

  // Upload to storage
  const { error: uploadError } = await supabase.storage
    .from("audio-uploads")
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  // Create database record
  const { data, error } = await supabase
    .from("audio_uploads")
    .insert({
      user_id: user.id,
      filename: fileName,
      original_filename: file.name,
      file_path: filePath,
      file_size: file.size,
      mime_type: file.type || "audio/wav",
    })
    .select()
    .single();

  if (error) throw error;
  return data as AudioUpload;
}

export async function detectPitch(audioUploadId: string): Promise<PitchInfo | null> {
  try {
    const { data, error } = await supabase.functions.invoke("detect-pitch", {
      body: { audio_upload_id: audioUploadId },
    });
    if (error || !data?.success) return null;
    return data.pitch;
  } catch {
    return null;
  }
}

export function getRagaScale(ragaName: string): RagaScaleInfo | null {
  const db = ragaDatabase as Record<string, RagaScaleInfo>;
  // Try exact match first, then case-insensitive
  if (db[ragaName]) return db[ragaName];
  const key = Object.keys(db).find(k => k.toLowerCase() === ragaName.toLowerCase());
  return key ? db[key] : null;
}

export async function predictRaga(audioUploadId: string): Promise<PredictionResult> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  // Call the local FastAPI backend
  const response = await fetch("http://localhost:8000/predict", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session.access_token}`
    },
    body: JSON.stringify({
      audio_upload_id: audioUploadId,
      user_id: session.user.id,
    }),
  });

  const predictionRes = await response.json();

  if (!predictionRes.success) throw new Error(predictionRes.error || "Prediction failed");
  
  const prediction = predictionRes.prediction;
  
  // Run pitch detection in parallel (or just sequentially since it's fast)
  const pitchInfo = await detectPitch(audioUploadId);
  
  // Look up scale from local raga database
  const scale = getRagaScale(prediction.raga);

  return {
    ...prediction,
    pitch: pitchInfo || undefined,
    scale: scale || undefined,
  };
}

export async function getPredictionHistory(
  limit = 10,
  offset = 0
): Promise<{ predictions: PredictionHistory[]; total: number }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  const { data, error } = await supabase.functions.invoke("get-prediction-history", {
    body: {},
    headers: {},
  });

  if (error) throw error;
  if (!data.success) throw new Error(data.error);

  return {
    predictions: data.predictions,
    total: data.total,
  };
}

export async function getRagaMetadata() {
  const { data, error } = await supabase
    .from("raga_metadata")
    .select("*")
    .order("name");

  if (error) throw error;
  return data;
}

export async function deleteAudioUpload(uploadId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Get the file path first
  const { data: upload } = await supabase
    .from("audio_uploads")
    .select("file_path")
    .eq("id", uploadId)
    .eq("user_id", user.id)
    .single();

  if (upload?.file_path) {
    // Delete from storage
    await supabase.storage.from("audio-uploads").remove([upload.file_path]);
  }

  // Delete from database (cascade will handle predictions)
  const { error } = await supabase
    .from("audio_uploads")
    .delete()
    .eq("id", uploadId)
    .eq("user_id", user.id);

  if (error) throw error;
}
