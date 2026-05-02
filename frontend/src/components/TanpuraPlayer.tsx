import { useState, useRef, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import { Play, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TANPURA_TUNINGS, TanpuraTuning } from "@/lib/pitchDetection";

interface TanpuraPlayerProps {
  onBaseFrequencyChange?: (freq: number) => void;
}

const TanpuraPlayer = ({ onBaseFrequencyChange }: TanpuraPlayerProps) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [tuning, setTuning] = useState<TanpuraTuning>("C");
  const [volume, setVolume] = useState(0.5);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorsRef = useRef<OscillatorNode[]>([]);
  const gainRef = useRef<GainNode | null>(null);

  const startTanpura = useCallback(() => {
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = volume * 0.3;
    masterGain.connect(ctx.destination);
    gainRef.current = masterGain;

    const { sa, pa } = TANPURA_TUNINGS[tuning];

    // 4-string tanpura: Pa, Sa, Sa, Sa (lower octave)
    const frequencies = [pa, sa, sa, sa / 2];
    const oscs: OscillatorNode[] = [];

    frequencies.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();

      // Create rich harmonic drone sound
      osc.type = "sine";
      osc.frequency.value = freq;

      // Add subtle vibrato
      const vibrato = ctx.createOscillator();
      const vibratoGain = ctx.createGain();
      vibrato.frequency.value = 0.2 + i * 0.05;
      vibratoGain.gain.value = freq * 0.002;
      vibrato.connect(vibratoGain);
      vibratoGain.connect(osc.frequency);
      vibrato.start();

      // Stagger string plucks
      oscGain.gain.value = 0;
      oscGain.gain.setValueAtTime(0, ctx.currentTime + i * 0.8);
      oscGain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + i * 0.8 + 0.1);
      oscGain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + i * 0.8 + 2);

      // Create repeating pluck pattern
      const pluckInterval = 3.2;
      for (let j = 0; j < 100; j++) {
        const t = ctx.currentTime + i * 0.8 + j * pluckInterval;
        oscGain.gain.setValueAtTime(0.05, t);
        oscGain.gain.linearRampToValueAtTime(0.25, t + 0.05);
        oscGain.gain.exponentialRampToValueAtTime(0.05, t + pluckInterval - 0.1);
      }

      osc.connect(oscGain);
      oscGain.connect(masterGain);

      // Add harmonics
      const harmonic = ctx.createOscillator();
      const harmonicGain = ctx.createGain();
      harmonic.type = "sine";
      harmonic.frequency.value = freq * 2;
      harmonicGain.gain.value = 0.03;
      harmonic.connect(harmonicGain);
      harmonicGain.connect(masterGain);
      harmonic.start();

      osc.start();
      oscs.push(osc, harmonic, vibrato);
    });

    oscillatorsRef.current = oscs;
    onBaseFrequencyChange?.(sa);
  }, [tuning, volume, onBaseFrequencyChange]);

  const stopTanpura = useCallback(() => {
    oscillatorsRef.current.forEach((osc) => {
      try { osc.stop(); } catch {}
    });
    oscillatorsRef.current = [];
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
  }, []);

  const togglePlay = () => {
    if (isPlaying) {
      stopTanpura();
    } else {
      startTanpura();
    }
    setIsPlaying(!isPlaying);
  };

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = volume * 0.3;
    }
  }, [volume]);

  useEffect(() => {
    return () => { stopTanpura(); };
  }, [stopTanpura]);

  const handleTuningChange = (val: string) => {
    const wasPlaying = isPlaying;
    if (wasPlaying) stopTanpura();
    setTuning(val as TanpuraTuning);
    if (wasPlaying) {
      setTimeout(() => {
        startTanpura();
      }, 100);
    } else {
      onBaseFrequencyChange?.(TANPURA_TUNINGS[val as TanpuraTuning].sa);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 rounded-2xl bg-card border border-border"
    >
      <h3 className="font-display text-xl text-foreground mb-4">🎵 Tanpura Droid</h3>

      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <Button
            variant={isPlaying ? "destructive" : "default"}
            size="lg"
            onClick={togglePlay}
            className="min-w-[120px]"
          >
            {isPlaying ? (
              <><Square className="w-4 h-4 mr-2" /> Stop</>
            ) : (
              <><Play className="w-4 h-4 mr-2" /> Play</>
            )}
          </Button>

          <Select value={tuning} onValueChange={handleTuningChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.keys(TANPURA_TUNINGS).map((key) => (
                <SelectItem key={key} value={key}>{key}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-3">
          <Volume2 className="w-4 h-4 text-muted-foreground" />
          <Slider
            value={[volume]}
            onValueChange={(v) => setVolume(v[0])}
            min={0}
            max={1}
            step={0.01}
            className="flex-1"
          />
        </div>

        {isPlaying && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center justify-center gap-[3px] h-12"
          >
            {Array.from({ length: 20 }).map((_, i) => (
              <motion.div
                key={i}
                className="w-1 rounded-full bg-primary"
                animate={{ height: [4, Math.random() * 30 + 10, 4] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.08 }}
              />
            ))}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default TanpuraPlayer;
