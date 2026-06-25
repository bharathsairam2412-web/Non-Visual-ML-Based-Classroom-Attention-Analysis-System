# Classroom Attention Analysis System 📊🎓

An AI-powered, privacy-first **Non-Visual Classroom Attention Analysis System** that predicts student attention levels (**Low**, **Medium**, or **High**) using environmental and behavioral metrics instead of cameras.

---

## 🌟 Key Features
- **Privacy-First**: No visual tracking. Uses non-visual metrics:
  - **Ambient Noise (dB)**: Average room sound level.
  - **Late Arrival Rate (%)**: Percentage of late students.
  - **Early Exit Rate (%)**: Percentage of early leavers.
  - **Interaction Count**: Number of queries/interactions.
- **Machine Learning Core**: Uses a `scikit-learn` classifier (`attention_model.pkl`) trained on 50,000+ sessions.
- **Web Dashboard**: Responsive glassmorphic UI displaying live statistics and metrics.

---

## 📂 Project Architecture
```text
CLASSROOM ATTENTION ANALYSIS SYSTEM/
├── .conda/            # Virtual environment
├── static/            # CSS & JS assets
├── templates/         # Jinja2 templates (HTML layout & pages)
├── app.py             # Flask backend & ML pipeline
├── attention_model.pkl# Pre-trained ML model
├── start.bat          # Windows startup script
└── requirements.txt   # Python dependencies
```

---

## 🚀 Quick Start

### 1. Install Dependencies
Ensure Python 3.9+ is installed, then run:
```bash
pip install -r requirements.txt
```

### 2. Run the Application
- **Windows**: Double-click `start.bat`. It starts Flask and opens `http://127.0.0.1:5000` automatically.
- **Manual**: Run `python app.py` from your terminal.

---

## 🔌 API Endpoints
- `GET /data` - Returns student attendance records.
- `POST /set-session` - Configures the session parameters and regenerates simulated data.
- `GET /stats` - Returns live aggregated statistics and predicted attention level.
- `POST /predict` - Accepts custom metrics payload (`{"avg_noise": float, "late_percentage": float, "early_percentage": float, "interaction_count": int}`) and returns the ML prediction.
