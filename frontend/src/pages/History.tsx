import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { getPredictionHistory, PredictionHistory as PredictionHistoryType } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { 
  Music, 
  ArrowLeft, 
  Clock, 
  FileAudio, 
  Loader2,
  Calendar,
  TrendingUp
} from "lucide-react";

const History = () => {
  const { user, loading: authLoading } = useAuth();
  const [predictions, setPredictions] = useState<PredictionHistoryType[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      fetchHistory();
    }
  }, [user]);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const result = await getPredictionHistory(20, 0);
      setPredictions(result.predictions);
      setTotal(result.total);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to load prediction history",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5 pointer-events-none" />
      
      <header className="relative z-10 border-b border-border/50 bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <Music className="w-6 h-6 text-primary" />
              <span className="font-display font-bold text-lg">Prediction History</span>
            </div>
          </div>
          <span className="text-sm text-muted-foreground">{total} predictions</span>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 relative z-10">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : predictions.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <FileAudio className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
            <h2 className="text-xl font-display font-semibold text-foreground mb-2">
              No Predictions Yet
            </h2>
            <p className="text-muted-foreground mb-6">
              Upload your first audio file to start recognizing ragas
            </p>
            <Link to="/">
              <Button>Upload Audio</Button>
            </Link>
          </motion.div>
        ) : (
          <div className="grid gap-4">
            {predictions.map((prediction, index) => (
              <motion.div
                key={prediction.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-6 hover:border-primary/30 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-2xl font-display font-bold text-primary">
                        {prediction.predicted_raga}
                      </span>
                      <span className="px-2 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                        {(prediction.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <FileAudio className="w-4 h-4" />
                        {prediction.audio_uploads?.original_filename || "Unknown file"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {prediction.processing_time_ms 
                          ? `${prediction.processing_time_ms}ms` 
                          : "N/A"}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        {new Date(prediction.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    {prediction.model_versions && (
                      <div className="mt-2 text-xs text-muted-foreground">
                        Model: {prediction.model_versions.name} v{prediction.model_versions.version} ({prediction.model_versions.model_type})
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-1 text-sm">
                      <TrendingUp className="w-4 h-4 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        {prediction.status === "completed" ? "Completed" : prediction.status}
                      </span>
                    </div>
                  </div>
                </div>

                {prediction.all_predictions && prediction.all_predictions.length > 1 && (
                  <div className="mt-4 pt-4 border-t border-border/50">
                    <p className="text-xs text-muted-foreground mb-2">Other predictions:</p>
                    <div className="flex flex-wrap gap-2">
                      {prediction.all_predictions.slice(1, 4).map((pred: any, i: number) => (
                        <span 
                          key={i}
                          className="px-2 py-1 rounded-md bg-muted/50 text-xs text-muted-foreground"
                        >
                          {pred.raga}: {(pred.confidence * 100).toFixed(1)}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default History;
