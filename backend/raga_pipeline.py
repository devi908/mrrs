import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import torchaudio

import os
import glob
import numpy as np
import librosa
import warnings
import sys
from tqdm import tqdm
from argparse import ArgumentParser
import hashlib

warnings.filterwarnings("ignore")

SAMPLE_RATE = 16000
CHUNK_LENGTH_SEC = 5.0
CHUNK_SAMPLES = int(SAMPLE_RATE * CHUNK_LENGTH_SEC)
N_MELS = 128
HOP_LENGTH = 512
CACHE_DIR = "/home/tinkerspace/Downloads/RAGA_CACHE"
WORKSPACE_DIR = "/home/tinkerspace/Downloads/MUSIC_RAGA_APP (copy)"

# Model Definition
class CNNLSTM_Attention(nn.Module):
    def __init__(self, num_classes):
        super(CNNLSTM_Attention, self).__init__()
        self.conv1 = nn.Conv2d(1, 32, kernel_size=3, padding=1)
        self.bn1 = nn.BatchNorm2d(32)
        # Hybrid pool: (freq÷2, time÷1) → preserves time for first 2 layers
        self.pool1 = nn.MaxPool2d(kernel_size=(2, 1))
        self.drop2d_1 = nn.Dropout2d(0.25)
        
        self.conv2 = nn.Conv2d(32, 64, kernel_size=3, padding=1)
        self.bn2 = nn.BatchNorm2d(64)
        self.pool2 = nn.MaxPool2d(kernel_size=(2, 1))
        self.drop2d_2 = nn.Dropout2d(0.25)
        
        self.conv3 = nn.Conv2d(64, 128, kernel_size=3, padding=1)
        self.bn3 = nn.BatchNorm2d(128)
        # Last pool: (freq÷4, time÷2) → reduces sequence to ~78 steps, less overfitting
        self.pool3 = nn.MaxPool2d(kernel_size=(4, 2))
        
        # After pools: freq=144/(2*2*4)=9, time=157//2=78
        # LSTM input: 128 * 9 = 1152, seq_len ≈ 78
        # Smaller hidden=128 to reduce capacity and match dataset size
        self.lstm = nn.LSTM(input_size=128 * 9, hidden_size=128, num_layers=2,
                            batch_first=True, bidirectional=True, dropout=0.4)
        
        self.attention = nn.Linear(256, 1)  # 128*2 bidirectional
        self.fc1 = nn.Linear(256, 128)
        self.fc2 = nn.Linear(128, num_classes)
        self.dropout = nn.Dropout(0.5)

    def forward(self, x):
        x = self.drop2d_1(self.pool1(torch.relu(self.bn1(self.conv1(x)))))
        x = self.drop2d_2(self.pool2(torch.relu(self.bn2(self.conv2(x)))))
        x = self.pool3(torch.relu(self.bn3(self.conv3(x))))
        b, c, h, t = x.size()
        x = x.view(b, c * h, t).permute(0, 2, 1)  # (batch, time_steps, features)
        
        lstm_out, _ = self.lstm(x)
        
        attn_weights = torch.softmax(self.attention(lstm_out).squeeze(-1), dim=-1)
        context = torch.bmm(attn_weights.unsqueeze(1), lstm_out).squeeze(1)
        
        out = self.dropout(torch.relu(self.fc1(context)))
        out = self.fc2(out)
        return out

class RagaDataset(Dataset):
    def __init__(self, file_paths, labels_dict):
        self.file_paths = file_paths
        self.labels_dict = labels_dict
    def __len__(self):
        return len(self.file_paths)
    def __getitem__(self, idx):
        path = self.file_paths[idx]
        mel_spec = torch.load(path)
        class_name = os.path.basename(os.path.dirname(path))
        label = self.labels_dict[class_name]
        return mel_spec, label

def extract_vocal_and_mel(y, sr):
    try:
        y_harmonic, _ = librosa.effects.hpss(y)
        chroma = librosa.feature.chroma_cens(y=y_harmonic, sr=sr, hop_length=HOP_LENGTH)
        mel = librosa.feature.melspectrogram(y=y_harmonic, sr=sr, n_mels=N_MELS, hop_length=HOP_LENGTH)
        mel_db = librosa.power_to_db(mel, ref=np.max)
        rms = librosa.feature.rms(y=y_harmonic, hop_length=HOP_LENGTH)
        zcr = librosa.feature.zero_crossing_rate(y=y_harmonic, hop_length=HOP_LENGTH)
        cent = librosa.feature.spectral_centroid(y=y_harmonic, sr=sr, hop_length=HOP_LENGTH)
        roll = librosa.feature.spectral_rolloff(y=y_harmonic, sr=sr, hop_length=HOP_LENGTH)
        rms = rms / (np.max(rms) + 1e-6); zcr = zcr / (np.max(zcr) + 1e-6)
        cent = cent / (sr/2); roll = roll / (sr/2)
        feature_matrix = np.vstack([mel_db, chroma, rms, zcr, cent, roll]) 
        return feature_matrix
    except Exception: return None

def preprocess_dataset(quick_test=False):
    os.makedirs(CACHE_DIR, exist_ok=True)
    existing_chunks = glob.glob(os.path.join(CACHE_DIR, "*", "*.pt"))
    if len(existing_chunks) > 1000 and not quick_test:
        print(f"Found {len(existing_chunks)} chunks in cache. Skipping preprocessing...", flush=True)
        all_mp3s = glob.glob(f"{WORKSPACE_DIR}/*/*/*.mp3")
        classes = sorted(list(set([os.path.basename(os.path.dirname(f)) for f in all_mp3s])))
        return classes

    all_mp3s = glob.glob(f"{WORKSPACE_DIR}/*/*/*.mp3")
    if quick_test: all_mp3s = all_mp3s[:5]
    print(f"Preprocessing & Chunking {len(all_mp3s)} files...", flush=True)
    classes = sorted(list(set([os.path.basename(os.path.dirname(f)) for f in all_mp3s])))
    for c in classes: os.makedirs(os.path.join(CACHE_DIR, c), exist_ok=True)
    
    for file_path in tqdm(all_mp3s):
        try:
            file_hash = hashlib.md5(file_path.encode()).hexdigest()
            class_name = os.path.basename(os.path.dirname(file_path))
            if any(glob.glob(os.path.join(CACHE_DIR, class_name, f"{file_hash}_*.pt"))): continue
            y, sr = librosa.load(file_path, sr=SAMPLE_RATE, duration=60.0 if quick_test else None)
            y, _ = librosa.effects.trim(y)
            non_mute_intervals = librosa.effects.split(y, top_db=30)
            if len(non_mute_intervals) > 0:
                y = np.concatenate([y[start:end] for start, end in non_mute_intervals])
            f_chunk_idx = 0
            for start in range(0, len(y) - CHUNK_SAMPLES, CHUNK_SAMPLES):
                chunk = y[start:start + CHUNK_SAMPLES]
                mel_db = extract_vocal_and_mel(chunk, sr)
                if mel_db is not None:
                    mel_tensor = torch.tensor(mel_db, dtype=torch.float32).unsqueeze(0)
                    torch.save(mel_tensor, os.path.join(CACHE_DIR, class_name, f"{file_hash}_{f_chunk_idx}.pt"))
                    f_chunk_idx += 1
        except Exception: pass
    return classes

