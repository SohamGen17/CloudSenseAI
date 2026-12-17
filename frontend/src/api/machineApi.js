import apiClient from "./axios";

export async function getMachineTypes() {
  const response = await apiClient.get("/machine-types");
  return response.data;
}

export async function createMachineType(payload) {
  const response = await apiClient.post("/machine-types", payload);
  return response.data;
}

export async function getMachines() {
  const response = await apiClient.get("/machines");
  return response.data;
}

export async function getMachineById(machineId) {
  const response = await apiClient.get(`/machines/${machineId}`);
  return response.data;
}

export async function registerMachine(payload) {
  const response = await apiClient.post("/machines", payload);
  return response.data;
}

export async function updateMachineStatus(machineId, status) {
  const response = await apiClient.patch(`/machines/${machineId}/status`, {
    status,
  });
  return response.data;
}

export async function deleteMachine(machineId) {
  const response = await apiClient.delete(`/machines/${machineId}`);
  return response.data;
}
