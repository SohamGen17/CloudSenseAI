
import os
import joblib
import pandas as pd

from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from app.core.config import settings


DEFAULT_MODEL_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "trained_models"
)

MODEL_DIR = settings.MODEL_DIR.strip() or DEFAULT_MODEL_DIR

os.makedirs(MODEL_DIR, exist_ok=True)


def train_machine_model(machine_id: int, sensor_data: pd.DataFrame):
    """
    Train an Isolation Forest model for an individual machine.
    """

    if sensor_data.empty:
        raise ValueError("No historical sensor data available.")

    # Convert sensor values to numeric
    data = sensor_data.apply(pd.to_numeric, errors="coerce")

    # Reject missing or infinite values
    if data.isnull().any().any():
        raise ValueError("Sensor data contains missing or invalid values.")

    if not data.map(lambda value: pd.notna(value) and abs(value) != float("inf")).all().all():
        raise ValueError("Sensor data contains infinite values.")

    if len(data) < 10:
        raise ValueError("At least 10 historical readings are required.")

    # Standardize numerical features
    scaler = StandardScaler()
    scaled_data = scaler.fit_transform(data)

    # Train Isolation Forest
    model = IsolationForest(
        n_estimators=100,
        contamination=0.05,
        random_state=42
    )

    model.fit(scaled_data)

    # Save model and scaler together
    model_path = os.path.join(
        MODEL_DIR,
        f"machine_{machine_id}_model.joblib"
    )

    joblib.dump(
        {
            "model": model,
            "scaler": scaler,
            "features": list(data.columns)
        },
        model_path
    )

    return {
        "machine_id": machine_id,
        "training_samples": len(data),
        "features": list(data.columns),
        "model_path": model_path
    }


def predict_anomaly(machine_id: int, sensor_values: dict):
    """
    Predict whether a new sensor reading is anomalous.
    """

    model_path = os.path.join(
        MODEL_DIR,
        f"machine_{machine_id}_model.joblib"
    )

    if not os.path.exists(model_path):
        raise FileNotFoundError("No trained model found for this machine.")

    saved_data = joblib.load(model_path)

    model = saved_data["model"]
    scaler = saved_data["scaler"]
    features = saved_data["features"]

    if set(sensor_values.keys()) != set(features):
        raise ValueError("Sensor parameters do not match the trained model.")

    input_data = pd.DataFrame(
        [[sensor_values[feature] for feature in features]],
        columns=features
    )

    input_data = input_data.apply(pd.to_numeric, errors="coerce")

    if input_data.isnull().any().any():
        raise ValueError("Sensor values must be valid numbers.")

    scaled_input = scaler.transform(input_data)

    prediction = model.predict(scaled_input)[0]
    anomaly_score = model.decision_function(scaled_input)[0]

    return {
        "machine_id": machine_id,
        "prediction": "NORMAL" if prediction == 1 else "ANOMALY",
        "anomaly_score": round(float(anomaly_score), 4)
    }


def delete_machine_model(machine_id: int) -> bool:
    """
    Remove a machine's saved ML model file if one exists.
    """

    model_path = os.path.join(
        MODEL_DIR,
        f"machine_{machine_id}_model.joblib"
    )

    if os.path.exists(model_path):
        os.remove(model_path)
        return True

    return False
