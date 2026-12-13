import apiClient from "./axios";

export async function getAlerts() {
  const response = await apiClient.get("/alerts");
  return response.data;
}

export async function updateAlertStatus(alertId, status) {
  const response = await apiClient.patch(`/alerts/${alertId}/status`, {
    status,
  });
  return response.data;
}
