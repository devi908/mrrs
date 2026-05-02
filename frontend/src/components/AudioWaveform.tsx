import { motion } from "framer-motion";

interface AudioWaveformProps {
  isActive?: boolean;
  className?: string;
}

const AudioWaveform = ({ isActive = false, className = "" }: AudioWaveformProps) => {
  const bars = 40;
  
  return (
    <div className={`flex items-center justify-center gap-[2px] h-20 ${className}`}>
      {Array.from({ length: bars }).map((_, i) => (
        <motion.div
          key={i}
          className="w-1 rounded-full bg-gradient-to-t from-primary to-accent"
          initial={{ height: 8 }}
          animate={isActive ? {
            height: [8, Math.random() * 60 + 20, 8],
          } : { height: 8 }}
          transition={{
            duration: 0.5,
            repeat: isActive ? Infinity : 0,
            delay: i * 0.02,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
};

export default AudioWaveform;
