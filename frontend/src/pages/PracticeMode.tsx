import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Music, ArrowLeft, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import TanpuraPlayer from "@/components/TanpuraPlayer";
import PracticeFeedback from "@/components/PracticeFeedback";
import { RAGA_SCALES, TANPURA_TUNINGS } from "@/lib/pitchDetection";

// Extract unique swaras from aroha/avaroha strings
function extractSwaras(aroha: string, avaroha: string): string[] {
  const all = `${aroha} ${avaroha}`.split(" ");
  const unique = new Set<string>();
  all.forEach(s => {
    const cleaned = s.replace("'", "");
    if (cleaned) unique.add(cleaned);
  });
  return Array.from(unique);
}

const PracticeMode = () => {
  const [selectedRaga, setSelectedRaga] = useState("Yaman");
  const [baseFrequency, setBaseFrequency] = useState(261.63);

  const raga = RAGA_SCALES[selectedRaga];
  const allowedSwaras = useMemo(() => {
    if (!raga) return [];
    return extractSwaras(raga.aroha, raga.avaroha);
  }, [raga]);

  const arohaNodes = raga?.aroha.split(" ") || [];
  const avarohaNodes = raga?.avaroha.split(" ") || [];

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
            <span className="text-gradient">Practice Mode</span>
          </h1>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Select a raga, play the tanpura, and practice singing — get instant feedback on your notes
          </p>
        </motion.div>

        <div className="max-w-4xl mx-auto space-y-6">
          {/* Raga Selection */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="p-6 rounded-2xl bg-card border border-border"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-primary" />
                <h3 className="font-display text-xl text-foreground">Select Raga to Practice</h3>
              </div>
              <Select value={selectedRaga} onValueChange={setSelectedRaga}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(RAGA_SCALES).map(name => (
                    <SelectItem key={name} value={name}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {raga && (
              <div className="space-y-4">
                {/* Scale display */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-1">
                      <span className="text-primary">↑</span> Ārohana
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {arohaNodes.map((node, i) => (
                        <span
                          key={`a-${i}`}
                          className="px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-foreground font-medium"
                        >
                          {node}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-1">
                      <span className="text-accent">↓</span> Avarohana
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {avarohaNodes.map((node, i) => (
                        <span
                          key={`v-${i}`}
                          className="px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/20 text-foreground font-medium"
                        >
                          {node}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Raga info */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-border text-sm">
                  <div>
                    <span className="text-muted-foreground">Thaat:</span>{" "}
                    <span className="text-foreground font-medium">{raga.thaat}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Vadi:</span>{" "}
                    <span className="text-foreground font-medium">{raga.vadi} / {raga.samvadi}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Time:</span>{" "}
                    <span className="text-foreground font-medium">{raga.time}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Mood:</span>{" "}
                    <span className="text-foreground font-medium">{raga.mood}</span>
                  </div>
                </div>

                {/* Allowed swaras */}
                <div className="pt-3 border-t border-border">
                  <div className="text-sm text-muted-foreground mb-2">Allowed Swaras</div>
                  <div className="flex flex-wrap gap-2">
                    {allowedSwaras.map(swara => (
                      <span
                        key={swara}
                        className="px-3 py-1.5 rounded-full bg-primary/15 border border-primary/30 text-primary font-semibold text-sm"
                      >
                        {swara}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </motion.div>

          {/* Tanpura + Practice side by side */}
          <div className="grid md:grid-cols-2 gap-6">
            <TanpuraPlayer onBaseFrequencyChange={setBaseFrequency} />
            <PracticeFeedback
              baseFrequency={baseFrequency}
              allowedSwaras={allowedSwaras}
              ragaName={selectedRaga}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PracticeMode;
