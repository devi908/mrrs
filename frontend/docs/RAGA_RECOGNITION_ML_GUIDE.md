# 🎵 Raga Recognition System - Complete Implementation Guide

## Project Architecture

```
raga_recognition/
├── config/
│   └── config.yaml                 # Hyperparameters and paths
├── data/
│   ├── raw/                        # Original audio files
│   ├── processed/                  # Preprocessed features
│   └── splits/                     # Train/val/test splits
├── src/
│   ├── __init__.py
│   ├── preprocessing/
│   │   ├── __init__.py
│   │   ├── audio_loader.py         # Audio loading utilities
│   │   ├── feature_extractor.py    # MFCC, Chroma, etc.
│   │   └── augmentation.py         # Data augmentation
│   ├── models/
│   │   ├── __init__.py
│   │   ├── base_model.py           # Abstract base class
│   │   ├── ml_models.py            # SVM, Random Forest
│   │   ├── cnn_model.py            # CNN architecture
│   │   ├── lstm_model.py           # LSTM architecture
│   │   └── hybrid_model.py         # CNN-LSTM hybrid
│   ├── training/
│   │   ├── __init__.py
│   │   ├── trainer.py              # Training loop
│   │   └── evaluator.py            # Metrics and evaluation
│   └── utils/
│       ├── __init__.py
│       └── helpers.py              # Utility functions
├── api/
│   ├── main.py                     # FastAPI application
│   └── schemas.py                  # Pydantic models
├── notebooks/
│   └── exploration.ipynb           # EDA notebook
├── tests/
│   └── test_*.py                   # Unit tests
├── requirements.txt
└── README.md
```

---

## 1. Dataset Requirements

### Recommended Datasets
- **CompMusic Indian Art Music Dataset**
- **Raga Dataset by IIT Madras**
- **Custom collection from YouTube (with proper licensing)**

### Data Structure
```
data/raw/
├── Yaman/
│   ├── track_001.mp3
│   ├── track_002.mp3
│   └── ...
├── Bhairav/
│   ├── track_001.mp3
│   └── ...
└── [Other Ragas]/
```

### Minimum Requirements
- **Per raga**: 50-100 audio clips (5-30 seconds each)
- **Total ragas**: Start with 10-20 common ragas
- **Audio quality**: 16kHz+ sample rate, mono preferred
- **Duration**: 5-30 seconds per clip

---

## 2. Configuration (config/config.yaml)

```yaml
# Audio Processing
audio:
  sample_rate: 22050
  duration: 10  # seconds
  n_mels: 128
  n_mfcc: 13
  n_chroma: 12
  hop_length: 512
  n_fft: 2048

# Data
data:
  raw_path: "data/raw"
  processed_path: "data/processed"
  test_size: 0.2
  val_size: 0.1
  random_seed: 42

# Training
training:
  batch_size: 32
  epochs: 100
  learning_rate: 0.001
  early_stopping_patience: 10
  
# Model
model:
  type: "hybrid"  # Options: svm, rf, cnn, lstm, hybrid
  dropout: 0.3
  
# Augmentation
augmentation:
  enabled: true
  time_stretch_range: [0.8, 1.2]
  pitch_shift_range: [-2, 2]
  noise_factor: 0.005
```

---

## 3. Audio Preprocessing (src/preprocessing/audio_loader.py)

```python
"""
Audio loading and preprocessing utilities.
"""

import librosa
import numpy as np
from typing import Tuple, Optional
from pathlib import Path
import warnings

warnings.filterwarnings('ignore')


class AudioLoader:
    """
    Handles audio file loading with consistent preprocessing.
    
    Attributes:
        sample_rate: Target sample rate for all audio
        duration: Maximum duration in seconds
        mono: Whether to convert to mono
    """
    
    def __init__(
        self,
        sample_rate: int = 22050,
        duration: float = 10.0,
        mono: bool = True
    ):
        self.sample_rate = sample_rate
        self.duration = duration
        self.mono = mono
        self.target_length = int(sample_rate * duration)
    
    def load(self, file_path: str) -> Tuple[np.ndarray, int]:
        """
        Load and preprocess an audio file.
        
        Args:
            file_path: Path to the audio file
            
        Returns:
            Tuple of (audio_signal, sample_rate)
        """
        # Load audio
        y, sr = librosa.load(
            file_path,
            sr=self.sample_rate,
            mono=self.mono,
            duration=self.duration
        )
        
        # Normalize amplitude
        y = self._normalize(y)
        
        # Pad or trim to target length
        y = self._fix_length(y)
        
        return y, sr
    
    def _normalize(self, y: np.ndarray) -> np.ndarray:
        """Normalize audio to [-1, 1] range."""
        max_val = np.max(np.abs(y))
        if max_val > 0:
            y = y / max_val
        return y
    
    def _fix_length(self, y: np.ndarray) -> np.ndarray:
        """Pad or trim audio to target length."""
        if len(y) < self.target_length:
            # Pad with zeros
            y = np.pad(y, (0, self.target_length - len(y)), mode='constant')
        else:
            # Trim
            y = y[:self.target_length]
        return y
    
    def load_batch(self, file_paths: list) -> np.ndarray:
        """Load multiple audio files as a batch."""
        batch = []
        for path in file_paths:
            y, _ = self.load(path)
            batch.append(y)
        return np.array(batch)


class AudioSegmenter:
    """
    Segments long audio files into smaller chunks.
    
    Useful for creating more training samples from longer recordings.
    """
    
    def __init__(
        self,
        segment_duration: float = 5.0,
        overlap: float = 0.5,
        sample_rate: int = 22050
    ):
        self.segment_duration = segment_duration
        self.overlap = overlap
        self.sample_rate = sample_rate
        self.segment_length = int(segment_duration * sample_rate)
        self.hop_length = int(self.segment_length * (1 - overlap))
    
    def segment(self, y: np.ndarray) -> list:
        """
        Segment audio into overlapping chunks.
        
        Args:
            y: Audio signal array
            
        Returns:
            List of audio segments
        """
        segments = []
        start = 0
        
        while start + self.segment_length <= len(y):
            segment = y[start:start + self.segment_length]
            segments.append(segment)
            start += self.hop_length
        
        return segments
```

---

## 4. Feature Extraction (src/preprocessing/feature_extractor.py)

