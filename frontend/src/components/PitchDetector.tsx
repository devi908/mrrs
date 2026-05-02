import { useState, useRef, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { Mic, MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { detectPitch, frequencyToNote, NoteInfo } from "@/lib/pitchDetection";

interface PitchDetectorProps {
  baseFrequency?: number;
  onPitchHistory?: (history: { time: number; frequency: number; note: NoteInfo }[]) => void;
}

const PitchDetector = ({ baseFrequency = 261.63, onPitchHistory }: PitchDetectorProps) => {
  const [isListening, setIsListening] = useState(false);
  const [currentNote, setCurrentNote] = useState<NoteInfo | null>(null);
  const [currentFreq, setCurrentFreq] = useState<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const historyRef = useRef<{ time: number; frequency: number; note: NoteInfo }[]>([]);
  const startTimeRef = useRef<number>(0);

  const startListening = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);
      analyserRef.current = analyser;
      startTimeRef.current = Date.now();
      historyRef.current = [];

      const buffer = new Float32Array(analyser.fftSize);

      const detect = () => {
        analyser.getFloatTimeDomainData(buffer);
        const freq = detectPitch(buffer, ctx.sampleRate);

        if (freq && freq > 50 && freq < 2000) {
          const note = frequencyToNote(freq, baseFrequency);
          setCurrentFreq(freq);
          setCurrentNote(note);
          historyRef.current.push({
            time: (Date.now() - startTimeRef.current) / 1000,
            frequency: freq,
            note,
          });
          // Keep last 300 points
          if (historyRef.current.length > 300) {
            historyRef.current = historyRef.current.slice(-300);
          }
          onPitchHistory?.(historyRef.current);
        } else {
          setCurrentFreq(null);
          setCurrentNote(null);
        }

        rafRef.current = requestAnimationFrame(detect);
      };

      detect();
      setIsListening(true);
    } catch (err) {
      console.error("Microphone access denied:", err);
    }
  }, [baseFrequency, onPitchHistory]);

  const stopListening = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioCtxRef.current?.close();
    setIsListening(false);
    setCurrentNote(null);
    setCurrentFreq(null);
  }, []);

  useEffect(() => {
    return () => { stopListening(); };
  }, [stopListening]);

  const getCentsColor = (cents: number) => {
    const absCents = Math.abs(cents);
    if (absCents < 10) return "text-green-400";
    if (absCents < 25) return "text-accent";
    return "text-destructive";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="p-6 rounded-2xl bg-card border border-border"
    >
      <h3 className="font-display text-xl text-foreground mb-4">🎤 Pitch Detector</h3>

      <div className="space-y-4">
        <Button
          variant={isListening ? "destructive" : "default"}
          size="lg"
          onClick={isListening ? stopListening : startListening}
          className="w-full"
        >
          {isListening ? (
            <><MicOff className="w-4 h-4 mr-2" /> Stop Listening</>
          ) : (
            <><Mic className="w-4 h-4 mr-2" /> Start Pitch Detection</>
          )}
        </Button>

        {isListening && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-6"
          >
            {currentNote ? (
              <>
                <div className="text-6xl font-display font-bold text-gradient mb-2">
                  {currentNote.swara}
                </div>
                <div className="text-lg text-muted-foreground">
                  {currentNote.western}{currentNote.octave}
                </div>
                <div className="text-2xl font-bold text-foreground mt-2">
                  {currentFreq?.toFixed(1)} Hz
                </div>
                <div className={`text-sm font-medium mt-1 ${getCentsColor(currentNote.centsOff)}`}>
                  {currentNote.centsOff > 0 ? "+" : ""}{currentNote.centsOff} cents
                </div>

                {/* Tuning meter */}
                <div className="mt-4 relative h-4 rounded-full bg-muted overflow-hidden mx-auto max-w-xs">
                  <div className="absolute inset-y-0 left-1/2 w-0.5 bg-foreground/30 z-10" />
                  <motion.div
                    className="absolute inset-y-0 w-3 rounded-full bg-primary"
                    animate={{ left: `${50 + currentNote.centsOff / 2}%` }}
                    transition={{ type: "spring", stiffness: 300 }}
                    style={{ transform: "translateX(-50%)" }}
                  />
                </div>
                <div className="flex justify-between text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                  <span>♭ Flat</span>
                  <span>In Tune</span>
                  <span>Sharp ♯</span>
                </div>
              </>
            ) : (
              <div className="text-muted-foreground">
                <div className="text-4xl mb-2">🎵</div>
                Listening... Play or sing a note
              </div>
            )}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default PitchDetector;
