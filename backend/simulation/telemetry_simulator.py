
import time
import random
import requests

BASE_URL = "http://127.0.0.1:8000/api/v1"

EMAIL = input("Enter company admin email: ").strip()
PASSWORD = input("Enter company admin password: ").strip()
MACHINE_ID = int(input("Enter machine ID (Heater-001 = 1): "))

# Authenticate with CloudSense-AI
login_response = requests.post(
    f"{BASE_URL}/auth/login",
    json={
        "email": EMAIL,
        "password": PASSWORD
    },
    timeout=10
)

if login_response.status_code != 200:
    print("Login failed:", login_response.text)
    raise SystemExit

token = login_response.json()["access_token"]

headers = {
    "Authorization": f"Bearer {token}",
    "Content-Type": "application/json"
}

print("\nCloudSense-AI telemetry simulator started.")
print("Press CTRL+C to stop.\n")

counter = 0

try:
    while True:
        counter += 1

        # Generate normal operating readings
        temperature = round(random.uniform(68, 84), 2)
        current = round(random.uniform(3.3, 5.0), 2)
        voltage = round(random.uniform(219, 222), 2)

        # Inject an abnormal reading every 10th cycle
        if counter % 10 == 0:
            temperature = round(random.uniform(130, 160), 2)
            current = round(random.uniform(10, 14), 2)
            print("\n*** SIMULATED ABNORMAL CONDITION ***")

        payload = {
            "sensor_values": {
                "temperature": temperature,
                "current": current,
                "voltage": voltage
            }
        }

        try:
            response = requests.post(
                f"{BASE_URL}/machines/{MACHINE_ID}/telemetry",
                json=payload,
                headers=headers,
                timeout=10
            )

            if response.status_code == 200:
                result = response.json()

                print(
                    f"Reading #{counter} | "
                    f"Temperature: {temperature} °C | "
                    f"Current: {current} A | "
                    f"Prediction: {result['prediction']} | "
                    f"Alert: {result['alert_generated']}"
                )
            else:
                print("API Error:", response.status_code, response.text)

        except requests.RequestException as error:
            print("Connection error:", error)

        time.sleep(5)

except KeyboardInterrupt:
    print("\nTelemetry simulator stopped.")
