import os
import json
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

app = FastAPI(title="AquaMonitor Backend")

# Simulate 2023 Data
np.random.seed(42)
dates = pd.date_range(start="2023-01-01", end="2023-12-31", freq="D")
n_days = len(dates)

# Generate baseline data
ph_base = np.random.normal(7.5, 0.2, n_days)
# Inject anomalies for pH to hit exactly 10 anomalies around May/July as in the app specification
anomaly_indices = [92, 140, 143, 195, 201, 250, 260, 275, 280, 300]
for idx in anomaly_indices:
    if idx < n_days:
        ph_base[idx] = ph_base[idx] - 1.5 if idx % 2 == 0 else ph_base[idx] + 1.8

temperature = np.random.normal(16.0, 5.0, n_days)
temperature = np.clip(temperature, 5.0, 26.8)  # ensure max ~26.8
water_level = np.random.normal(2.5, 0.5, n_days)
water_level = np.clip(water_level, 1.75, 3.84)
dissolved_o2 = np.random.normal(8.7, 1.0, n_days)

# Rainfall with spikes
rainfall = np.random.exponential(scale=5, size=n_days)
rainfall[rainfall < 2] = 0
# Rescale to match total ~2754mm
rainfall = rainfall * (2754 / np.sum(rainfall))

df = pd.DataFrame({
    "date": dates.strftime("%Y-%m-%d"),
    "ph": np.round(ph_base, 2),
    "temperature": np.round(temperature, 2),
    "water_level": np.round(water_level, 2),
    "dissolved_o2": np.round(dissolved_o2, 2),
    "rainfall": np.round(rainfall, 2)
})

# App Endpoints
@app.get("/api/data")
async def get_data():
    return df.to_dict(orient="records")

@app.get("/api/anomalies")
async def get_anomalies():
    # Example logic: points > 2 std dev for pH
    mean_ph = df["ph"].mean()
    std_ph = df["ph"].std()
    upper_bound = mean_ph + 2 * std_ph
    lower_bound = mean_ph - 2 * std_ph
    
    anomalies = df[(df["ph"] > upper_bound) | (df["ph"] < lower_bound)]
    return {
        "mean": mean_ph,
        "upper_bound": upper_bound,
        "lower_bound": lower_bound,
        "anomalies": anomalies.to_dict(orient="records")
    }

@app.get("/api/forecast")
async def get_forecast():
    # 30 day forecast using simple moving average on last 30 days
    last_30 = df.tail(30)["water_level"].mean()
    future_dates = pd.date_range(start="2024-01-01", periods=30, freq="D")
    forecast = np.random.normal(last_30, 0.2, 30)
    
    res = []
    for i, d in enumerate(future_dates):
        res.append({
            "date": d.strftime("%Y-%m-%d"),
            "predicted_water_level": round(forecast[i], 2),
            "upper_bound": round(forecast[i] + 0.4, 2),
            "lower_bound": round(forecast[i] - 0.4, 2)
        })
    return res

class ChatRequest(BaseModel):
    message: str
    context: str = ""

@app.post("/api/chat")
async def chat(request: ChatRequest):
    # Mock RAG AI logic
    msg = request.message.lower()
    if "water level" in msg and "july" in msg:
        reply = "The highest water level in July 2023 was 3.84m on July 15."
    elif "anomal" in msg:
        reply = "There were 10 pH anomalies detected in the selected date range. The highest concentration of anomalies was during the summer months."
    elif "ph" in msg:
        reply = "The average pH over 2023 was 7.48. However, multiple anomalies dropped below 6.0, indicating slight acidity spikes likely related to rainfall."
    else:
        reply = f"Based on the sensor data, I can see trends corresponding to your question about '{request.message}'. The system is within normal operating ranges for most of the year, with notable anomalies in pH during heavy rainfall."
    return {"reply": reply}

# Serve the standard static files
app.mount("/static", StaticFiles(directory=os.path.join(os.path.dirname(__file__), "static")), name="static")

@app.get("/")
async def serve_index():
    index_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    return FileResponse(index_path)

# Serve the index.html for any other path (SPA routing)
@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API route not found")
    index_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
    return FileResponse(index_path)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