```python
"""
Comprehensive audio feature extraction for raga recognition.
"""

import librosa
import numpy as np
from typing import Dict, Optional, Tuple
from dataclasses import dataclass
import warnings

warnings.filterwarnings('ignore')


@dataclass
class FeatureConfig:
    """Configuration for feature extraction."""
    sample_rate: int = 22050
    n_mfcc: int = 13
    n_mels: int = 128
    n_chroma: int = 12
    n_fft: int = 2048
    hop_length: int = 512
    fmin: float = 20.0
    fmax: float = 8000.0


class FeatureExtractor:
    """
    Extracts multiple audio features for raga classification.
    
    Features extracted:
    - MFCC (Mel-frequency cepstral coefficients)
    - Chroma features (pitch class profiles)
    - Spectral features (centroid, rolloff, bandwidth)
    - Tonnetz (tonal centroid features)
    - Pitch contour
    """
    
    def __init__(self, config: Optional[FeatureConfig] = None):
        self.config = config or FeatureConfig()
    
    def extract_all(self, y: np.ndarray) -> Dict[str, np.ndarray]:
        """
        Extract all features from audio signal.
        
        Args:
            y: Audio signal array
            
        Returns:
            Dictionary containing all extracted features
        """
        features = {}
        
        # MFCC features
        features['mfcc'] = self.extract_mfcc(y)
        features['mfcc_delta'] = self.extract_mfcc_delta(y)
        features['mfcc_delta2'] = self.extract_mfcc_delta2(y)
        
        # Chroma features
        features['chroma'] = self.extract_chroma(y)
        features['chroma_cens'] = self.extract_chroma_cens(y)
        
        # Spectral features
        features['spectral_centroid'] = self.extract_spectral_centroid(y)
        features['spectral_rolloff'] = self.extract_spectral_rolloff(y)
        features['spectral_bandwidth'] = self.extract_spectral_bandwidth(y)
        features['spectral_contrast'] = self.extract_spectral_contrast(y)
        
        # Harmonic features
        features['tonnetz'] = self.extract_tonnetz(y)
        
        # Rhythm features
        features['tempo'] = self.extract_tempo(y)
        
        # Pitch contour
        features['pitch'] = self.extract_pitch_contour(y)
        
        return features
    
    def extract_mfcc(self, y: np.ndarray) -> np.ndarray:
        """
        Extract MFCC features.
        
        MFCCs capture the timbral/textural aspects of the audio,
        representing the short-term power spectrum.
        """
        mfcc = librosa.feature.mfcc(
            y=y,
            sr=self.config.sample_rate,
            n_mfcc=self.config.n_mfcc,
            n_fft=self.config.n_fft,
            hop_length=self.config.hop_length,
            fmin=self.config.fmin,
            fmax=self.config.fmax
        )
        return mfcc
    
    def extract_mfcc_delta(self, y: np.ndarray) -> np.ndarray:
        """Extract first-order MFCC derivatives (velocity)."""
        mfcc = self.extract_mfcc(y)
        return librosa.feature.delta(mfcc, order=1)
    
    def extract_mfcc_delta2(self, y: np.ndarray) -> np.ndarray:
        """Extract second-order MFCC derivatives (acceleration)."""
        mfcc = self.extract_mfcc(y)
        return librosa.feature.delta(mfcc, order=2)
    
    def extract_chroma(self, y: np.ndarray) -> np.ndarray:
        """
        Extract chroma features.
        
        Chroma features represent the 12 pitch classes,
        crucial for capturing melodic patterns in ragas.
        """
        chroma = librosa.feature.chroma_stft(
            y=y,
            sr=self.config.sample_rate,
            n_chroma=self.config.n_chroma,
            n_fft=self.config.n_fft,
            hop_length=self.config.hop_length
        )
        return chroma
    
    def extract_chroma_cens(self, y: np.ndarray) -> np.ndarray:
        """
        Extract Chroma Energy Normalized Statistics (CENS).
        
        More robust to noise and dynamics than standard chroma.
        """
        return librosa.feature.chroma_cens(
            y=y,
            sr=self.config.sample_rate,
            hop_length=self.config.hop_length
        )
    
    def extract_spectral_centroid(self, y: np.ndarray) -> np.ndarray:
        """Extract spectral centroid (brightness indicator)."""
        return librosa.feature.spectral_centroid(
            y=y,
            sr=self.config.sample_rate,
            hop_length=self.config.hop_length
        )
    
    def extract_spectral_rolloff(self, y: np.ndarray) -> np.ndarray:
        """Extract spectral rolloff (frequency below which 85% of energy lies)."""
        return librosa.feature.spectral_rolloff(
            y=y,
            sr=self.config.sample_rate,
            hop_length=self.config.hop_length
        )
    
    def extract_spectral_bandwidth(self, y: np.ndarray) -> np.ndarray:
        """Extract spectral bandwidth."""
        return librosa.feature.spectral_bandwidth(
            y=y,
            sr=self.config.sample_rate,
            hop_length=self.config.hop_length
        )
    
    def extract_spectral_contrast(self, y: np.ndarray) -> np.ndarray:
        """Extract spectral contrast across frequency bands."""
        return librosa.feature.spectral_contrast(
            y=y,
            sr=self.config.sample_rate,
            hop_length=self.config.hop_length
        )
    
    def extract_tonnetz(self, y: np.ndarray) -> np.ndarray:
        """
        Extract Tonnetz features.
        
        Tonnetz represents tonal centroids and harmonic relationships,
        useful for capturing the harmonic structure of ragas.
        """
        y_harmonic = librosa.effects.harmonic(y)
        return librosa.feature.tonnetz(
            y=y_harmonic,
            sr=self.config.sample_rate
        )
    
    def extract_tempo(self, y: np.ndarray) -> float:
        """Extract tempo (BPM) from audio."""
        tempo, _ = librosa.beat.beat_track(
            y=y,
            sr=self.config.sample_rate
        )
        return tempo
    
    def extract_pitch_contour(self, y: np.ndarray) -> np.ndarray:
        """
        Extract pitch contour using pYIN algorithm.
        
        Pitch contour is crucial for raga recognition as it captures
        the melodic movement patterns characteristic of each raga.
        """
        f0, voiced_flag, voiced_probs = librosa.pyin(
            y,
            fmin=librosa.note_to_hz('C2'),
            fmax=librosa.note_to_hz('C7'),
            sr=self.config.sample_rate,
            hop_length=self.config.hop_length
        )
        # Replace NaN with 0
        f0 = np.nan_to_num(f0, nan=0.0)
        return f0
    
    def extract_mel_spectrogram(self, y: np.ndarray) -> np.ndarray:
        """
        Extract mel spectrogram.
        
        Used as input for CNN-based models.
        """
        mel_spec = librosa.feature.melspectrogram(
            y=y,
            sr=self.config.sample_rate,
            n_mels=self.config.n_mels,
            n_fft=self.config.n_fft,
            hop_length=self.config.hop_length,
            fmin=self.config.fmin,
            fmax=self.config.fmax
        )
        # Convert to log scale (dB)
        mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
        return mel_spec_db
    
    def get_feature_vector(self, y: np.ndarray) -> np.ndarray:
        """
        Create a fixed-size feature vector for ML classifiers.
        
        Aggregates temporal features using statistics.
        """
        features = self.extract_all(y)
        
        feature_vector = []
        
        # For each 2D feature, compute statistics across time
        for name, feat in features.items():
            if name == 'tempo':
                feature_vector.append(feat)
            elif feat.ndim == 1:
                feature_vector.extend([
                    np.mean(feat),
                    np.std(feat),
                    np.min(feat),
                    np.max(feat)
                ])
            else:
                for row in feat:
                    feature_vector.extend([
                        np.mean(row),
                        np.std(row),
                        np.min(row),
                        np.max(row)
                    ])
        
        return np.array(feature_vector)
```

---

## 5. Data Augmentation (src/preprocessing/augmentation.py)

