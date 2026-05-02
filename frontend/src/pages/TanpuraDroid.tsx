import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Music, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import TanpuraPlayer from "@/components/TanpuraPlayer";
import PitchDetector from "@/components/PitchDetector";
import PitchVisualization from "@/components/PitchVisualization";
import RagaScaleDisplay from "@/components/RagaScaleDisplay";
import { NoteInfo } from "@/lib/pitchDetection";

const TanpuraDroid = () => {
  const [baseFrequency, setBaseFrequency] = useState(261.63);
  const [pitchHistory, setPitchHistory] = useState<{ time: number; frequency: number; note: NoteInfo }[]>([]);

  const handlePitchHistory = useCallback((history: { time: number; frequency: number; note: NoteInfo }[]) => {
    setPitchHistory([...history]);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Ambient background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-accent/5 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: "2s" }} />
      </div>

      {/* Nav */}
      <nav className="container mx-auto px-6 py-6 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-gradient-primary">
            <Music className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl text-foreground">RagaAI</span>
        </div>
        <Link to="/">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Button>
        </Link>
      </nav>

      <div className="container mx-auto px-6 pb-16 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="font-display text-4xl md:text-5xl font-bold">
            <span className="text-gradient">Tanpura Droid</span>
          </h1>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Virtual tanpura droid with real-time pitch detection, tuning meter, and raga scale visualization
          </p>
        </motion.div>

        <div className="max-w-4xl mx-auto space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <TanpuraPlayer onBaseFrequencyChange={setBaseFrequency} />
            <PitchDetector baseFrequency={baseFrequency} onPitchHistory={handlePitchHistory} />
          </div>

          <PitchVisualization history={pitchHistory} />
          <RagaScaleDisplay />
        </div>
      </div>
    </div>
  );
};

export default TanpuraDroid;
