
from pydantic import BaseModel, Field
from typing import Optional


class MachineParameter(BaseModel):
    name: str
    unit: str
    description: Optional[str] = None


class MachineTypeResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    supported_parameters: list[MachineParameter]


class MachineCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    machine_type_id: int
    parameters: dict[str, str]


class MachineStatusUpdate(BaseModel):
    status: str


class MachineResponse(BaseModel):
    id: int
    name: str
    organization_id: int
    machine_type_id: int
    parameters: dict
    status: str

    class Config:
        from_attributes = True