```python
"""
Audio data augmentation for improving model robustness.
"""

import librosa
import numpy as np
from typing import Tuple, Optional
import random


class AudioAugmenter:
    """
    Applies various augmentation techniques to audio data.
    
    Augmentations help prevent overfitting by creating
    variations of training samples.
    """
    
    def __init__(
        self,
        sample_rate: int = 22050,
        random_seed: Optional[int] = None
    ):
        self.sample_rate = sample_rate
        if random_seed:
            random.seed(random_seed)
            np.random.seed(random_seed)
    
    def time_stretch(
        self,
        y: np.ndarray,
        rate_range: Tuple[float, float] = (0.8, 1.2)
    ) -> np.ndarray:
        """
        Apply time stretching without changing pitch.
        
        Args:
            y: Audio signal
            rate_range: Min and max stretch rates
            
        Returns:
            Time-stretched audio
        """
        rate = np.random.uniform(rate_range[0], rate_range[1])
        return librosa.effects.time_stretch(y, rate=rate)
    
    def pitch_shift(
        self,
        y: np.ndarray,
        steps_range: Tuple[int, int] = (-2, 2)
    ) -> np.ndarray:
        """
        Shift pitch by semitones.
        
        Args:
            y: Audio signal
            steps_range: Range of semitone shifts
            
        Returns:
            Pitch-shifted audio
        """
        steps = np.random.randint(steps_range[0], steps_range[1] + 1)
        return librosa.effects.pitch_shift(
            y,
            sr=self.sample_rate,
            n_steps=steps
        )
    
    def add_noise(
        self,
        y: np.ndarray,
        noise_factor: float = 0.005
    ) -> np.ndarray:
        """
        Add random Gaussian noise.
        
        Args:
            y: Audio signal
            noise_factor: Amplitude of noise
            
        Returns:
            Noisy audio
        """
        noise = np.random.randn(len(y))
        return y + noise_factor * noise
    
    def change_speed(
        self,
        y: np.ndarray,
        speed_range: Tuple[float, float] = (0.9, 1.1)
    ) -> np.ndarray:
        """
        Change playback speed (affects pitch).
        
        Args:
            y: Audio signal
            speed_range: Min and max speed factors
            
        Returns:
            Speed-changed audio
        """
        speed = np.random.uniform(speed_range[0], speed_range[1])
        indices = np.round(np.arange(0, len(y), speed))
        indices = indices[indices < len(y)].astype(int)
        return y[indices]
    
    def random_gain(
        self,
        y: np.ndarray,
        gain_range: Tuple[float, float] = (0.8, 1.2)
    ) -> np.ndarray:
        """
        Apply random gain/volume change.
        
        Args:
            y: Audio signal
            gain_range: Min and max gain factors
            
        Returns:
            Gain-adjusted audio
        """
        gain = np.random.uniform(gain_range[0], gain_range[1])
        return y * gain
    
    def random_shift(
        self,
        y: np.ndarray,
        shift_max: float = 0.2
    ) -> np.ndarray:
        """
        Randomly shift audio in time.
        
        Args:
            y: Audio signal
            shift_max: Maximum shift as fraction of length
            
        Returns:
            Time-shifted audio
        """
        shift = int(len(y) * np.random.uniform(-shift_max, shift_max))
        return np.roll(y, shift)
    
    def augment(
        self,
        y: np.ndarray,
        augmentations: Optional[list] = None
    ) -> np.ndarray:
        """
        Apply random augmentations from a list.
        
        Args:
            y: Audio signal
            augmentations: List of augmentation names to apply
            
        Returns:
            Augmented audio
        """
        if augmentations is None:
            augmentations = ['time_stretch', 'pitch_shift', 'add_noise', 'random_gain']
        
        # Randomly select which augmentations to apply
        num_augs = random.randint(1, len(augmentations))
        selected_augs = random.sample(augmentations, num_augs)
        
        y_aug = y.copy()
        
        for aug_name in selected_augs:
            aug_func = getattr(self, aug_name)
            y_aug = aug_func(y_aug)
        
        return y_aug
```

---

## 6. Machine Learning Models (src/models/ml_models.py)

```python
"""
Traditional machine learning models for raga classification.
"""

import numpy as np
from sklearn.svm import SVC
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.pipeline import Pipeline
from sklearn.model_selection import cross_val_score, GridSearchCV
from typing import Dict, Optional, Tuple
import joblib


class BaseMLModel:
    """Base class for ML classifiers."""
    
    def __init__(self):
        self.model = None
        self.scaler = StandardScaler()
        self.label_encoder = LabelEncoder()
        self.is_fitted = False
    
    def fit(self, X: np.ndarray, y: np.ndarray) -> None:
        """Fit the model."""
        raise NotImplementedError
    
    def predict(self, X: np.ndarray) -> np.ndarray:
        """Make predictions."""
        if not self.is_fitted:
            raise ValueError("Model not fitted. Call fit() first.")
        X_scaled = self.scaler.transform(X)
        predictions = self.model.predict(X_scaled)
        return self.label_encoder.inverse_transform(predictions)
    
    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        """Get prediction probabilities."""
        if not self.is_fitted:
            raise ValueError("Model not fitted. Call fit() first.")
        X_scaled = self.scaler.transform(X)
        return self.model.predict_proba(X_scaled)
    
    def save(self, path: str) -> None:
        """Save model to disk."""
        joblib.dump({
            'model': self.model,
            'scaler': self.scaler,
            'label_encoder': self.label_encoder
        }, path)
    
    def load(self, path: str) -> None:
        """Load model from disk."""
        data = joblib.load(path)
        self.model = data['model']
        self.scaler = data['scaler']
        self.label_encoder = data['label_encoder']
        self.is_fitted = True


class SVMClassifier(BaseMLModel):
    """
    Support Vector Machine classifier for raga recognition.
    
    SVMs work well with high-dimensional feature vectors
    and can capture complex decision boundaries.
    """
    
    def __init__(
        self,
        kernel: str = 'rbf',
        C: float = 1.0,
        gamma: str = 'scale'
    ):
        super().__init__()
        self.kernel = kernel
        self.C = C
        self.gamma = gamma
    
    def fit(
        self,
        X: np.ndarray,
        y: np.ndarray,
        tune_hyperparameters: bool = False
    ) -> Dict:
        """
        Fit the SVM classifier.
        
        Args:
            X: Feature matrix (n_samples, n_features)
            y: Labels (n_samples,)
            tune_hyperparameters: Whether to perform grid search
            
        Returns:
            Dictionary with training metrics
        """
        # Encode labels
        y_encoded = self.label_encoder.fit_transform(y)
        
        # Scale features
        X_scaled = self.scaler.fit_transform(X)
        
        if tune_hyperparameters:
            param_grid = {
                'C': [0.1, 1, 10, 100],
                'gamma': ['scale', 'auto', 0.01, 0.1],
                'kernel': ['rbf', 'poly']
            }
            grid_search = GridSearchCV(
                SVC(probability=True),
                param_grid,
                cv=5,
                scoring='accuracy',
                n_jobs=-1
            )
            grid_search.fit(X_scaled, y_encoded)
            self.model = grid_search.best_estimator_
            best_params = grid_search.best_params_
        else:
            self.model = SVC(
                kernel=self.kernel,
                C=self.C,
                gamma=self.gamma,
                probability=True
            )
            self.model.fit(X_scaled, y_encoded)
            best_params = {'kernel': self.kernel, 'C': self.C, 'gamma': self.gamma}
        
        self.is_fitted = True
        
        # Cross-validation score
        cv_scores = cross_val_score(self.model, X_scaled, y_encoded, cv=5)
        
        return {
            'cv_accuracy_mean': cv_scores.mean(),
            'cv_accuracy_std': cv_scores.std(),
            'best_params': best_params
        }


class RandomForestModel(BaseMLModel):
    """
    Random Forest classifier for raga recognition.
    
    Random Forests are robust to overfitting and provide
    feature importance rankings.
    """
    
    def __init__(
        self,
        n_estimators: int = 100,
        max_depth: Optional[int] = None,
        min_samples_split: int = 2
    ):
        super().__init__()
        self.n_estimators = n_estimators
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
    
    def fit(
        self,
        X: np.ndarray,
        y: np.ndarray,
        tune_hyperparameters: bool = False
    ) -> Dict:
        """
        Fit the Random Forest classifier.
        
        Args:
            X: Feature matrix
            y: Labels
            tune_hyperparameters: Whether to perform grid search
            
        Returns:
            Dictionary with training metrics
        """
        y_encoded = self.label_encoder.fit_transform(y)
        X_scaled = self.scaler.fit_transform(X)
        
        if tune_hyperparameters:
            param_grid = {
                'n_estimators': [50, 100, 200],
                'max_depth': [None, 10, 20, 30],
                'min_samples_split': [2, 5, 10]
            }
            grid_search = GridSearchCV(
                RandomForestClassifier(random_state=42),
                param_grid,
                cv=5,
                scoring='accuracy',
                n_jobs=-1
            )
            grid_search.fit(X_scaled, y_encoded)
            self.model = grid_search.best_estimator_
            best_params = grid_search.best_params_
        else:
            self.model = RandomForestClassifier(
                n_estimators=self.n_estimators,
                max_depth=self.max_depth,
                min_samples_split=self.min_samples_split,
                random_state=42
            )
            self.model.fit(X_scaled, y_encoded)
            best_params = {
                'n_estimators': self.n_estimators,
                'max_depth': self.max_depth
            }
        
        self.is_fitted = True
        
        cv_scores = cross_val_score(self.model, X_scaled, y_encoded, cv=5)
        
        return {
            'cv_accuracy_mean': cv_scores.mean(),
            'cv_accuracy_std': cv_scores.std(),
            'best_params': best_params,
            'feature_importances': self.model.feature_importances_
        }
    
    def get_feature_importance(self, feature_names: list) -> Dict[str, float]:
        """Get sorted feature importance."""
        if not self.is_fitted:
            raise ValueError("Model not fitted.")
        
        importance = dict(zip(feature_names, self.model.feature_importances_))
        return dict(sorted(importance.items(), key=lambda x: x[1], reverse=True))
```

