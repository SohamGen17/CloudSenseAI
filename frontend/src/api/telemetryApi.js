import apiClient from "./axios";

export async function uploadMachineCsv(machineId, file, onUploadProgress) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post(
    `/machines/${machineId}/upload-csv`,
    formData,
    {
      timeout: 60000,
      onUploadProgress,
    }
  );
  return response.data;
}

export async function trainMachineModel(machineId) {
  const response = await apiClient.post(
    `/machines/${machineId}/train-model`,
    null,
    { timeout: 60000 }
  );
  return response.data;
}

export async function sendTelemetry(machineId, sensorValues) {
  const response = await apiClient.post(`/machines/${machineId}/telemetry`, {
    sensor_values: sensorValues,
  });
  return response.data;
}

export async function predictMachineAnomaly(machineId, sensorValues) {
  const response = await apiClient.post(`/machines/${machineId}/predict`, {
    sensor_values: sensorValues,
  });
  return response.data;
}

export async function getMachinePredictions(machineId) {
  const response = await apiClient.get(`/machines/${machineId}/predictions`);
  return response.data;
}
