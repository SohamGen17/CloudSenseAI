
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.core.database import engine, Base


# Import all models
from app.models.organization import Organization
from app.models.user import User
from app.models.machine import Machine, MachineType

from app.auth.routes import router as auth_router

from app.machines.routes import router as machine_router

from app.core.database import engine, Base, SessionLocal

from app.models.reading import SensorReading

from app.machines.data_routes import router as data_router

from app.models.prediction import Prediction

from app.models.alert import Alert

# Create missing database tables
Base.metadata.create_all(bind=engine)

# Development migration: add role column if database was
# created before the role field was added to User.
with engine.begin() as connection:
    columns = inspect(connection).get_columns("users")
    if not any(column["name"] == "role" for column in columns):
        connection.execute(
            text(
                "ALTER TABLE users "
                "ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'admin'"
            )
        )


app = FastAPI(
    title="CloudSense-AI API",
    description="Industrial Predictive Maintenance Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)

app.include_router(machine_router)

app.include_router(data_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to CloudSense-AI",
        "status": "online"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "CloudSense-AI"
    }


def seed_machine_types():
    db = SessionLocal()

    try:
        if db.query(MachineType).count() == 0:

            heater = MachineType(
                name="Industrial Heater",
                description="Industrial heating equipment monitoring",
                supported_parameters=[
                    {
                        "name": "temperature",
                        "unit": "°C",
                        "description": "Operating temperature"
                    },
                    {
                        "name": "current",
                        "unit": "A",
                        "description": "Electrical current"
                    },
                    {
                        "name": "voltage",
                        "unit": "V",
                        "description": "Supply voltage"
                    },
                    {
                        "name": "heating_duration",
                        "unit": "minutes",
                        "description": "Heating duration"
                    }
                ]
            )

            motor = MachineType(
                name="Electric Motor",
                description="Industrial electric motor monitoring",
                supported_parameters=[
                    {
                        "name": "temperature",
                        "unit": "°C",
                        "description": "Motor temperature"
                    },
                    {
                        "name": "vibration",
                        "unit": "mm/s",
                        "description": "Motor vibration"
                    },
                    {
                        "name": "rpm",
                        "unit": "RPM",
                        "description": "Rotational speed"
                    },
                    {
                        "name": "current",
                        "unit": "A",
                        "description": "Electrical current"
                    }
                ]
            )

            db.add_all([heater, motor])
            db.commit()

    finally:
        db.close()


seed_machine_types()


