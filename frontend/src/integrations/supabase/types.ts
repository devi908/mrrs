export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      audio_uploads: {
        Row: {
          channels: number | null
          created_at: string
          duration_seconds: number | null
          file_path: string
          file_size: number
          filename: string
          id: string
          metadata: Json | null
          mime_type: string | null
          original_filename: string
          sample_rate: number | null
          user_id: string
        }
        Insert: {
          channels?: number | null
          created_at?: string
          duration_seconds?: number | null
          file_path: string
          file_size: number
          filename: string
          id?: string
          metadata?: Json | null
          mime_type?: string | null
          original_filename: string
          sample_rate?: number | null
          user_id: string
        }
        Update: {
          channels?: number | null
          created_at?: string
          duration_seconds?: number | null
          file_path?: string
          file_size?: number
          filename?: string
          id?: string
          metadata?: Json | null
          mime_type?: string | null
          original_filename?: string
          sample_rate?: number | null
          user_id?: string
        }
        Relationships: []
      }
      model_versions: {
        Row: {
          accuracy: number | null
          created_at: string
          f1_score: number | null
          file_path: string | null
          id: string
          is_active: boolean | null
          model_type: Database["public"]["Enums"]["model_type"]
          name: string
          parameters: Json | null
          trained_at: string | null
          updated_at: string
          version: string
        }
        Insert: {
          accuracy?: number | null
          created_at?: string
          f1_score?: number | null
          file_path?: string | null
          id?: string
          is_active?: boolean | null
          model_type: Database["public"]["Enums"]["model_type"]
          name: string
          parameters?: Json | null
          trained_at?: string | null
          updated_at?: string
          version: string
        }
        Update: {
          accuracy?: number | null
          created_at?: string
          f1_score?: number | null
          file_path?: string | null
          id?: string
          is_active?: boolean | null
          model_type?: Database["public"]["Enums"]["model_type"]
          name?: string
          parameters?: Json | null
          trained_at?: string | null
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      predictions: {
        Row: {
          all_predictions: Json | null
          audio_upload_id: string
          confidence: number
          created_at: string
          error_message: string | null
          features_extracted: Json | null
          id: string
          model_version_id: string | null
          predicted_raga: string
          processing_time_ms: number | null
          status: Database["public"]["Enums"]["prediction_status"] | null
          user_id: string
        }
        Insert: {
          all_predictions?: Json | null
          audio_upload_id: string
          confidence: number
          created_at?: string
          error_message?: string | null
          features_extracted?: Json | null
          id?: string
          model_version_id?: string | null
          predicted_raga: string
          processing_time_ms?: number | null
          status?: Database["public"]["Enums"]["prediction_status"] | null
          user_id: string
        }
        Update: {
          all_predictions?: Json | null
          audio_upload_id?: string
          confidence?: number
          created_at?: string
          error_message?: string | null
          features_extracted?: Json | null
          id?: string
          model_version_id?: string | null
          predicted_raga?: string
          processing_time_ms?: number | null
          status?: Database["public"]["Enums"]["prediction_status"] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "predictions_audio_upload_id_fkey"
            columns: ["audio_upload_id"]
            isOneToOne: false
            referencedRelation: "audio_uploads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "predictions_model_version_id_fkey"
            columns: ["model_version_id"]
            isOneToOne: false
            referencedRelation: "model_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      raga_metadata: {
        Row: {
          aroha: string | null
          avaroha: string | null
          created_at: string
          description: string | null
          id: string
          mood: string | null
          name: string
          pakad: string | null
          samvadi: string | null
          thaat: string | null
          time_of_day: string | null
          vadi: string | null
        }
        Insert: {
          aroha?: string | null
          avaroha?: string | null
          created_at?: string
          description?: string | null
          id?: string
          mood?: string | null
          name: string
          pakad?: string | null
          samvadi?: string | null
          thaat?: string | null
          time_of_day?: string | null
          vadi?: string | null
        }
        Update: {
          aroha?: string | null
          avaroha?: string | null
          created_at?: string
          description?: string | null
          id?: string
          mood?: string | null
          name?: string
          pakad?: string | null
          samvadi?: string | null
          thaat?: string | null
          time_of_day?: string | null
          vadi?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      model_type:
        | "svm"
        | "random_forest"
        | "cnn"
        | "lstm"
        | "cnn_lstm"
        | "transformer"
      prediction_status: "pending" | "processing" | "completed" | "failed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      model_type: [
        "svm",
        "random_forest",
        "cnn",
        "lstm",
        "cnn_lstm",
        "transformer",
      ],
      prediction_status: ["pending", "processing", "completed", "failed"],
    },
  },
} as const
