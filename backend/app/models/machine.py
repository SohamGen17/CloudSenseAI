
from sqlalchemy import (
    Column,
    Integer,
    String,
    ForeignKey,
    DateTime,
    JSON
)
from sqlalchemy.sql import func

from app.core.database import Base


class MachineType(Base):
    __tablename__ = "machine_types"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(
        String(100),
        nullable=False
    )

    description = Column(String(255))

    organization_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        nullable=True,
        index=True
    )

    supported_parameters = Column(
        JSON,
        nullable=False,
        default=list
    )


class Machine(Base):
    __tablename__ = "machines"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(150), nullable=False)

    organization_id = Column(
        Integer,
        ForeignKey("organizations.id"),
        nullable=False
    )

    machine_type_id = Column(
        Integer,
        ForeignKey("machine_types.id"),
        nullable=False
    )

    parameters = Column(
        JSON,
        nullable=False,
        default=dict
    )

    status = Column(
        String(50),
        default="inactive",
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )
