import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      throw new Error("Unauthorized");
    }

    const url = new URL(req.url);
    const limit = parseInt(url.searchParams.get("limit") || "10");
    const offset = parseInt(url.searchParams.get("offset") || "0");

    console.log(`Fetching prediction history for user: ${user.id}, limit: ${limit}, offset: ${offset}`);

    // Fetch predictions with audio upload details
    const { data: predictions, error: predictionsError, count } = await supabaseClient
      .from("predictions")
      .select(`
        *,
        audio_uploads (
          id,
          original_filename,
          duration_seconds,
          created_at
        ),
        model_versions (
          name,
          model_type,
          version
        )
      `, { count: "exact" })
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (predictionsError) {
      console.error("Error fetching predictions:", predictionsError);
      throw new Error("Failed to fetch prediction history");
    }

    console.log(`Found ${predictions?.length || 0} predictions`);

    return new Response(
      JSON.stringify({
        success: true,
        predictions: predictions || [],
        total: count || 0,
        limit,
        offset,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("History fetch error:", error);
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