---

## 7. Deep Learning Models (src/models/cnn_model.py, lstm_model.py, hybrid_model.py)

### CNN Model (src/models/cnn_model.py)

```python
"""
Convolutional Neural Network for raga classification.
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
from typing import Tuple


class CNNBlock(nn.Module):
    """Convolutional block with BatchNorm and ReLU."""
    
    def __init__(
        self,
        in_channels: int,
        out_channels: int,
        kernel_size: int = 3,
        stride: int = 1,
        padding: int = 1
    ):
        super().__init__()
        self.conv = nn.Conv2d(
            in_channels, out_channels,
            kernel_size=kernel_size,
            stride=stride,
            padding=padding
        )
        self.bn = nn.BatchNorm2d(out_channels)
        self.relu = nn.ReLU(inplace=True)
        self.pool = nn.MaxPool2d(2, 2)
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.conv(x)
        x = self.bn(x)
        x = self.relu(x)
        x = self.pool(x)
        return x


class RagaCNN(nn.Module):
    """
    CNN architecture for raga classification from mel spectrograms.
    
    Architecture:
    - 4 convolutional blocks with increasing filters
    - Global average pooling
    - Fully connected layers with dropout
    
    Args:
        num_classes: Number of raga classes
        input_shape: Shape of input spectrogram (channels, height, width)
        dropout: Dropout probability
    """
    
    def __init__(
        self,
        num_classes: int,
        input_shape: Tuple[int, int, int] = (1, 128, 431),
        dropout: float = 0.3
    ):
        super().__init__()
        
        self.conv1 = CNNBlock(input_shape[0], 32)
        self.conv2 = CNNBlock(32, 64)
        self.conv3 = CNNBlock(64, 128)
        self.conv4 = CNNBlock(128, 256)
        
        # Global average pooling
        self.global_pool = nn.AdaptiveAvgPool2d(1)
        
        # Classifier
        self.classifier = nn.Sequential(
            nn.Flatten(),
            nn.Linear(256, 512),
            nn.ReLU(inplace=True),
            nn.Dropout(dropout),
            nn.Linear(512, 256),
            nn.ReLU(inplace=True),
            nn.Dropout(dropout),
            nn.Linear(256, num_classes)
        )
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass.
        
        Args:
            x: Input tensor (batch, channels, height, width)
            
        Returns:
            Logits tensor (batch, num_classes)
        """
        x = self.conv1(x)
        x = self.conv2(x)
        x = self.conv3(x)
        x = self.conv4(x)
        x = self.global_pool(x)
        x = self.classifier(x)
        return x
    
    def predict_proba(self, x: torch.Tensor) -> torch.Tensor:
        """Get prediction probabilities."""
        logits = self.forward(x)
        return F.softmax(logits, dim=1)
```

### LSTM Model (src/models/lstm_model.py)

