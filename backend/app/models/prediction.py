
from sqlalchemy import (
    Column,
    Integer,
    Float,
    String,
    ForeignKey,
    DateTime
)
from sqlalchemy.sql import func

from app.core.database import Base


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)

    organization_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        nullable=False,
        index=True
    )

    machine_id = Column(
        Integer,
        ForeignKey("machines.id"),
        nullable=False,
        index=True
    )

    prediction = Column(
        String(50),
        nullable=False
    )

    anomaly_score = Column(
        Float,
        nullable=False
    )

    sensor_values = Column(
        String,
        nullable=False
    )

    predicted_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
