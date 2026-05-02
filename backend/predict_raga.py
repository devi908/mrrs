import torch; import librosa; import numpy as np; import os; import sys; import warnings; from argparse import ArgumentParser; import torch.nn as nn
warnings.filterwarnings("ignore")
SAMPLE_RATE = 16000; CHUNK_LENGTH_SEC = 5.0; CHUNK_SAMPLES = int(SAMPLE_RATE * CHUNK_LENGTH_SEC); N_MELS = 128; HOP_LENGTH = 512
CLASS_MAPPING = {0: 'Adana', 1: 'Asavari', 2: 'Bhoopali', 3: 'Darbari', 4: 'Desh', 5: 'Desi', 6: 'Hindol', 7: 'Jaunpuri', 8: 'Jhinjhoti', 9: 'Kedar', 10: 'Khamaj', 11: 'Rageshree', 12: 'Sorath', 13: 'Yaman Kalyan', 14: 'Yaman or Kalyan', 15: 'suddha kalyan'}

class CNNLSTM_Attention(nn.Module):
    def __init__(self, num_classes):
        super(CNNLSTM_Attention, self).__init__()
        self.conv1 = nn.Conv2d(1, 32, kernel_size=3, padding=1); self.bn1 = nn.BatchNorm2d(32)
        self.pool1 = nn.MaxPool2d(kernel_size=(2, 1)); self.drop2d_1 = nn.Dropout2d(0.25)
        self.conv2 = nn.Conv2d(32, 64, kernel_size=3, padding=1); self.bn2 = nn.BatchNorm2d(64)
        self.pool2 = nn.MaxPool2d(kernel_size=(2, 1)); self.drop2d_2 = nn.Dropout2d(0.25)
        self.conv3 = nn.Conv2d(64, 128, kernel_size=3, padding=1); self.bn3 = nn.BatchNorm2d(128)
        self.pool3 = nn.MaxPool2d(kernel_size=(4, 2))  # hybrid: freq/4, time/2
        # freq=9, time~78; LSTM input=128*9=1152
        self.lstm = nn.LSTM(input_size=128*9, hidden_size=128, num_layers=2, batch_first=True, bidirectional=True, dropout=0.4)
        self.attention = nn.Linear(256, 1); self.fc1 = nn.Linear(256, 128); self.fc2 = nn.Linear(128, num_classes); self.dropout = nn.Dropout(0.5)
    def forward(self, x):
        x = self.drop2d_1(self.pool1(torch.relu(self.bn1(self.conv1(x))))); x = self.drop2d_2(self.pool2(torch.relu(self.bn2(self.conv2(x))))); x = self.pool3(torch.relu(self.bn3(self.conv3(x))))
        b, c, h, t = x.size(); x = x.view(b, c * h, t).permute(0, 2, 1); lstm_out, _ = self.lstm(x)
        attn_weights = torch.softmax(self.attention(lstm_out).squeeze(-1), dim=-1); context = torch.bmm(attn_weights.unsqueeze(1), lstm_out).squeeze(1)
        out = self.dropout(torch.relu(self.fc1(context))); out = self.fc2(out); return out

def extract_swara_matrix(y, sr):
    try:
        y_harmonic, _ = librosa.effects.hpss(y)
        chroma = librosa.feature.chroma_cens(y=y_harmonic, sr=sr, hop_length=HOP_LENGTH)
        mel = librosa.feature.melspectrogram(y=y_harmonic, sr=sr, n_mels=N_MELS, hop_length=HOP_LENGTH)
        mel_db = librosa.power_to_db(mel, ref=np.max)
        rms = librosa.feature.rms(y=y_harmonic, hop_length=HOP_LENGTH)
        zcr = librosa.feature.zero_crossing_rate(y=y_harmonic, hop_length=HOP_LENGTH)
        cent = librosa.feature.spectral_centroid(y=y_harmonic, sr=sr, hop_length=HOP_LENGTH)
        roll = librosa.feature.spectral_rolloff(y=y_harmonic, sr=sr, hop_length=HOP_LENGTH)
        rms = rms / (np.max(rms) + 1e-6); zcr = zcr / (np.max(zcr) + 1e-6); cent = cent / (sr/2); roll = roll / (sr/2)
        return np.vstack([mel_db, chroma, rms, zcr, cent, roll]) 
    except Exception: return None

def predict(audio_path, model_path, duration=None, device='cpu'):
    model = CNNLSTM_Attention(num_classes=len(CLASS_MAPPING)).to(device)
    model.load_state_dict(torch.load(model_path, map_location=device)); model.eval()
    print(f"Loading {audio_path}..."); y, sr = librosa.load(audio_path, sr=SAMPLE_RATE, duration=duration); y, _ = librosa.effects.trim(y)
    
    non_mute_intervals = librosa.effects.split(y, top_db=30)
    if len(non_mute_intervals) > 0:
        y = np.concatenate([y[s:e] for s, e in non_mute_intervals])
        
    print("Extracting multi-feature matrix with Swara dynamics + Test-Time Augmentation...")
    all_probs = []
    step = CHUNK_SAMPLES // 2
    TTA_SHIFTS = [-2, 0, 2]  # pitch roll in frequency bins
    for start in range(0, len(y) - CHUNK_SAMPLES, step):
        chunk = y[start:start + CHUNK_SAMPLES]
        matrix = extract_swara_matrix(chunk, sr)
        if matrix is not None:
            chunk_probs = []
            base_tensor = torch.tensor(matrix, dtype=torch.float32).unsqueeze(0).unsqueeze(0).to(device)
            for shift in TTA_SHIFTS:
                # Roll frequency bins to simulate different singer tonics
                t = torch.roll(base_tensor, shifts=shift, dims=2) if shift != 0 else base_tensor
                with torch.no_grad():
                    probs = torch.softmax(model(t), dim=1).squeeze(0).cpu().numpy()
                    chunk_probs.append(probs)
            all_probs.append(np.mean(chunk_probs, axis=0))  # average TTA predictions
                
    if not all_probs: print("Audio too short or silent for Swara analysis."); return
    
    mean_probs = np.mean(all_probs, axis=0)
    top3_indices = np.argsort(mean_probs)[::-1][:3]
    
    print(f"\n--- Top 3 Multi-Feature Predictions (Swara+TTA, {len(all_probs)} chunks analyzed) ---")
    for i, idx in enumerate(top3_indices):
        medal = "🥇" if i == 0 else "🥈" if i == 1 else "🥉"
        print(f"{medal} {CLASS_MAPPING[idx]}: {mean_probs[idx]*100:.2f}%")

if __name__ == "__main__":
    parser = ArgumentParser(); parser.add_argument("audio"); parser.add_argument("--model", default="best_raga_model.pth"); parser.add_argument("--duration", type=float, default=None); args = parser.parse_args()
    if not os.path.exists(args.audio): print(f"File {args.audio} not found."); sys.exit(1)
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    if not os.path.exists(args.model): print(f"Wait for Model to finish training, or specify another path.")
    else: predict(args.audio, args.model, args.duration, device)