```python
"""
LSTM model for sequential audio feature processing.
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
from typing import Tuple


class RagaLSTM(nn.Module):
    """
    LSTM architecture for raga classification.
    
    Processes temporal sequences of audio features.
    Effective for capturing melodic patterns and transitions.
    
    Args:
        input_size: Feature dimension at each timestep
        hidden_size: LSTM hidden state dimension
        num_layers: Number of LSTM layers
        num_classes: Number of raga classes
        dropout: Dropout probability
        bidirectional: Whether to use bidirectional LSTM
    """
    
    def __init__(
        self,
        input_size: int = 13,  # e.g., MFCC coefficients
        hidden_size: int = 256,
        num_layers: int = 2,
        num_classes: int = 10,
        dropout: float = 0.3,
        bidirectional: bool = True
    ):
        super().__init__()
        
        self.hidden_size = hidden_size
        self.num_layers = num_layers
        self.bidirectional = bidirectional
        self.num_directions = 2 if bidirectional else 1
        
        self.lstm = nn.LSTM(
            input_size=input_size,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0,
            bidirectional=bidirectional
        )
        
        # Attention mechanism
        self.attention = nn.Sequential(
            nn.Linear(hidden_size * self.num_directions, hidden_size),
            nn.Tanh(),
            nn.Linear(hidden_size, 1)
        )
        
        # Classifier
        self.classifier = nn.Sequential(
            nn.Linear(hidden_size * self.num_directions, 256),
            nn.ReLU(inplace=True),
            nn.Dropout(dropout),
            nn.Linear(256, num_classes)
        )
    
    def attention_weights(
        self,
        lstm_output: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        """
        Compute attention weights over LSTM outputs.
        
        Args:
            lstm_output: LSTM outputs (batch, seq_len, hidden*directions)
            
        Returns:
            Tuple of (context_vector, attention_weights)
        """
        # Attention scores
        attn_scores = self.attention(lstm_output).squeeze(-1)  # (batch, seq_len)
        attn_weights = F.softmax(attn_scores, dim=1)  # (batch, seq_len)
        
        # Weighted sum of LSTM outputs
        context = torch.bmm(
            attn_weights.unsqueeze(1),
            lstm_output
        ).squeeze(1)  # (batch, hidden*directions)
        
        return context, attn_weights
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass.
        
        Args:
            x: Input tensor (batch, seq_len, input_size)
            
        Returns:
            Logits tensor (batch, num_classes)
        """
        # LSTM forward
        lstm_out, (h_n, c_n) = self.lstm(x)
        
        # Apply attention
        context, _ = self.attention_weights(lstm_out)
        
        # Classify
        logits = self.classifier(context)
        
        return logits
    
    def predict_proba(self, x: torch.Tensor) -> torch.Tensor:
        """Get prediction probabilities."""
        logits = self.forward(x)
        return F.softmax(logits, dim=1)
```

### Hybrid CNN-LSTM Model (src/models/hybrid_model.py)

```python
"""
Hybrid CNN-LSTM model combining spatial and temporal features.
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
from typing import Tuple


class CNNFeatureExtractor(nn.Module):
    """CNN for extracting spatial features from spectrograms."""
    
    def __init__(self, in_channels: int = 1):
        super().__init__()
        
        self.features = nn.Sequential(
            # Block 1
            nn.Conv2d(in_channels, 32, 3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2, 2),
            
            # Block 2
            nn.Conv2d(32, 64, 3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2, 2),
            
            # Block 3
            nn.Conv2d(64, 128, 3, padding=1),
            nn.BatchNorm2d(128),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2, 2),
        )
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.features(x)


class HybridCNNLSTM(nn.Module):
    """
    Hybrid CNN-LSTM architecture for raga classification.
    
    This model combines:
    1. CNN layers for extracting local spectral patterns
    2. LSTM layers for capturing temporal dependencies
    3. Attention mechanism for focusing on important time steps
    
    Architecture:
    - CNN feature extractor processes mel spectrogram
    - Features are reshaped to sequence format
    - Bidirectional LSTM processes the sequence
    - Attention pooling aggregates the sequence
    - Fully connected classifier produces predictions
    
    Args:
        num_classes: Number of raga classes
        input_shape: Mel spectrogram shape (channels, n_mels, time_frames)
        lstm_hidden: LSTM hidden dimension
        lstm_layers: Number of LSTM layers
        dropout: Dropout probability
    """
    
    def __init__(
        self,
        num_classes: int,
        input_shape: Tuple[int, int, int] = (1, 128, 431),
        lstm_hidden: int = 256,
        lstm_layers: int = 2,
        dropout: float = 0.3
    ):
        super().__init__()
        
        self.cnn = CNNFeatureExtractor(input_shape[0])
        
        # Calculate CNN output shape
        with torch.no_grad():
            dummy_input = torch.zeros(1, *input_shape)
            cnn_out = self.cnn(dummy_input)
            # Shape: (batch, channels, height, width)
            self.cnn_channels = cnn_out.shape[1]
            self.cnn_height = cnn_out.shape[2]
            self.cnn_width = cnn_out.shape[3]
        
        # LSTM input: reshape CNN output to (batch, seq_len, features)
        # seq_len = width (time), features = channels * height
        lstm_input_size = self.cnn_channels * self.cnn_height
        
        self.lstm = nn.LSTM(
            input_size=lstm_input_size,
            hidden_size=lstm_hidden,
            num_layers=lstm_layers,
            batch_first=True,
            dropout=dropout if lstm_layers > 1 else 0,
            bidirectional=True
        )
        
        # Attention for sequence pooling
        self.attention = nn.Sequential(
            nn.Linear(lstm_hidden * 2, lstm_hidden),
            nn.Tanh(),
            nn.Linear(lstm_hidden, 1)
        )
        
        # Classifier
        self.classifier = nn.Sequential(
            nn.Linear(lstm_hidden * 2, 512),
            nn.ReLU(inplace=True),
            nn.Dropout(dropout),
            nn.Linear(512, 256),
            nn.ReLU(inplace=True),
            nn.Dropout(dropout),
            nn.Linear(256, num_classes)
        )
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass.
        
        Args:
            x: Mel spectrogram (batch, channels, n_mels, time_frames)
            
        Returns:
            Logits (batch, num_classes)
        """
        batch_size = x.shape[0]
        
        # CNN feature extraction
        cnn_features = self.cnn(x)  # (batch, channels, height, width)
        
        # Reshape for LSTM: (batch, seq_len, features)
        # Treat width (time) as sequence, combine channels and height as features
        cnn_features = cnn_features.permute(0, 3, 1, 2)  # (batch, width, channels, height)
        cnn_features = cnn_features.reshape(
            batch_size, self.cnn_width, -1
        )  # (batch, seq_len, channels*height)
        
        # LSTM processing
        lstm_out, _ = self.lstm(cnn_features)  # (batch, seq_len, hidden*2)
        
        # Attention pooling
        attn_scores = self.attention(lstm_out).squeeze(-1)  # (batch, seq_len)
        attn_weights = F.softmax(attn_scores, dim=1)  # (batch, seq_len)
        context = torch.bmm(
            attn_weights.unsqueeze(1),
            lstm_out
        ).squeeze(1)  # (batch, hidden*2)
        
        # Classification
        logits = self.classifier(context)
        
        return logits
    
    def predict_proba(self, x: torch.Tensor) -> torch.Tensor:
        """Get prediction probabilities."""
        logits = self.forward(x)
        return F.softmax(logits, dim=1)
    
    def get_attention_weights(self, x: torch.Tensor) -> torch.Tensor:
        """Get attention weights for visualization."""
        batch_size = x.shape[0]
        
        cnn_features = self.cnn(x)
        cnn_features = cnn_features.permute(0, 3, 1, 2)
        cnn_features = cnn_features.reshape(batch_size, self.cnn_width, -1)
        
        lstm_out, _ = self.lstm(cnn_features)
        attn_scores = self.attention(lstm_out).squeeze(-1)
        attn_weights = F.softmax(attn_scores, dim=1)
        
        return attn_weights
```

---

## 8. Training Loop (src/training/trainer.py)

