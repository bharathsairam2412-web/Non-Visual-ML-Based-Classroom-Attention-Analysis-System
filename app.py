from flask import Flask, render_template, jsonify, request
import random
from datetime import datetime, timedelta
import joblib
import pandas as pd
import warnings
warnings.filterwarnings('ignore')

app = Flask(__name__)

# Load the Attention Model
try:
    # Force the absolute path to ensure the correct model is loaded, regardless of where the server starts
    model_path = r'C:\FIELD PROJECT\attention_model.pkl'
    ML_MODEL = joblib.load(model_path)
    print(f"Successfully loaded ML model from: {model_path}")
except Exception as e:
    print(f"Warning: Could not load model from {model_path}. ML inference will be disabled.", e)
    ML_MODEL = None

# Global session config
SESSION = {
    "start": "08:00",
    "end": "12:00",
    "num_students": 50
}

def generate_student_data(session_start="08:00", session_end="12:00", num_students=50):
    """Generate simulated student data relative to the given session window."""
    data = []
    today = datetime.now().replace(second=0, microsecond=0)

    # Parse session start and end into datetime objects for today
    s_h, s_m = map(int, session_start.split(":"))
    e_h, e_m = map(int, session_end.split(":"))
    session_start_dt = today.replace(hour=s_h, minute=s_m)
    session_end_dt   = today.replace(hour=e_h, minute=e_m)

    for i in range(1, num_students + 1):
        # Entry: ±15 min around session start
        entry_offset = random.randint(-15, 15)
        entry_time = session_start_dt + timedelta(minutes=entry_offset)

        # Exit: ±15 min around session end
        exit_offset = random.randint(-15, 15)
        exit_time = session_end_dt + timedelta(minutes=exit_offset)

        is_late = entry_time > session_start_dt
        is_early_exit = exit_time < session_end_dt

        data.append({
            "id": f"STU{i:03d}",
            "name": f"Student {i}",
            "entry_time": entry_time.strftime("%H:%M"),
            "exit_time": exit_time.strftime("%H:%M"),
            "is_late": is_late,
            "is_early_exit": is_early_exit
        })
    return data

STUDENT_DATA = generate_student_data(SESSION["start"], SESSION["end"])

# Web routes
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html")

@app.route("/records")
def records():
    return render_template("data.html")

@app.route("/about")
def about():
    return render_template("about.html")

# API routes
@app.route("/session")
def api_get_session():
    """Returns the current session config (start, end, num_students)."""
    return jsonify(SESSION)

@app.route("/data")
def api_data():
    """Returns student attendance data"""
    return jsonify(STUDENT_DATA)

@app.route("/set-session", methods=["POST"])
def api_set_session():
    """Accepts session start/end times + student count, regenerates student data."""
    global STUDENT_DATA, SESSION
    body = request.json

    session_start = body.get("session_start", "08:00").strip()
    session_end   = body.get("session_end",   "12:00").strip()
    num_students  = body.get("num_students", 50)

    # Validate HH:MM format
    try:
        datetime.strptime(session_start, "%H:%M")
        datetime.strptime(session_end,   "%H:%M")
    except ValueError:
        return jsonify({"error": "Invalid time format. Use HH:MM (e.g. 09:00)."}), 400

    if session_start >= session_end:
        return jsonify({"error": "Session start time must be before end time."}), 400

    # Validate student count
    try:
        num_students = int(num_students)
        if num_students < 1 or num_students > 500:
            return jsonify({"error": "Number of students must be between 1 and 500."}), 400
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid number of students."}), 400

    SESSION["start"]        = session_start
    SESSION["end"]          = session_end
    SESSION["num_students"] = num_students
    STUDENT_DATA = generate_student_data(session_start, session_end, num_students)

    total = len(STUDENT_DATA)
    late_count  = sum(1 for s in STUDENT_DATA if s["is_late"])
    early_count = sum(1 for s in STUDENT_DATA if s["is_early_exit"])
    late_pct  = round((late_count  / total) * 100, 1) if total > 0 else 0
    early_pct = round((early_count / total) * 100, 1) if total > 0 else 0

    return jsonify({
        "session_start":    session_start,
        "session_end":      session_end,
        "num_students":     num_students,
        "late_percentage":  late_pct,
        "early_percentage": early_pct,
        "message": f"Session updated to {session_start} – {session_end} with {num_students} students. Data regenerated."
    })

