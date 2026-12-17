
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
    organization_id: Optional[int] = None
    supported_parameters: list[MachineParameter]


class MachineTypeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=255)
    supported_parameters: list[MachineParameter] = Field(min_length=1)
    is_global: bool = False


class MachineTypeUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    description: Optional[str] = Field(default=None, max_length=255)
    supported_parameters: Optional[list[MachineParameter]] = Field(
        default=None,
        min_length=1
    )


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
