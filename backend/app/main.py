
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.database import engine, Base

# Import models so SQLAlchemy registers their tables
from app.models.user import User
from app.models.organization import Organization
from app.models.machine import Machine, MachineType

# Create database tables
Base.metadata.create_all(bind=engine)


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
        "database": "configured"
    }
