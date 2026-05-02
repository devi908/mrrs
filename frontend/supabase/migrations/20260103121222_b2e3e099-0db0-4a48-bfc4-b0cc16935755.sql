-- Create enum for prediction status
CREATE TYPE public.prediction_status AS ENUM ('pending', 'processing', 'completed', 'failed');

-- Create enum for model type
CREATE TYPE public.model_type AS ENUM ('svm', 'random_forest', 'cnn', 'lstm', 'cnn_lstm', 'transformer');

-- Create profiles table for user data
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create model_versions table for tracking trained models
CREATE TABLE public.model_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  model_type model_type NOT NULL,
  version TEXT NOT NULL,
  accuracy DECIMAL(5,4),
  f1_score DECIMAL(5,4),
  parameters JSONB DEFAULT '{}',
  file_path TEXT,
  is_active BOOLEAN DEFAULT false,
  trained_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create audio_uploads table for tracking uploaded audio files
CREATE TABLE public.audio_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  filename TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  duration_seconds DECIMAL(10,2),
  sample_rate INTEGER,
  channels INTEGER DEFAULT 1,
  mime_type TEXT DEFAULT 'audio/wav',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create predictions table for storing prediction results
CREATE TABLE public.predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  audio_upload_id UUID REFERENCES public.audio_uploads(id) ON DELETE CASCADE NOT NULL,
  model_version_id UUID REFERENCES public.model_versions(id) ON DELETE SET NULL,
  predicted_raga TEXT NOT NULL,
  confidence DECIMAL(5,4) NOT NULL,
  all_predictions JSONB DEFAULT '[]',
  features_extracted JSONB DEFAULT '{}',
  status prediction_status DEFAULT 'pending',
  processing_time_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create raga_metadata table for raga information
CREATE TABLE public.raga_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  thaat TEXT,
  time_of_day TEXT,
  mood TEXT,
  aroha TEXT,
  avaroha TEXT,
  vadi TEXT,
  samvadi TEXT,
  pakad TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audio_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raga_metadata ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Model versions policies (public read, admin write via edge functions)
CREATE POLICY "Anyone can view active models"
  ON public.model_versions FOR SELECT
  USING (is_active = true);

-- Audio uploads policies
CREATE POLICY "Users can view own uploads"
  ON public.audio_uploads FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own uploads"
  ON public.audio_uploads FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own uploads"
  ON public.audio_uploads FOR DELETE
  USING (auth.uid() = user_id);

-- Predictions policies
CREATE POLICY "Users can view own predictions"
  ON public.predictions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own predictions"
  ON public.predictions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Raga metadata policies (public read)
CREATE POLICY "Anyone can view raga metadata"
  ON public.raga_metadata FOR SELECT
  USING (true);

-- Create function to handle new user profile creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  RETURN NEW;
END;
$$;

-- Create trigger for new user profile
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_model_versions_updated_at
  BEFORE UPDATE ON public.model_versions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage bucket for audio files
INSERT INTO storage.buckets (id, name, public)
VALUES ('audio-uploads', 'audio-uploads', false);

-- Storage policies for audio uploads bucket
CREATE POLICY "Users can upload own audio files"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'audio-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view own audio files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'audio-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own audio files"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'audio-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Create storage bucket for trained models (public read)
INSERT INTO storage.buckets (id, name, public)
VALUES ('trained-models', 'trained-models', true);

-- Insert sample raga metadata
INSERT INTO public.raga_metadata (name, thaat, time_of_day, mood, aroha, avaroha, vadi, samvadi, pakad, description)
VALUES 
  ('Yaman', 'Kalyan', 'Evening (6-9 PM)', 'Devotional, Serene', 'N R G M D N S''', 'S'' N D P M G R S', 'Ga', 'Ni', 'N R G, M D N S''', 'One of the most fundamental ragas, creating a peaceful and devotional atmosphere'),
  ('Bhairav', 'Bhairav', 'Morning (4-7 AM)', 'Serious, Devotional', 'S r G M P d N S''', 'S'' N d P M G r S', 'Dha', 'Re', 'S r G, M d N S''', 'An ancient morning raga with komal Re and Dha, creating a solemn mood'),
  ('Bhimpalasi', 'Kafi', 'Afternoon (3-6 PM)', 'Romantic, Yearning', 'N S G M P, N S''', 'S'' N D P, M G R S', 'Ma', 'Sa', 'G M P, N D P', 'Popular afternoon raga expressing pathos and longing'),
  ('Darbari Kanada', 'Asavari', 'Late Night (9 PM-12 AM)', 'Majestic, Profound', 'S R g M P d n S''', 'S'' n d P M g R S', 'Re', 'Pa', 'S R g, M g R S', 'Regal raga with characteristic slow meend movements'),
  ('Malkauns', 'Bhairavi', 'Late Night (12-3 AM)', 'Meditative, Serious', 'S g M d n S''', 'S'' n d M g S', 'Ma', 'Sa', 'S g M, d n d M', 'Pentatonic raga creating a deep, introspective mood');