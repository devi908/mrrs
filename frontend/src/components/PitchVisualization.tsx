import { motion } from "framer-motion";
import { NoteInfo } from "@/lib/pitchDetection";

interface PitchVisualizationProps {
  history: { time: number; frequency: number; note: NoteInfo }[];
}

const PitchVisualization = ({ history }: PitchVisualizationProps) => {
  if (history.length < 2) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="p-6 rounded-2xl bg-card border border-border"
      >
        <h3 className="font-display text-xl text-foreground mb-4">📊 Pitch Contour</h3>
        <div className="h-48 flex items-center justify-center text-muted-foreground">
          Start pitch detection to see the contour visualization
        </div>
      </motion.div>
    );
  }

  const width = 600;
  const height = 200;
  const padding = 30;

  const freqs = history.map((h) => h.frequency);
  const minFreq = Math.min(...freqs) * 0.9;
  const maxFreq = Math.max(...freqs) * 1.1;
  const timeRange = history[history.length - 1].time - history[0].time || 1;

  const points = history.map((h) => {
    const x = padding + ((h.time - history[0].time) / timeRange) * (width - 2 * padding);
    const y = height - padding - ((h.frequency - minFreq) / (maxFreq - minFreq)) * (height - 2 * padding);
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(" L ")}`;

  // Collect unique swaras for y-axis labels
  const swaraLabels = new Map<string, number>();
  history.forEach((h) => {
    if (!swaraLabels.has(h.note.swara)) {
      swaraLabels.set(h.note.swara, h.frequency);
    }
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="p-6 rounded-2xl bg-card border border-border"
    >
      <h3 className="font-display text-xl text-foreground mb-4">📊 Pitch Contour</h3>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full max-w-[600px] mx-auto"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Grid lines for swaras */}
          {Array.from(swaraLabels.entries()).map(([swara, freq]) => {
            const y = height - padding - ((freq - minFreq) / (maxFreq - minFreq)) * (height - 2 * padding);
            return (
              <g key={swara}>
                <line
                  x1={padding} y1={y}
                  x2={width - padding} y2={y}
                  stroke="hsl(var(--muted))" strokeWidth="0.5" strokeDasharray="4,4"
                />
                <text x={4} y={y + 4} fill="hsl(var(--muted-foreground))" fontSize="10">
                  {swara}
                </text>
              </g>
            );
          })}

          {/* Pitch contour line */}
          <path
            d={pathD}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data points */}
          {history.slice(-50).map((h, i) => {
            const x = padding + ((h.time - history[0].time) / timeRange) * (width - 2 * padding);
            const y = height - padding - ((h.frequency - minFreq) / (maxFreq - minFreq)) * (height - 2 * padding);
            return (
              <circle
                key={i}
                cx={x} cy={y} r="2"
                fill="hsl(var(--accent))"
              />
            );
          })}
        </svg>
      </div>
    </motion.div>
  );
};

export default PitchVisualization;
