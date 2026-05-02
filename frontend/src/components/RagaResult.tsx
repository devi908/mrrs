import { motion } from "framer-motion";
import { Music2, TrendingUp, Info, Piano, ArrowUp, ArrowDown } from "lucide-react";
import { PitchInfo, RagaScaleInfo } from "@/lib/api";

interface RagaPrediction {
  name: string;
  confidence: number;
  thaat?: string;
  time?: string;
  mood?: string;
}

interface RagaResultProps {
  predictions: RagaPrediction[];
  isLoading?: boolean;
  pitch?: PitchInfo;
  scale?: RagaScaleInfo;
}

const ragaInfo: Record<string, { thaat: string; time: string; mood: string }> = {
  "Yaman": { thaat: "Kalyan", time: "Evening (7-10 PM)", mood: "Romantic, Devotional" },
  "Bhairav": { thaat: "Bhairav", time: "Early Morning (4-7 AM)", mood: "Serious, Devotional" },
  "Bhupali": { thaat: "Kalyan", time: "Evening", mood: "Serene, Peaceful" },
  "Durga": { thaat: "Bilawal", time: "Night (9 PM-12 AM)", mood: "Devotional, Peaceful" },
  "Kafi": { thaat: "Kafi", time: "Late Night", mood: "Romantic, Yearning" },
};

const RagaResult = ({ predictions, isLoading, pitch, scale }: RagaResultProps) => {
  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="space-y-4"
      >
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-6 rounded-2xl bg-card border border-border animate-pulse">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-32 bg-muted rounded" />
                <div className="h-3 w-24 bg-muted rounded" />
              </div>
              <div className="h-8 w-20 bg-muted rounded-full" />
            </div>
          </div>
        ))}
      </motion.div>
    );
  }

  const topPrediction = predictions[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
        <TrendingUp className="w-5 h-5 text-primary" />
        Prediction Results
      </h3>

      {/* Detailed Info Card for Top Prediction */}
      {topPrediction && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-6 rounded-2xl bg-gradient-to-br from-primary/10 via-accent/5 to-card border border-primary/30"
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="p-3 rounded-xl bg-gradient-primary">
              <Music2 className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h4 className="font-display text-2xl text-gradient">
                Raga {topPrediction.name}
              </h4>
              <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-medium">
                {(topPrediction.confidence * 100).toFixed(1)}% confidence
              </span>
            </div>
          </div>

          {/* Scale Info from Raga Database */}
          {scale && (
            <div className="space-y-3 mb-5">
              <div className="p-4 rounded-xl bg-card/80 border border-border">
                <div className="flex items-center gap-2 text-sm font-medium text-primary mb-2">
                  <ArrowUp className="w-4 h-4" />
                  Ārohana (Ascending)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {scale.aarohana.split(" ").map((note, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-foreground font-mono text-sm font-medium"
                    >
                      {note}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-card/80 border border-border">
                <div className="flex items-center gap-2 text-sm font-medium text-accent mb-2">
                  <ArrowDown className="w-4 h-4" />
                  Avarohana (Descending)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {scale.avarohana.split(" ").map((note, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/20 text-foreground font-mono text-sm font-medium"
                    >
                      {note}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Detected Pitch */}
          {pitch && (
            <div className="p-4 rounded-xl bg-card/80 border border-border">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-3">
                <Piano className="w-4 h-4" />
                Detected Tonic (Sa)
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">{pitch.western_note}</div>
                <div className="text-xs text-muted-foreground mt-1">Western Note</div>
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Other predictions */}
      {predictions.slice(1).map((prediction, index) => (
        <motion.div
          key={prediction.name}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: (index + 1) * 0.1 }}
          className="p-5 rounded-2xl border border-border bg-card hover:border-primary/20 transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="p-2.5 rounded-xl bg-muted">
              <Music2 className="w-5 h-5 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-display text-lg text-foreground">Raga {prediction.name}</h4>
            </div>
            <div className="text-right">
              <div className="text-xl font-bold text-foreground">
                {(prediction.confidence * 100).toFixed(1)}%
              </div>
            </div>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${prediction.confidence * 100}%` }}
              transition={{ duration: 0.8, delay: (index + 1) * 0.1 }}
              className="h-full rounded-full bg-primary/50"
            />
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
};

export default RagaResult;