def train_model(classes, epochs=120, batch_size=32, device='cuda', finetune_model=None):
    print("Preparing Dataloaders (Stratified File-Level Split)...", flush=True)
    all_pt_files = glob.glob(os.path.join(CACHE_DIR, "*", "*.pt"))
    train_files = []; val_files = []
    
    for c in classes:
        c_files = [f for f in all_pt_files if f"/{c}/" in f]
        c_hashes = list(set([os.path.basename(f).split('_')[0] for f in c_files]))
        np.random.shuffle(c_hashes)
        split_idx = int(0.8 * len(c_hashes))
        train_hashes = set(c_hashes[:split_idx])
        train_files.extend([f for f in c_files if os.path.basename(f).split('_')[0] in train_hashes])
        val_files.extend([f for f in c_files if os.path.basename(f).split('_')[0] not in train_hashes])
    
    labels_dict = {c: i for i, c in enumerate(classes)}
    train_dataset = RagaDataset(train_files, labels_dict); val_dataset = RagaDataset(val_files, labels_dict)
    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, num_workers=4, pin_memory=True)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=4, pin_memory=True)

    print(f"Sources: {len(train_files)} Train Chunks | {len(val_files)} Val Chunks", flush=True)
    model = CNNLSTM_Attention(num_classes=len(classes)).to(device)
    if finetune_model and os.path.exists(finetune_model):
        print(f"Loading Base Knowledge from: {finetune_model}", flush=True)
        model.load_state_dict(torch.load(finetune_model, map_location=device))
        lr = 1e-5
    else: lr = 1e-4

    # Label smoothing: prevents model from being 100% confident on similar-sounding ragas
    criterion = nn.CrossEntropyLoss(label_smoothing=0.1)
    optimizer = optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingWarmRestarts(optimizer, T_0=20, T_mult=2)
    scaler = torch.cuda.amp.GradScaler(enabled=(device == 'cuda'))
    # Larger masks = more aggressive augmentation = better generalization
    freq_mask = torchaudio.transforms.FrequencyMasking(freq_mask_param=30).to(device)
    time_mask = torchaudio.transforms.TimeMasking(time_mask_param=60).to(device)

    best_acc = 0.0
    for epoch in range(epochs):
        model.train()
        train_loss = 0.0; correct = 0; total = 0
        for data, labels in tqdm(train_loader, desc=f"Epoch {epoch+1}/{epochs}"):
            data, labels = data.to(device), labels.to(device)
            optimizer.zero_grad()
            with torch.cuda.amp.autocast(enabled=(device == 'cuda')):
                roll_shift = np.random.randint(-4, 5)
                if roll_shift != 0: data = torch.roll(data, shifts=roll_shift, dims=2)
                data = freq_mask(data); data = time_mask(data)
                outputs = model(data); loss = criterion(outputs, labels)
            scaler.scale(loss).backward(); scaler.step(optimizer); scaler.update()
            train_loss += loss.item(); _, predicted = outputs.max(1)
            total += labels.size(0); correct += predicted.eq(labels).sum().item()
        
        scheduler.step()    
        train_acc = 100. * correct / total
        model.eval(); val_loss = 0.0; correct = 0; total = 0
        with torch.no_grad():
            for data, labels in val_loader:
                data, labels = data.to(device), labels.to(device)
                with torch.cuda.amp.autocast(enabled=(device == 'cuda')):
                    outputs = model(data); loss = criterion(outputs, labels)
                val_loss += loss.item(); _, predicted = outputs.max(1)
                total += labels.size(0); correct += predicted.eq(labels).sum().item()
        val_acc = 100. * correct / total
        print(f"Epoch {epoch+1} - T-Acc: {train_acc:.2f}% - V-Acc: {val_acc:.2f}%", flush=True)
        if val_acc > best_acc:
            best_acc = val_acc
            torch.save(model.state_dict(), os.path.join(WORKSPACE_DIR, "best_raga_model.pth"))
            print("Saved Best Raga Model!", flush=True)

if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--test", action="store_true")
    parser.add_argument("--epochs", type=int, default=120)
    parser.add_argument("--finetune", type=str, default="")
    args = parser.parse_args()
    
    # Bypass Bash Redirection Errors
    log_file = open(os.path.join(WORKSPACE_DIR, "finetune.log"), "w", buffering=1)
    sys.stdout = log_file
    sys.stderr = log_file

    classes = preprocess_dataset(quick_test=args.test)
    finetune_path = os.path.join(WORKSPACE_DIR, args.finetune) if args.finetune else None
    train_model(classes, epochs=args.epochs if not args.test else 2, finetune_model=finetune_path)

