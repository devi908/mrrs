# 🎶 Raga Recognition System using Machine Learning & Deep Learning

## 📌 Project Overview
This project is an **end-to-end AI-powered Raga Recognition system** that identifies the **Indian classical raga** from an input audio clip.  
It combines **audio signal processing**, **machine learning**, and **deep learning** to analyze musical patterns and classify ragas with confidence scores.

The system is designed as a **production-ready ML application**, with a modular backend, secure database handling, and scalable architecture.

---

## 🎯 Problem Statement
Indian classical music ragas are defined by:
- Specific note sets (swaras)
- Characteristic ascending and descending patterns (Arohana / Avarohana)
- Unique melodic movements and ornamentations (gamakas)

Identifying ragas traditionally requires expert knowledge.  
This project aims to **automatically recognize ragas from audio recordings using AI**, enabling applications in music education, archival, and intelligent music search.

---

## 🧠 Solution Approach
1. Accept an audio file as input  
2. Preprocess and clean the audio  
3. Extract musically meaningful features  
4. Train ML/DL models on labeled raga datasets  
5. Predict the raga for unseen audio with confidence  
6. Store predictions securely and allow users to view history  

---

## 🏗️ System Architecture

Frontend (React / Streamlit)
        |
        v
Supabase (Auth + PostgreSQL + Storage)
        |
        v
FastAPI Backend (ML Inference & Training)
        |
        v
ML Models (SVM, RF, CNN, LSTM, CNN+LSTM)

---

## ⚙️ Tech Stack

### Programming & Machine Learning
- Python
- Librosa – Audio preprocessing and feature extraction
- NumPy, Pandas – Data handling
- Scikit-learn – Classical ML models
- TensorFlow / PyTorch – Deep learning models

### Backend & Infrastructure
- FastAPI – ML inference and training APIs
- Supabase – PostgreSQL database, authentication, storage, RLS
- Supabase Edge Functions – Lightweight orchestration

### Visualization & Tools
- Matplotlib, Seaborn
- Jupyter Notebook, VS Code

---

## 🎧 Audio Preprocessing
To ensure consistent and clean input, the following preprocessing steps are applied:
- Convert audio to mono
- Resample to 22,050 Hz
- Trim silence
- Normalize amplitude
- Noise reduction using harmonic-percussive separation

---

## 🎼 Feature Extraction
The following features are extracted using Librosa:

| Feature | Description |
|-------|-------------|
| MFCC | Captures timbre and tonal quality |
| Chroma | Represents note distribution independent of octave |
| Tonnetz | Harmonic relationships |
| Pitch Contour | Melodic movement over time |
| Mel-Spectrogram | Time-frequency representation for CNN |

---

## 🤖 Machine Learning Models

### Classical ML (Baselines)
- **Support Vector Machine (SVM)**  
  Used for strong baseline classification on handcrafted features.

- **Random Forest**  
  Robust to noise and provides feature importance.

### Deep Learning Models
- **CNN (Convolutional Neural Network)**  
  Learns frequency–time patterns from Mel-spectrograms.

- **LSTM (Long Short-Term Memory)**  
  Learns sequential note transitions and melodic structure.

- **CNN + LSTM Hybrid**  
  Combines spatial and temporal learning for best performance.

---

## 🧪 Model Training & Evaluation
- Train / Validation / Test split
- Loss: Categorical Cross-Entropy
- Optimizer: Adam
- Regularization: Dropout, Early Stopping
- Metrics:
  - Accuracy
  - Precision, Recall, F1-score
  - Confusion Matrix

---

## 🧱 Object-Oriented Design
The project follows clean OOP principles:

- `AudioPreprocessor` – Audio loading and cleaning
- `FeatureExtractor` – Feature extraction logic
- `ModelTrainer` – Training ML/DL models
- `Predictor` – Inference on new audio
- `DatabaseService` – Supabase interaction

This design ensures modularity, scalability, and maintainability.

---

## 🗄️ Database Design (Supabase)

### Tables
- `profiles` – User metadata
- `audio_uploads` – Audio file metadata
- `predictions` – Model outputs
- `model_versions` – Model version tracking

### Security
- JWT-based authentication
- Row Level Security (RLS) to restrict user access

### Storage
- Audio files stored in Supabase Storage
- Database stores only metadata and predictions

---

## 🚀 API Endpoints (FastAPI)

| Endpoint | Description |
|--------|------------|
| `/train` | Train ML/DL models using dataset |
| `/predict` | Predict raga from uploaded audio |
| `/history` | Retrieve prediction history |

---

## 📈 Future Enhancements
- Expand dataset with more ragas and instruments
- Transformer-based sequence models
- Real-time raga detection
- Mobile-friendly UI
- Emotion and mood detection from ragas

---

## ✅ Key Learnings
- End-to-end ML system design
- Audio signal processing fundamentals
- Classical ML vs Deep Learning trade-offs
- CNN and LSTM modeling for audio
- Secure backend design using Supabase
- Production-oriented ML architecture

---

## 👤 Author
Lakshmi  
Computer Science Engineer | AI/ML Enthusiast



