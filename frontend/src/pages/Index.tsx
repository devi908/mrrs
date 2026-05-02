import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { Music, Waves, Brain, Sparkles, ChevronDown, Play, FileAudio, LogIn, LogOut, History, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import AudioWaveform from "@/components/AudioWaveform";
import UploadZone from "@/components/UploadZone";
import RagaResult from "@/components/RagaResult";
import FeatureCard from "@/components/FeatureCard";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { uploadAudio, predictRaga, PredictionResult } from "@/lib/api";

const Index = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [predictionResult, setPredictionResult] = useState<PredictionResult | null>(null);
  const { user, signOut, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setPredictionResult(null);
  };

  const handleClear = () => {
    setSelectedFile(null);
    setPredictionResult(null);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    
    if (!user) {
      toast({
        title: "Sign in required",
        description: "Please sign in to analyze audio files",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }
    
    setIsAnalyzing(true);
    setPredictionResult(null);
    
    try {
      // Upload audio file
      const audioUpload = await uploadAudio(selectedFile);
      
      // Get prediction
      const result = await predictRaga(audioUpload.id);
      setPredictionResult(result);
      
      toast({
        title: "Analysis Complete",
        description: `Detected Raga: ${result.raga} with ${(result.confidence * 100).toFixed(1)}% confidence`,
      });
    } catch (error: any) {
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to analyze audio",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: "Signed out",
      description: "You've been successfully signed out",
    });
  };

  // Convert PredictionResult to the format expected by RagaResult
  const predictions = predictionResult
    ? predictionResult.all_predictions.map((p) => ({
        name: p.raga,
        confidence: p.confidence,
      }))
    : null;

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {/* Ambient background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-accent/5 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: "2s" }} />
      </div>

      {/* Hero Section */}
      <header className="relative">
        <nav className="container mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-gradient-primary">
              <Music className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-display text-xl text-foreground">RagaAI</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-8 text-sm text-muted-foreground">
              <a href="#features" className="hover:text-foreground transition-colors">Features</a>
              <a href="#demo" className="hover:text-foreground transition-colors">Demo</a>
              <Link to="/tanpura" className="hover:text-foreground transition-colors">Tanpura Droid</Link>
              <Link to="/practice" className="hover:text-foreground transition-colors">Practice Mode</Link>
              <a href="#docs" className="hover:text-foreground transition-colors">Documentation</a>
            </div>
            {!authLoading && (
              <>
                {user ? (
                  <div className="flex items-center gap-2">
                    <Link to="/history">
                      <Button variant="ghost" size="sm">
                        <History className="w-4 h-4 mr-2" />
                        History
                      </Button>
                    </Link>
                    <Button variant="ghost" size="sm" onClick={handleSignOut}>
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </Button>
                  </div>
                ) : (
                  <Link to="/auth">
                    <Button variant="ghost" size="sm">
                      <LogIn className="w-4 h-4 mr-2" />
                      Sign In
                    </Button>
                  </Link>
                )}
              </>
            )}
          </div>
        </nav>

        <div className="container mx-auto px-6 pt-16 pb-24">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="font-display text-5xl md:text-7xl font-bold leading-tight"
            >
              <span className="text-foreground">Discover the</span>
              <br />
              <span className="text-gradient">Soul of Indian Ragas</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto"
            >
              Upload any Indian classical music audio and let our AI identify the raga 
              with advanced feature extraction and neural network analysis.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <Button variant="hero" size="xl" onClick={() => document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' })}>
                Try It Now
              </Button>
            </motion.div>
          </div>

          {/* Animated waveform */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.5 }}
            className="mt-16"
          >
            <AudioWaveform isActive className="opacity-30" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="flex justify-center mt-12"
          >
            <a href="#demo" className="text-muted-foreground hover:text-foreground transition-colors">
              <ChevronDown className="w-6 h-6 animate-bounce" />
            </a>
          </motion.div>
        </div>
      </header>

      {/* Features Section */}
      <section id="features" className="py-24 bg-card/30">
        <div className="container mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="font-display text-3xl md:text-4xl text-foreground">
              Advanced Audio Analysis
            </h2>
            <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
              Our system extracts multiple audio features and uses ensemble models for accurate raga detection
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <FeatureCard
              icon={Waves}
              title="MFCC Extraction"
              description="13-coefficient Mel-frequency cepstral coefficients capturing the timbral characteristics of audio"
              delay={0}
            />
            <FeatureCard
              icon={Music}
              title="Chroma Features"
              description="12-dimensional pitch class profiles representing harmonic content and melodic patterns"
              delay={0.1}
            />
            <FeatureCard
              icon={Brain}
              title="Deep Learning"
              description="CNN-LSTM hybrid architecture combining spatial and temporal pattern recognition"
              delay={0.2}
            />
            <FeatureCard
              icon={FileAudio}
              title="Multi-format Support"
              description="Process MP3, WAV, FLAC, and other common audio formats seamlessly"
              delay={0.3}
            />
          </div>
        </div>
      </section>

      {/* Demo Section */}
      <section id="demo" className="py-24">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-12"
            >
              <h2 className="font-display text-3xl md:text-4xl text-foreground">
                Try the Raga Detector
              </h2>
              <p className="mt-4 text-muted-foreground">
                {user 
                  ? "Upload an audio file to analyze and identify the raga"
                  : "Sign in to upload and analyze audio files"}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
            >
              <UploadZone
                selectedFile={selectedFile}
                onFileSelect={handleFileSelect}
                onClear={handleClear}
              />

              {selectedFile && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 text-center"
                >
                  <Button
                    variant="hero"
                    size="lg"
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                  >
                    {isAnalyzing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Brain className="w-5 h-5" />
                        {user ? "Analyze Raga" : "Sign In to Analyze"}
                      </>
                    )}
                  </Button>
                </motion.div>
              )}

              {/* Waveform animation during analysis */}
              {isAnalyzing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-8"
                >
                  <AudioWaveform isActive />
                  <p className="text-center text-sm text-muted-foreground mt-4">
                    Extracting features and running inference...
                  </p>
                </motion.div>
              )}

              {/* Results */}
              {predictions && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-8"
                >
                  <RagaResult
                    predictions={predictions}
                    pitch={predictionResult?.pitch}
                    scale={predictionResult?.scale}
                  />
                </motion.div>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Documentation Section */}
      <section id="docs" className="py-24 bg-card/30">
        <div className="container mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-4xl mx-auto"
          >
            <h2 className="font-display text-3xl md:text-4xl text-foreground text-center mb-12">
              Implementation Guide
            </h2>

            <div className="prose prose-invert max-w-none">
              <div className="p-8 rounded-2xl bg-card border border-border">
                <h3 className="font-display text-xl text-foreground mb-4">Model Architecture</h3>
                <p className="text-muted-foreground mb-4">
                  The Raga Recognition system uses a hybrid CNN-LSTM architecture that processes 
                  mel-spectrogram inputs through convolutional layers for spatial feature extraction, 
                  followed by LSTM layers for capturing temporal dependencies in the melodic patterns.
                </p>
                <div className="grid md:grid-cols-3 gap-4 text-sm">
                  <div className="p-4 rounded-lg bg-muted">
                    <div className="font-semibold text-foreground">Input</div>
                    <div className="text-muted-foreground">128×128 Mel-spectrogram</div>
                  </div>
                  <div className="p-4 rounded-lg bg-muted">
                    <div className="font-semibold text-foreground">Features</div>
                    <div className="text-muted-foreground">MFCC, Chroma, Tonnetz</div>
                  </div>
                  <div className="p-4 rounded-lg bg-muted">
                    <div className="font-semibold text-foreground">Output</div>
                    <div className="text-muted-foreground">N-class Softmax</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-border">
        <div className="container mx-auto px-6 text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-gradient-primary">
              <Music className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-display text-lg text-foreground">RagaAI</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Preserving Indian Classical Music through Artificial Intelligence
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