```python
"""
Training utilities for deep learning models.
"""

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader
from typing import Dict, Optional, Callable
import numpy as np
from pathlib import Path
import json
from tqdm import tqdm


class EarlyStopping:
    """Early stopping to prevent overfitting."""
    
    def __init__(
        self,
        patience: int = 10,
        min_delta: float = 0.001,
        restore_best_weights: bool = True
    ):
        self.patience = patience
        self.min_delta = min_delta
        self.restore_best_weights = restore_best_weights
        self.best_loss = float('inf')
        self.best_weights = None
        self.counter = 0
        self.should_stop = False
    
    def __call__(self, val_loss: float, model: nn.Module) -> bool:
        if val_loss < self.best_loss - self.min_delta:
            self.best_loss = val_loss
            self.best_weights = model.state_dict().copy()
            self.counter = 0
        else:
            self.counter += 1
            if self.counter >= self.patience:
                self.should_stop = True
                if self.restore_best_weights and self.best_weights:
                    model.load_state_dict(self.best_weights)
        
        return self.should_stop


class Trainer:
    """
    Trainer class for PyTorch models.
    
    Handles:
    - Training loop with progress bars
    - Validation
    - Early stopping
    - Learning rate scheduling
    - Checkpointing
    - Logging
    """
    
    def __init__(
        self,
        model: nn.Module,
        train_loader: DataLoader,
        val_loader: DataLoader,
        criterion: nn.Module = None,
        optimizer: optim.Optimizer = None,
        scheduler: Optional[object] = None,
        device: str = 'cuda' if torch.cuda.is_available() else 'cpu',
        checkpoint_dir: str = 'checkpoints'
    ):
        self.model = model.to(device)
        self.train_loader = train_loader
        self.val_loader = val_loader
        self.criterion = criterion or nn.CrossEntropyLoss()
        self.optimizer = optimizer or optim.Adam(model.parameters(), lr=0.001)
        self.scheduler = scheduler
        self.device = device
        self.checkpoint_dir = Path(checkpoint_dir)
        self.checkpoint_dir.mkdir(exist_ok=True)
        
        self.history = {
            'train_loss': [],
            'val_loss': [],
            'train_acc': [],
            'val_acc': []
        }
    
    def train_epoch(self) -> Dict[str, float]:
        """Train for one epoch."""
        self.model.train()
        running_loss = 0.0
        correct = 0
        total = 0
        
        pbar = tqdm(self.train_loader, desc='Training')
        for batch_idx, (inputs, targets) in enumerate(pbar):
            inputs, targets = inputs.to(self.device), targets.to(self.device)
            
            self.optimizer.zero_grad()
            outputs = self.model(inputs)
            loss = self.criterion(outputs, targets)
            loss.backward()
            self.optimizer.step()
            
            running_loss += loss.item()
            _, predicted = outputs.max(1)
            total += targets.size(0)
            correct += predicted.eq(targets).sum().item()
            
            pbar.set_postfix({
                'loss': running_loss / (batch_idx + 1),
                'acc': 100. * correct / total
            })
        
        return {
            'loss': running_loss / len(self.train_loader),
            'accuracy': correct / total
        }
    
    @torch.no_grad()
    def validate(self) -> Dict[str, float]:
        """Validate the model."""
        self.model.eval()
        running_loss = 0.0
        correct = 0
        total = 0
        
        for inputs, targets in tqdm(self.val_loader, desc='Validation'):
            inputs, targets = inputs.to(self.device), targets.to(self.device)
            
            outputs = self.model(inputs)
            loss = self.criterion(outputs, targets)
            
            running_loss += loss.item()
            _, predicted = outputs.max(1)
            total += targets.size(0)
            correct += predicted.eq(targets).sum().item()
        
        return {
            'loss': running_loss / len(self.val_loader),
            'accuracy': correct / total
        }
    
    def train(
        self,
        epochs: int,
        early_stopping: Optional[EarlyStopping] = None
    ) -> Dict:
        """
        Full training loop.
        
        Args:
            epochs: Number of epochs to train
            early_stopping: Optional early stopping callback
            
        Returns:
            Training history
        """
        print(f"Training on {self.device}")
        print(f"Model parameters: {sum(p.numel() for p in self.model.parameters()):,}")
        
        best_val_acc = 0.0
        
        for epoch in range(epochs):
            print(f"\nEpoch {epoch + 1}/{epochs}")
            print("-" * 40)
            
            # Train
            train_metrics = self.train_epoch()
            self.history['train_loss'].append(train_metrics['loss'])
            self.history['train_acc'].append(train_metrics['accuracy'])
            
            # Validate
            val_metrics = self.validate()
            self.history['val_loss'].append(val_metrics['loss'])
            self.history['val_acc'].append(val_metrics['accuracy'])
            
            print(f"Train Loss: {train_metrics['loss']:.4f}, "
                  f"Train Acc: {train_metrics['accuracy']:.4f}")
            print(f"Val Loss: {val_metrics['loss']:.4f}, "
                  f"Val Acc: {val_metrics['accuracy']:.4f}")
            
            # Learning rate scheduling
            if self.scheduler:
                if isinstance(self.scheduler, optim.lr_scheduler.ReduceLROnPlateau):
                    self.scheduler.step(val_metrics['loss'])
                else:
                    self.scheduler.step()
            
            # Save best model
            if val_metrics['accuracy'] > best_val_acc:
                best_val_acc = val_metrics['accuracy']
                self.save_checkpoint('best_model.pt', epoch, val_metrics)
            
            # Early stopping
            if early_stopping:
                if early_stopping(val_metrics['loss'], self.model):
                    print(f"\nEarly stopping triggered at epoch {epoch + 1}")
                    break
        
        # Save final model
        self.save_checkpoint('final_model.pt', epoch, val_metrics)
        self.save_history()
        
        return self.history
    
    def save_checkpoint(
        self,
        filename: str,
        epoch: int,
        metrics: Dict
    ) -> None:
        """Save model checkpoint."""
        path = self.checkpoint_dir / filename
        torch.save({
            'epoch': epoch,
            'model_state_dict': self.model.state_dict(),
            'optimizer_state_dict': self.optimizer.state_dict(),
            'metrics': metrics,
            'history': self.history
        }, path)
        print(f"Checkpoint saved: {path}")
    
    def load_checkpoint(self, filename: str) -> None:
        """Load model checkpoint."""
        path = self.checkpoint_dir / filename
        checkpoint = torch.load(path, map_location=self.device)
        self.model.load_state_dict(checkpoint['model_state_dict'])
        self.optimizer.load_state_dict(checkpoint['optimizer_state_dict'])
        self.history = checkpoint.get('history', self.history)
        print(f"Checkpoint loaded: {path}")
    
    def save_history(self) -> None:
        """Save training history to JSON."""
        path = self.checkpoint_dir / 'history.json'
        with open(path, 'w') as f:
            json.dump(self.history, f, indent=2)
```

---

## 9. Evaluation (src/training/evaluator.py)

