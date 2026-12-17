import apiClient from "./axios";

export async function getPlatformOverview() {
  const response = await apiClient.get("/super-admin/overview");
  return response.data;
}

export async function getTenants() {
  const response = await apiClient.get("/super-admin/tenants");
  return response.data;
}

export async function updateTenantStatus(orgId, isActive) {
  const response = await apiClient.patch(`/super-admin/tenants/${orgId}/status`, {
    is_active: isActive,
  });
  return response.data;
}

export async function inspectTenant(orgId) {
  const response = await apiClient.get(`/super-admin/tenants/${orgId}/inspect`);
  return response.data;
}

export async function getAllCatalogMachineTypes() {
  const response = await apiClient.get("/super-admin/machine-types");
  return response.data;
}

export async function createGlobalMachineType(payload) {
  const response = await apiClient.post("/super-admin/machine-types", payload);
  return response.data;
}

export async function updateCatalogMachineType(typeId, payload) {
  const response = await apiClient.patch(
    `/super-admin/machine-types/${typeId}`,
    payload
  );
  return response.data;
}

export async function deleteCatalogMachineType(typeId) {
  const response = await apiClient.delete(`/super-admin/machine-types/${typeId}`);
  return response.data;
}