@app.route("/stats")
def api_stats():
    """Returns aggregated stats (Late Arrival %, Early Exit %, Average Noise, Interaction Count)"""
    total_students = len(STUDENT_DATA)
    late_count = sum(1 for s in STUDENT_DATA if s["is_late"])
    early_exit_count = sum(1 for s in STUDENT_DATA if s["is_early_exit"])
    
    late_percentage = (late_count / total_students) * 100 if total_students > 0 else 0
    early_percentage = (early_exit_count / total_students) * 100 if total_students > 0 else 0
    
    # Simulate noise (40-80 dB) as requested
    avg_noise = round(random.uniform(40.0, 80.0), 1)
    
    # Simulate interaction counts
    interaction_count = random.randint(10, 150)
    
    # Simulate a daily trend or history of noise to plot for the chart
    noise_history = [round(random.uniform(40.0, 80.0), 1) for _ in range(6)]
    noise_history.append(avg_noise) # current average
    
    # ML Prediction
    predicted_attention = "Unknown"
    if ML_MODEL:
        try:
            # Model features: ['Avg_Noise_dB', 'Late_Arrival_Percent', 'Early_Exit_Percent', 'Interaction_Count']
            features = ['Avg_Noise_dB', 'Late_Arrival_Percent', 'Early_Exit_Percent', 'Interaction_Count']
            df = pd.DataFrame([{
                'Avg_Noise_dB': avg_noise,
                'Late_Arrival_Percent': late_percentage,
                'Early_Exit_Percent': early_percentage,
                'Interaction_Count': interaction_count
            }])[features] # Force order
            
            prediction = ML_MODEL.predict(df)
            pred_val = int(prediction[0])
            label_map = {0: "Low", 1: "Medium", 2: "High"}
            predicted_attention = label_map.get(pred_val, "Unknown")
        except Exception as e:
            print("Error during ML prediction:", e)

    return jsonify({
        "late_percentage": round(late_percentage, 1),
        "early_percentage": round(early_percentage, 1),
        "avg_noise": avg_noise,
        "interaction_count": interaction_count,
        "noise_history": noise_history,
        "attention_level": predicted_attention
    })

@app.route("/predict", methods=["POST"])
def api_predict():
    """Predicts attention based on user-provided metrics"""
    data = request.json
    avg_noise = float(data.get('avg_noise', 0.0))
    late_percentage = float(data.get('late_percentage', 0.0))
    early_percentage = float(data.get('early_percentage', 0.0))
    interaction_count = int(data.get('interaction_count', 0))

    # Reject negative values
    if avg_noise < 0 or late_percentage < 0 or early_percentage < 0 or interaction_count < 0:
        return jsonify({"error": "Negative values are not allowed. Please provide 0 or positive numbers."}), 400
    
    predicted_attention = "Unknown"
    if ML_MODEL:
        try:
            features = ['Avg_Noise_dB', 'Late_Arrival_Percent', 'Early_Exit_Percent', 'Interaction_Count']
            df = pd.DataFrame([{
                'Avg_Noise_dB': avg_noise,
                'Late_Arrival_Percent': late_percentage,
                'Early_Exit_Percent': early_percentage,
                'Interaction_Count': interaction_count
            }])[features] # Force order
            
            prediction = ML_MODEL.predict(df)
            pred_val = int(prediction[0])
            label_map = {0: "Low", 1: "Medium", 2: "High"}
            predicted_attention = label_map.get(pred_val, "Unknown")
            
            # Debugging log
            print("--- ML Debug Start ---")
            print(f"Input DF:\n{df}")
            print(f"Features: {df.columns.tolist()}")
            print(f"Dtypes:\n{df.dtypes}")
            print(f"Raw Prediction: {prediction} (type: {type(prediction)})")
            print(f"Final Label: {predicted_attention}")
            print("--- ML Debug End ---")
        except Exception as e:
            print("Error during ML prediction:", e)
            
    return jsonify({
        "avg_noise": avg_noise,
        "late_percentage": late_percentage,
        "early_percentage": early_percentage,
        "interaction_count": interaction_count,
        "attention_level": predicted_attention
    })

if __name__ == "__main__":
    # host='0.0.0.0' allows access from other devices on the same network
    app.run(debug=True, host='0.0.0.0')
