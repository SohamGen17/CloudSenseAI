import apiClient from "./axios";

export async function getDashboardSummary() {
  const response = await apiClient.get("/dashboard/summary");
  return response.data;
}

export async function getPredictionTrends() {
  const response = await apiClient.get("/dashboard/prediction-trends");
  return response.data;
}

export async function getMachineAnalytics() {
  const response = await apiClient.get("/dashboard/machine-analytics");
  return response.data;
}