```python
"""
Model evaluation and metrics computation.
"""

import torch
import torch.nn as nn
import numpy as np
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
    roc_curve,
    auc
)
import matplotlib.pyplot as plt
import seaborn as sns
from typing import Dict, List, Tuple
from torch.utils.data import DataLoader


class Evaluator:
    """
    Comprehensive model evaluation.
    
    Computes:
    - Accuracy, Precision, Recall, F1-score
    - Confusion matrix
    - Per-class metrics
    - ROC curves (for multi-class)
    """
    
    def __init__(
        self,
        model: nn.Module,
        test_loader: DataLoader,
        class_names: List[str],
        device: str = 'cuda' if torch.cuda.is_available() else 'cpu'
    ):
        self.model = model.to(device)
        self.test_loader = test_loader
        self.class_names = class_names
        self.device = device
        
        self.predictions = None
        self.true_labels = None
        self.probabilities = None
    
    @torch.no_grad()
    def predict(self) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Generate predictions on test set.
        
        Returns:
            Tuple of (predictions, true_labels, probabilities)
        """
        self.model.eval()
        
        all_preds = []
        all_labels = []
        all_probs = []
        
        for inputs, targets in self.test_loader:
            inputs = inputs.to(self.device)
            
            outputs = self.model(inputs)
            probs = torch.softmax(outputs, dim=1)
            _, predicted = outputs.max(1)
            
            all_preds.extend(predicted.cpu().numpy())
            all_labels.extend(targets.numpy())
            all_probs.extend(probs.cpu().numpy())
        
        self.predictions = np.array(all_preds)
        self.true_labels = np.array(all_labels)
        self.probabilities = np.array(all_probs)
        
        return self.predictions, self.true_labels, self.probabilities
    
    def compute_metrics(self) -> Dict:
        """
        Compute comprehensive evaluation metrics.
        
        Returns:
            Dictionary containing all metrics
        """
        if self.predictions is None:
            self.predict()
        
        # Overall accuracy
        accuracy = np.mean(self.predictions == self.true_labels)
        
        # Precision, Recall, F1
        precision, recall, f1, support = precision_recall_fscore_support(
            self.true_labels,
            self.predictions,
            average='weighted'
        )
        
        # Per-class metrics
        per_class_precision, per_class_recall, per_class_f1, per_class_support = \
            precision_recall_fscore_support(
                self.true_labels,
                self.predictions,
                average=None
            )
        
        metrics = {
            'accuracy': accuracy,
            'precision': precision,
            'recall': recall,
            'f1_score': f1,
            'per_class': {
                self.class_names[i]: {
                    'precision': per_class_precision[i],
                    'recall': per_class_recall[i],
                    'f1_score': per_class_f1[i],
                    'support': per_class_support[i]
                }
                for i in range(len(self.class_names))
            }
        }
        
        return metrics
    
    def classification_report(self) -> str:
        """Generate sklearn classification report."""
        if self.predictions is None:
            self.predict()
        
        return classification_report(
            self.true_labels,
            self.predictions,
            target_names=self.class_names
        )
    
    def confusion_matrix(self) -> np.ndarray:
        """Compute confusion matrix."""
        if self.predictions is None:
            self.predict()
        
        return confusion_matrix(self.true_labels, self.predictions)
    
    def plot_confusion_matrix(
        self,
        save_path: str = None,
        figsize: Tuple[int, int] = (12, 10)
    ) -> None:
        """
        Plot confusion matrix heatmap.
        
        Args:
            save_path: Optional path to save the figure
            figsize: Figure size
        """
        cm = self.confusion_matrix()
        
        # Normalize
        cm_normalized = cm.astype('float') / cm.sum(axis=1)[:, np.newaxis]
        
        fig, ax = plt.subplots(figsize=figsize)
        sns.heatmap(
            cm_normalized,
            annot=True,
            fmt='.2f',
            cmap='Blues',
            xticklabels=self.class_names,
            yticklabels=self.class_names,
            ax=ax
        )
        ax.set_xlabel('Predicted')
        ax.set_ylabel('True')
        ax.set_title('Confusion Matrix (Normalized)')
        
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        plt.show()
    
    def plot_roc_curves(
        self,
        save_path: str = None,
        figsize: Tuple[int, int] = (10, 8)
    ) -> None:
        """
        Plot ROC curves for each class.
        
        Args:
            save_path: Optional path to save the figure
            figsize: Figure size
        """
        if self.probabilities is None:
            self.predict()
        
        fig, ax = plt.subplots(figsize=figsize)
        
        # One-hot encode true labels
        n_classes = len(self.class_names)
        y_true_onehot = np.zeros((len(self.true_labels), n_classes))
        for i, label in enumerate(self.true_labels):
            y_true_onehot[i, label] = 1
        
        # Plot ROC for each class
        for i, class_name in enumerate(self.class_names):
            fpr, tpr, _ = roc_curve(y_true_onehot[:, i], self.probabilities[:, i])
            roc_auc = auc(fpr, tpr)
            ax.plot(fpr, tpr, label=f'{class_name} (AUC = {roc_auc:.2f})')
        
        ax.plot([0, 1], [0, 1], 'k--', label='Random')
        ax.set_xlabel('False Positive Rate')
        ax.set_ylabel('True Positive Rate')
        ax.set_title('ROC Curves')
        ax.legend(loc='lower right')
        
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        plt.show()
```

---

## 10. FastAPI Deployment (api/main.py)

