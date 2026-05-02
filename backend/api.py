import os
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import urllib.request
import librosa
import numpy as np
import torch
import torch.nn as nn
from predict_raga import CNNLSTM_Attention, extract_swara_matrix, CLASS_MAPPING, SAMPLE_RATE, CHUNK_SAMPLES, HOP_LENGTH
import tempfile
from supabase import create_client, Client
from dotenv import load_dotenv
from dotenv import load_dotenv
import time
import imageio_ffmpeg
os.environ["PATH"] += os.pathsep + os.path.dirname(imageio_ffmpeg.get_ffmpeg_exe())

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

url: str = os.environ.get("SUPABASE_URL", "")
key: str = os.environ.get("SUPABASE_KEY", "")
# if empty, try reading from frontend .env
if not url or not key:
    try:
        with open("../raga-identifier-main/.env") as f:
            for line in f:
                if line.startswith("VITE_SUPABASE_URL"):
                    url = line.split("=")[1].strip().strip('"')
                if line.startswith("VITE_SUPABASE_PUBLISHABLE_KEY"):
                    key = line.split("=")[1].strip().strip('"')
    except Exception:
        pass

supabase: Client = create_client(url, key)

class PredictRequest(BaseModel):
    audio_upload_id: str
    user_id: str

model_path = "best_raga_model.pth"
device = 'cuda' if torch.cuda.is_available() else 'cpu'

# Load model
model = CNNLSTM_Attention(num_classes=len(CLASS_MAPPING)).to(device)
if os.path.exists(model_path):
    model.load_state_dict(torch.load(model_path, map_location=device))
    model.eval()
    print("Model loaded successfully.")
else:
    print(f"Warning: Model not found at {model_path}")

from fastapi import Header
from supabase import ClientOptions

@app.post("/predict")
async def predict_raga(req: PredictRequest, authorization: str = Header(None)):
    start_time = time.time()
    
    if not authorization:
        raise HTTPException(status_code=401, detail="No authorization header")
        
    token = authorization.replace("Bearer ", "")
    user_supabase = create_client(url, key, options=ClientOptions(headers={"Authorization": f"Bearer {token}"}))

    # 1. Get audio upload details
    try:
        response = user_supabase.table("audio_uploads").select("*").eq("id", req.audio_upload_id).execute()
        if not response.data:
            raise HTTPException(status_code=404, detail="Audio upload not found")
        audio_upload = response.data[0]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch audio details: {str(e)}")

    file_path = audio_upload["file_path"]

    # 2. Download file from Supabase Storage
    try:
        import httpx
        signed_url_res = user_supabase.storage.from_("audio-uploads").create_signed_url(file_path, 3600)
        signed_url = signed_url_res.get('signedUrl', signed_url_res.get('signedURL'))
        if not signed_url:
            signed_url = user_supabase.storage.from_("audio-uploads").get_public_url(file_path)
            
        with httpx.stream("GET", signed_url, timeout=600.0) as r:
            r.raise_for_status()
            with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as tmp_file:
                for chunk in r.iter_bytes(chunk_size=8192*4):
                    tmp_file.write(chunk)
                tmp_file_path = tmp_file.name
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to download audio file: {str(e)}")

    # 3. Predict
    try:
        y, sr = librosa.load(tmp_file_path, sr=SAMPLE_RATE)
        y, _ = librosa.effects.trim(y)
        non_mute_intervals = librosa.effects.split(y, top_db=30)
        if len(non_mute_intervals) > 0:
            y = np.concatenate([y[s:e] for s, e in non_mute_intervals])

        if len(y) < CHUNK_SAMPLES:
            y = np.pad(y, (0, CHUNK_SAMPLES - len(y)))

        all_probs = []
        step = CHUNK_SAMPLES // 2
        TTA_SHIFTS = [-2, 0, 2]
        
        for start in range(0, max(1, len(y) - CHUNK_SAMPLES + 1), step):
            chunk = y[start:start + CHUNK_SAMPLES]
            if len(chunk) < CHUNK_SAMPLES:
                continue
            matrix = extract_swara_matrix(chunk, sr)
            if matrix is not None:
                chunk_probs = []
                base_tensor = torch.tensor(matrix, dtype=torch.float32).unsqueeze(0).unsqueeze(0).to(device)
                for shift in TTA_SHIFTS:
                    t = torch.roll(base_tensor, shifts=shift, dims=2) if shift != 0 else base_tensor
                    with torch.no_grad():
                        probs = torch.softmax(model(t), dim=1).squeeze(0).cpu().numpy()
                        chunk_probs.append(probs)
                all_probs.append(np.mean(chunk_probs, axis=0))

        if not all_probs:
            raise HTTPException(status_code=400, detail="Audio too short or silent")

        mean_probs = np.mean(all_probs, axis=0)
        
        # Format predictions
        predictions_formatted = []
        for idx in range(len(CLASS_MAPPING)):
            predictions_formatted.append({
                "raga": CLASS_MAPPING[idx],
                "confidence": float(mean_probs[idx])
            })
        
        predictions_formatted.sort(key=lambda x: x["confidence"], reverse=True)
        primary_raga = predictions_formatted[0]
        
        features_extracted = {
            "mfcc_mean": [], # mocked for db size, can extract real
            "chroma_mean": [],
        }

    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")
    finally:
        if os.path.exists(tmp_file_path):
            os.remove(tmp_file_path)

    processing_time = int((time.time() - start_time) * 1000)

    # 4. Save to DB
    try:
        pred_data = {
            "user_id": req.user_id,
            "audio_upload_id": req.audio_upload_id,
            "predicted_raga": primary_raga["raga"],
            "confidence": primary_raga["confidence"],
            "all_predictions": predictions_formatted,
            "features_extracted": features_extracted,
            "status": "completed",
            "processing_time_ms": processing_time
        }
        res = user_supabase.table("predictions").insert(pred_data).execute()
        if not res.data:
            raise Exception("Failed to insert prediction")
        prediction_record = res.data[0]
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

    # 5. Return result
    return {
        "success": True,
        "prediction": {
            "id": prediction_record["id"],
            "raga": primary_raga["raga"],
            "confidence": primary_raga["confidence"],
            "all_predictions": predictions_formatted[:5],
            "features": features_extracted,
            "processing_time_ms": processing_time
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
