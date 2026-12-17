import axios from "axios";
import apiClient, { API_ORIGIN } from "./axios";

export async function loginUser({ email, password }) {
  const response = await apiClient.post("/auth/login", { email, password });
  return response.data;
}

export async function registerCompany({
  company_name,
  industry,
  name,
  email,
  password,
}) {
  const response = await apiClient.post("/auth/register", {
    company_name,
    industry,
    name,
    email,
    password,
  });
  return response.data;
}

export async function checkBackendHealth() {
  const response = await axios.get(`${API_ORIGIN}/health`, { timeout: 5000 });
  return response.data;
}

export async function updateAccountCredentials(payload) {
  const response = await apiClient.patch("/auth/credentials", payload);
  return response.data;
}