```python
"""
FastAPI application for raga prediction.
"""

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict
import torch
import numpy as np
import librosa
import io
import tempfile
import os

# Import your model and feature extractor
# from src.models.hybrid_model import HybridCNNLSTM
# from src.preprocessing.feature_extractor import FeatureExtractor


app = FastAPI(
    title="Raga Recognition API",
    description="AI-powered Indian classical music raga detection",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictionResult(BaseModel):
    """Response schema for predictions."""
    raga: str
    confidence: float
    top_predictions: List[Dict[str, float]]


class ModelService:
    """
    Singleton service for model inference.
    
    Loads the model once and provides prediction methods.
    """
    
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance.model = None
            cls._instance.device = 'cuda' if torch.cuda.is_available() else 'cpu'
            cls._instance.class_names = []
        return cls._instance
    
    def load_model(self, model_path: str, class_names: List[str]):
        """Load model from checkpoint."""
        checkpoint = torch.load(model_path, map_location=self.device)
        
        # Initialize model architecture
        # self.model = HybridCNNLSTM(num_classes=len(class_names))
        # self.model.load_state_dict(checkpoint['model_state_dict'])
        # self.model.to(self.device)
        # self.model.eval()
        
        self.class_names = class_names
    
    @torch.no_grad()
    def predict(self, audio_data: np.ndarray) -> Dict:
        """
        Predict raga from audio data.
        
        Args:
            audio_data: Audio signal array
            
        Returns:
            Dictionary with predictions
        """
        # Extract features (mel spectrogram)
        mel_spec = librosa.feature.melspectrogram(
            y=audio_data,
            sr=22050,
            n_mels=128,
            n_fft=2048,
            hop_length=512
        )
        mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
        
        # Prepare tensor
        mel_tensor = torch.FloatTensor(mel_spec_db).unsqueeze(0).unsqueeze(0)
        mel_tensor = mel_tensor.to(self.device)
        
        # Predict
        # outputs = self.model(mel_tensor)
        # probs = torch.softmax(outputs, dim=1).cpu().numpy()[0]
        
        # Mock predictions for demonstration
        probs = np.random.dirichlet(np.ones(10))  # Replace with real model
        mock_classes = ['Yaman', 'Bhairav', 'Bhupali', 'Durga', 'Kafi', 
                       'Desh', 'Malkauns', 'Marwa', 'Puriya', 'Todi']
        
        # Get top predictions
        sorted_indices = np.argsort(probs)[::-1]
        top_predictions = [
            {'name': mock_classes[i], 'confidence': float(probs[i])}
            for i in sorted_indices[:5]
        ]
        
        return {
            'raga': mock_classes[sorted_indices[0]],
            'confidence': float(probs[sorted_indices[0]]),
            'top_predictions': top_predictions
        }


# Initialize model service
model_service = ModelService()


@app.on_event("startup")
async def startup_event():
    """Load model on startup."""
    # model_service.load_model(
    #     'checkpoints/best_model.pt',
    #     class_names=['Yaman', 'Bhairav', ...]
    # )
    print("API started. Model loading placeholder.")


@app.get("/")
async def root():
    """Health check endpoint."""
    return {"status": "healthy", "message": "Raga Recognition API"}


@app.get("/ragas")
async def get_supported_ragas():
    """Get list of supported ragas."""
    return {
        "ragas": [
            {"name": "Yaman", "thaat": "Kalyan", "time": "Evening"},
            {"name": "Bhairav", "thaat": "Bhairav", "time": "Morning"},
            {"name": "Bhupali", "thaat": "Kalyan", "time": "Evening"},
            {"name": "Durga", "thaat": "Bilawal", "time": "Night"},
            {"name": "Kafi", "thaat": "Kafi", "time": "Late Night"},
            {"name": "Desh", "thaat": "Khamaj", "time": "Night"},
            {"name": "Malkauns", "thaat": "Bhairavi", "time": "Midnight"},
            {"name": "Marwa", "thaat": "Marwa", "time": "Evening"},
            {"name": "Puriya", "thaat": "Marwa", "time": "Sunset"},
            {"name": "Todi", "thaat": "Todi", "time": "Morning"},
        ]
    }


@app.post("/predict", response_model=PredictionResult)
async def predict_raga(file: UploadFile = File(...)):
    """
    Predict raga from uploaded audio file.
    
    Accepts: MP3, WAV, FLAC, OGG
    Returns: Predicted raga with confidence scores
    """
    # Validate file type
    allowed_types = ['audio/mpeg', 'audio/wav', 'audio/flac', 'audio/ogg', 
                     'audio/x-wav', 'audio/wave']
    
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type. Allowed: {allowed_types}"
        )
    
    try:
        # Read audio file
        contents = await file.read()
        
        # Save to temporary file for librosa
        with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as tmp:
            tmp.write(contents)
            tmp_path = tmp.name
        
        # Load and preprocess audio
        y, sr = librosa.load(tmp_path, sr=22050, duration=10)
        
        # Clean up
        os.unlink(tmp_path)
        
        # Get prediction
        result = model_service.predict(y)
        
        return PredictionResult(
            raga=result['raga'],
            confidence=result['confidence'],
            top_predictions=result['top_predictions']
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/predict/url")
async def predict_from_url(url: str):
    """Predict raga from audio URL."""
    # Implement URL-based prediction
    raise HTTPException(status_code=501, detail="Not implemented yet")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

---

## 11. Best Practices to Avoid Overfitting

```python
"""
Techniques to prevent overfitting in raga classification.
"""

# 1. Data Augmentation (see augmentation.py)
# Apply time stretching, pitch shifting, noise addition

# 2. Regularization
model = nn.Sequential(
    nn.Linear(512, 256),
    nn.ReLU(),
    nn.Dropout(0.5),  # Dropout regularization
    nn.Linear(256, num_classes)
)

# 3. Weight Decay (L2 Regularization)
optimizer = torch.optim.Adam(
    model.parameters(),
    lr=0.001,
    weight_decay=1e-4  # L2 penalty
)

# 4. Early Stopping (see trainer.py)
early_stopping = EarlyStopping(patience=10)

# 5. Learning Rate Scheduling
scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
    optimizer, mode='min', factor=0.5, patience=5
)

# 6. Batch Normalization (already in models)

# 7. Cross-Validation
from sklearn.model_selection import StratifiedKFold
kfold = StratifiedKFold(n_splits=5, shuffle=True)

# 8. Ensemble Methods
# Train multiple models and average predictions

# 9. Gradient Clipping
torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)

# 10. Label Smoothing
criterion = nn.CrossEntropyLoss(label_smoothing=0.1)
```

---

## 12. Optional Improvements

### Transformer-based Model

```python
"""
Transformer model for raga classification.
"""

import torch
import torch.nn as nn
import math


class PositionalEncoding(nn.Module):
    """Positional encoding for transformer."""
    
    def __init__(self, d_model: int, max_len: int = 5000):
        super().__init__()
        
        pe = torch.zeros(max_len, d_model)
        position = torch.arange(0, max_len, dtype=torch.float).unsqueeze(1)
        div_term = torch.exp(torch.arange(0, d_model, 2).float() * 
                           (-math.log(10000.0) / d_model))
        
        pe[:, 0::2] = torch.sin(position * div_term)
        pe[:, 1::2] = torch.cos(position * div_term)
        pe = pe.unsqueeze(0)
        
        self.register_buffer('pe', pe)
    
    def forward(self, x):
        return x + self.pe[:, :x.size(1)]


class RagaTransformer(nn.Module):
    """
    Transformer-based model for raga classification.
    
    Uses self-attention to capture long-range dependencies
    in melodic patterns.
    """
    
    def __init__(
        self,
        input_dim: int = 128,
        d_model: int = 256,
        nhead: int = 8,
        num_layers: int = 4,
        num_classes: int = 10,
        dropout: float = 0.1
    ):
        super().__init__()
        
        self.input_projection = nn.Linear(input_dim, d_model)
        self.pos_encoder = PositionalEncoding(d_model)
        
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=d_model,
            nhead=nhead,
            dim_feedforward=d_model * 4,
            dropout=dropout,
            activation='gelu',
            batch_first=True
        )
        self.transformer = nn.TransformerEncoder(encoder_layer, num_layers)
        
        self.classifier = nn.Sequential(
            nn.Linear(d_model, d_model // 2),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(d_model // 2, num_classes)
        )
    
    def forward(self, x):
        # x: (batch, seq_len, input_dim)
        x = self.input_projection(x)
        x = self.pos_encoder(x)
        x = self.transformer(x)
        
        # Global average pooling
        x = x.mean(dim=1)
        
        return self.classifier(x)
```

---

## Requirements.txt

```
# Core ML/DL
torch>=2.0.0
torchaudio>=2.0.0
scikit-learn>=1.0.0
numpy>=1.21.0

# Audio Processing
librosa>=0.10.0
soundfile>=0.12.0
audioread>=3.0.0

# Data Processing
pandas>=1.3.0
pyyaml>=6.0

# Visualization
matplotlib>=3.5.0
seaborn>=0.12.0

# API
fastapi>=0.100.0
uvicorn>=0.23.0
python-multipart>=0.0.6

# Utilities
tqdm>=4.64.0
joblib>=1.2.0

# Optional: For advanced features
# transformers>=4.30.0  # Hugging Face transformers
# wandb>=0.15.0         # Experiment tracking
```

---

This completes the comprehensive implementation guide. The React frontend above provides a beautiful interface to interact with your ML backend!
