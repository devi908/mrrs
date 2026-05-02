import { useState } from "react";
import { motion } from "framer-motion";
import { Music2, Clock, Heart, Info } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RAGA_SCALES } from "@/lib/pitchDetection";

interface RagaScaleDisplayProps {
  detectedRaga?: string;
}

const RagaScaleDisplay = ({ detectedRaga }: RagaScaleDisplayProps) => {
  const [selectedRaga, setSelectedRaga] = useState(detectedRaga || "Yaman");
  const raga = RAGA_SCALES[selectedRaga];

  if (!raga) return null;

  const arohaNodes = raga.aroha.split(" ");
  const avarohaNodes = raga.avaroha.split(" ");

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="p-6 rounded-2xl bg-card border border-border"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-display text-xl text-foreground">🎶 Raga Scale</h3>
        <Select value={selectedRaga} onValueChange={setSelectedRaga}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.keys(RAGA_SCALES).map((name) => (
              <SelectItem key={name} value={name}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-6">
        {/* Aroha */}
        <div>
          <div className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
            <span className="text-primary">↑</span> Ārohana (Ascending)
          </div>
          <div className="flex flex-wrap gap-2">
            {arohaNodes.map((node, i) => (
              <motion.div
                key={`a-${i}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="px-4 py-2 rounded-xl bg-primary/10 border border-primary/20 text-foreground font-medium text-lg"
              >
                {node}
              </motion.div>
            ))}
          </div>
        </div>

        {/* Avaroha */}
        <div>
          <div className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
            <span className="text-accent">↓</span> Avarohana (Descending)
          </div>
          <div className="flex flex-wrap gap-2">
            {avarohaNodes.map((node, i) => (
              <motion.div
                key={`v-${i}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="px-4 py-2 rounded-xl bg-accent/10 border border-accent/20 text-foreground font-medium text-lg"
              >
                {node}
              </motion.div>
            ))}
          </div>
        </div>

        {/* Raga details */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Info className="w-3 h-3" /> Thaat
            </div>
            <div className="text-sm font-medium text-foreground">{raga.thaat}</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Music2 className="w-3 h-3" /> Vadi / Samvadi
            </div>
            <div className="text-sm font-medium text-foreground">{raga.vadi} / {raga.samvadi}</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" /> Time
            </div>
            <div className="text-sm font-medium text-foreground">{raga.time}</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Heart className="w-3 h-3" /> Mood
            </div>
            <div className="text-sm font-medium text-foreground">{raga.mood}</div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default RagaScaleDisplay;
