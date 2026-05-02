import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, CheckCircle2, XCircle, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { detectPitch, frequencyToNote, NoteInfo } from "@/lib/pitchDetection";

interface PracticeFeedbackProps {
  baseFrequency: number;
  allowedSwaras: string[];
  ragaName: string;
}

const PracticeFeedback = ({ baseFrequency, allowedSwaras, ragaName }: PracticeFeedbackProps) => {
  const [isListening, setIsListening] = useState(false);
  const [currentNote, setCurrentNote] = useState<NoteInfo | null>(null);
  const [currentFreq, setCurrentFreq] = useState<number | null>(null);
  const [noteHistory, setNoteHistory] = useState<{ swara: string; correct: boolean; time: number }[]>([]);
  const [stats, setStats] = useState({ correct: 0, incorrect: 0, total: 0 });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const lastNoteRef = useRef<string>("");
  const lastNoteTimeRef = useRef<number>(0);

  const isNoteInRaga = useCallback((swara: string): boolean => {
    // Normalize swara names for comparison
    const normalizedSwara = swara.replace("'", "");
    return allowedSwaras.some(s => s.replace("'", "") === normalizedSwara);
  }, [allowedSwaras]);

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

      const buffer = new Float32Array(analyser.fftSize);

      const detect = () => {
        analyser.getFloatTimeDomainData(buffer);
        const freq = detectPitch(buffer, ctx.sampleRate);

        if (freq && freq > 50 && freq < 2000) {
          const note = frequencyToNote(freq, baseFrequency);
          setCurrentFreq(freq);
          setCurrentNote(note);

          // Only log a new note if it changed or enough time passed
          const now = Date.now();
          if (note.swara !== lastNoteRef.current || now - lastNoteTimeRef.current > 800) {
            const correct = isNoteInRaga(note.swara);
            lastNoteRef.current = note.swara;
            lastNoteTimeRef.current = now;

            setNoteHistory(prev => {
              const updated = [...prev, { swara: note.swara, correct, time: now }];
              return updated.slice(-20); // Keep last 20
            });

            setStats(prev => ({
              correct: prev.correct + (correct ? 1 : 0),
              incorrect: prev.incorrect + (correct ? 0 : 1),
              total: prev.total + 1,
            }));
          }
        } else {
          setCurrentFreq(null);
          setCurrentNote(null);
        }

        rafRef.current = requestAnimationFrame(detect);
      };

      detect();
      setIsListening(true);
      setNoteHistory([]);
      setStats({ correct: 0, incorrect: 0, total: 0 });
    } catch (err) {
      console.error("Microphone access denied:", err);
    }
  }, [baseFrequency, isNoteInRaga]);

  const stopListening = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    audioCtxRef.current?.close();
    setIsListening(false);
    setCurrentNote(null);
    setCurrentFreq(null);
  }, []);

  useEffect(() => {
    return () => { stopListening(); };
  }, [stopListening]);

  const isCorrect = currentNote ? isNoteInRaga(currentNote.swara) : null;
  const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="p-6 rounded-2xl bg-card border border-border"
    >
      <h3 className="font-display text-xl text-foreground mb-2">🎤 Practice Feedback</h3>
      <p className="text-sm text-muted-foreground mb-4">
        Sing notes of <span className="text-primary font-semibold">{ragaName}</span> and get real-time feedback
      </p>

      <Button
        variant={isListening ? "destructive" : "default"}
        size="lg"
        onClick={isListening ? stopListening : startListening}
        className="w-full mb-6"
      >
        {isListening ? (
          <><MicOff className="w-4 h-4 mr-2" /> Stop Practice</>
        ) : (
          <><Mic className="w-4 h-4 mr-2" /> Start Practice</>
        )}
      </Button>

      {isListening && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          {/* Current note display */}
          <div className="text-center py-6">
            {currentNote ? (
              <motion.div
                key={currentNote.swara}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="space-y-2"
              >
                <div className={`text-7xl font-display font-bold ${
                  isCorrect ? "text-green-400" : "text-destructive"
                }`}>
                  {currentNote.swara}
                </div>
                <div className="text-lg text-muted-foreground">
                  {currentNote.western}{currentNote.octave} • {currentFreq?.toFixed(1)} Hz
                </div>
                <div className="flex items-center justify-center gap-2 mt-2">
                  {isCorrect ? (
                    <span className="flex items-center gap-1 text-green-400 font-medium">
                      <CheckCircle2 className="w-5 h-5" /> In Raga
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-destructive font-medium">
                      <XCircle className="w-5 h-5" /> Not in Raga
                    </span>
                  )}
                </div>

                {/* Tuning meter */}
                <div className="mt-4 relative h-3 rounded-full bg-muted overflow-hidden mx-auto max-w-xs">
                  <div className="absolute inset-y-0 left-1/2 w-0.5 bg-foreground/30 z-10" />
                  <motion.div
                    className={`absolute inset-y-0 w-3 rounded-full ${isCorrect ? "bg-green-400" : "bg-destructive"}`}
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
              </motion.div>
            ) : (
              <div className="text-muted-foreground">
                <div className="text-4xl mb-2">🎵</div>
                Listening... Sing a note
              </div>
            )}
          </div>

          {/* Note history trail */}
          {noteHistory.length > 0 && (
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-2">Note Trail</div>
              <div className="flex flex-wrap gap-1.5">
                <AnimatePresence>
                  {noteHistory.map((entry, i) => (
                    <motion.div
                      key={`${entry.time}-${i}`}
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
                        entry.correct
                          ? "bg-green-400/10 border-green-400/30 text-green-400"
                          : "bg-destructive/10 border-destructive/30 text-destructive"
                      }`}
                    >
                      {entry.swara}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Stats */}
          {stats.total > 0 && (
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-400">{stats.correct}</div>
                <div className="text-xs text-muted-foreground">Correct</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-destructive">{stats.incorrect}</div>
                <div className="text-xs text-muted-foreground">Incorrect</div>
              </div>
              <div className="text-center">
                <div className={`text-2xl font-bold ${accuracy >= 70 ? "text-green-400" : accuracy >= 40 ? "text-accent" : "text-destructive"}`}>
                  {accuracy}%
                </div>
                <div className="text-xs text-muted-foreground">Accuracy</div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
};

export default PracticeFeedback;
