import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Mock raga predictions - in production, this would call your FastAPI ML service
const MOCK_RAGAS = [
  { name: "Yaman", thaat: "Kalyan", time: "Evening" },
  { name: "Bhairav", thaat: "Bhairav", time: "Morning" },
  { name: "Bhimpalasi", thaat: "Kafi", time: "Afternoon" },
  { name: "Darbari Kanada", thaat: "Asavari", time: "Late Night" },
  { name: "Malkauns", thaat: "Bhairavi", time: "Late Night" },
];

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Verify authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      throw new Error("Unauthorized");
    }

    const { audio_upload_id } = await req.json();

    if (!audio_upload_id) {
      throw new Error("audio_upload_id is required");
    }

    console.log(`Processing prediction for audio_upload_id: ${audio_upload_id}`);

    // Get audio upload details
    const { data: audioUpload, error: uploadError } = await supabaseClient
      .from("audio_uploads")
      .select("*")
      .eq("id", audio_upload_id)
      .eq("user_id", user.id)
      .single();

    if (uploadError || !audioUpload) {
      throw new Error("Audio upload not found");
    }

    console.log(`Found audio upload: ${audioUpload.original_filename}`);

    // Simulate ML prediction (replace with actual FastAPI call in production)
    const startTime = Date.now();
    
    // Generate mock predictions with realistic confidence scores
    const primaryRaga = MOCK_RAGAS[Math.floor(Math.random() * MOCK_RAGAS.length)];
    const confidence = 0.75 + Math.random() * 0.2; // 75-95% confidence
    
    const allPredictions = MOCK_RAGAS.map((raga) => ({
      raga: raga.name,
      confidence: raga.name === primaryRaga.name 
        ? confidence 
        : Math.random() * (1 - confidence) * 0.5,
      thaat: raga.thaat,
      time: raga.time,
    })).sort((a, b) => b.confidence - a.confidence);

    // Mock feature extraction results
    const featuresExtracted = {
      mfcc_mean: Array.from({ length: 13 }, () => Math.random() * 20 - 10),
      chroma_mean: Array.from({ length: 12 }, () => Math.random()),
      spectral_centroid: Math.random() * 5000 + 1000,
      zero_crossing_rate: Math.random() * 0.1,
      tempo: 60 + Math.random() * 120,
    };

    const processingTime = Date.now() - startTime;

    // Get active model version (if any)
    const { data: activeModel } = await supabaseClient
      .from("model_versions")
      .select("id")
      .eq("is_active", true)
      .single();

    // Store prediction in database
    const { data: prediction, error: predictionError } = await supabaseClient
      .from("predictions")
      .insert({
        user_id: user.id,
        audio_upload_id,
        model_version_id: activeModel?.id || null,
        predicted_raga: primaryRaga.name,
        confidence: confidence,
        all_predictions: allPredictions,
        features_extracted: featuresExtracted,
        status: "completed",
        processing_time_ms: processingTime,
      })
      .select()
      .single();

    if (predictionError) {
      console.error("Error storing prediction:", predictionError);
      throw new Error("Failed to store prediction");
    }

    console.log(`Prediction completed: ${primaryRaga.name} with ${(confidence * 100).toFixed(1)}% confidence`);

    // Get raga metadata
    const { data: ragaMetadata } = await supabaseClient
      .from("raga_metadata")
      .select("*")
      .eq("name", primaryRaga.name)
      .single();

    return new Response(
      JSON.stringify({
        success: true,
        prediction: {
          id: prediction.id,
          raga: primaryRaga.name,
          confidence: confidence,
          all_predictions: allPredictions.slice(0, 5),
          features: featuresExtracted,
          processing_time_ms: processingTime,
          raga_info: ragaMetadata || null,
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Prediction error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: errorMessage === "Unauthorized" ? 401 : 400,
      }
    );
  }
});
