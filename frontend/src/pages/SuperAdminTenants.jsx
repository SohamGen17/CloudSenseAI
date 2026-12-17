import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Ban,
  Building2,
  CheckCircle2,
  Cpu,
  Eye,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { extractApiError } from "../api/axios";
import {
  getPlatformOverview,
  getTenants,
  inspectTenant,
  updateTenantStatus,
} from "../api/superAdminApi";
import KpiCard from "../components/common/KpiCard";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  TableSkeleton,
} from "../components/common/StateFeedback";
import StatusBadge from "../components/common/StatusBadge";
import PageHeader from "../components/layout/PageHeader";
import { useAuth } from "../context/AuthContext";
import { formatDateTime, formatNumber } from "../utils/formatters";

const TENANT_FILTERS = ["ALL", "ACTIVE", "SUSPENDED"];

export default function SuperAdminTenants() {
  const { user } = useAuth();

  const [overview, setOverview] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrgId, setUpdatingOrgId] = useState(null);

  const [inspectedOrg, setInspectedOrg] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [overviewRes, tenantsRes] = await Promise.all([
        getPlatformOverview(),
        getTenants(),
      ]);
      setOverview(overviewRes);
      setTenants(tenantsRes?.tenants || []);
    } catch (err) {
      setError(extractApiError(err, "Failed to load platform tenant directory."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!inspectedOrg && !inspectLoading) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setInspectedOrg(null);
        setInspectError("");
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [inspectedOrg, inspectLoading]);

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenants.filter((tenant) => {
      if (statusFilter === "ACTIVE" && !tenant.is_active) return false;
      if (statusFilter === "SUSPENDED" && tenant.is_active) return false;
      if (!q) return true;
      return (
        tenant.name.toLowerCase().includes(q) ||
        (tenant.industry || "").toLowerCase().includes(q) ||
        tenant.email.toLowerCase().includes(q) ||
        String(tenant.id).includes(q)
      );
    });
  }, [tenants, statusFilter, searchQuery]);

  async function handleToggleTenantStatus(tenant) {
    const nextActive = !tenant.is_active;
    setUpdatingOrgId(tenant.id);
    try {
      const res = await updateTenantStatus(tenant.id, nextActive);
      toast.success(res.message);
      await fetchData();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update organization status."));
    } finally {
      setUpdatingOrgId(null);
    }
  }

  async function handleInspectTenant(orgId) {
    setInspectLoading(true);
    setInspectError("");
    setInspectedOrg({ organization: { id: orgId, name: "Loading..." } });
    try {
      const data = await inspectTenant(orgId);
      setInspectedOrg(data);
    } catch (err) {
      setInspectError(extractApiError(err, "Failed to inspect tenant."));
    } finally {
      setInspectLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Governance"
        title="Multi-Tenant Directory"
        subtitle="Monitor every registered organization, enforce account suspension controls, and inspect tenant fleets in read-only support mode."
        actions={
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="btn-secondary"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        }
      />

      {/* Platform KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          label="Organizations"
          value={overview?.total_organizations ?? 0}
          sublabel={`${overview?.active_organizations ?? 0} active`}
          icon={Building2}
          tone="blue"
          loading={loading}
        />
        <KpiCard
          label="Suspended"
          value={overview?.suspended_organizations ?? 0}
          sublabel="Access blocked"
          icon={Ban}
          tone={(overview?.suspended_organizations ?? 0) > 0 ? "red" : "emerald"}
          loading={loading}
        />
        <KpiCard
          label="Platform Users"
          value={overview?.total_users ?? 0}
          sublabel="Registered accounts"
          icon={Users}
          tone="cyan"
          loading={loading}
        />
        <KpiCard
          label="Fleet Assets"
          value={overview?.total_machines ?? 0}
          sublabel={`${overview?.active_machines ?? 0} active`}
          icon={Cpu}
          tone="blue"
          loading={loading}
        />
        <KpiCard
          label="Predictions"
          value={overview?.total_predictions ?? 0}
          sublabel={`${formatNumber(overview?.total_readings ?? 0)} readings`}
          icon={Activity}
          tone="cyan"
          loading={loading}
        />
        <KpiCard
          label="Open Alerts"
          value={overview?.open_alerts ?? 0}
          sublabel="Across all tenants"
          icon={ShieldAlert}
          tone={(overview?.open_alerts ?? 0) > 0 ? "amber" : "emerald"}
          loading={loading}
        />
      </section>

      {/* Filter Bar */}
      <section className="industrial-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {TENANT_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setStatusFilter(filter)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === filter
                  ? "bg-[#3B82F6] text-white"
                  : "bg-[#080D18] text-slate-400 border border-slate-800 hover:text-slate-200"
              }`}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search company, industry, or email..."
            className="industrial-input pl-9 py-2"
          />
        </div>
      </section>

      {/* Tenants Table */}
      <section className="industrial-card overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} columns={7} />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              title="Unable to load tenants"
              message={error}
              onRetry={fetchData}
            />
          </div>
        ) : filteredTenants.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No matching organizations"
            description="Adjust your status filter or search query."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/90 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">Organization</th>
                  <th className="py-3.5 px-4">Industry</th>
                  <th className="py-3.5 px-4">Account Status</th>
                  <th className="py-3.5 px-4 text-right">Users</th>
                  <th className="py-3.5 px-4 text-right">Machines</th>
                  <th className="py-3.5 px-4 text-right">Readings / Alerts</th>
                  <th className="py-3.5 px-4 text-right">Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredTenants.map((tenant) => {
                  const isOwnOrg = tenant.id === user?.organization_id;
                  const isUpdating = updatingOrgId === tenant.id;
                  return (
                    <tr
                      key={tenant.id}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#F8FAFC]">
                            {tenant.name}
                          </span>
                          {isOwnOrg && (
                            <span className="rounded bg-[#06B6D4]/15 border border-[#06B6D4]/30 px-1.5 py-0.5 font-mono text-[10px] text-[#22D3EE]">
                              HOST
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {tenant.email} •{" "}
                          <span className="font-mono text-slate-500">
                            ORG-{String(tenant.id).padStart(4, "0")}
                          </span>
                        </p>
                      </td>
                      <td className="py-4 px-4 text-slate-300 whitespace-nowrap">
                        {tenant.industry || "—"}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        {tenant.is_active ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-red-500/35 bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-red-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                            Suspended
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatNumber(tenant.users_count)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatNumber(tenant.machines_count)}{" "}
                        <span className="text-slate-500">
                          ({tenant.active_machines_count} active)
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-slate-200">
                          {formatNumber(tenant.readings_count)}
                        </span>
                        <span className="text-slate-600 mx-1.5">/</span>
                        <span
                          className={
                            tenant.open_alerts_count > 0
                              ? "text-red-400 font-semibold"
                              : "text-emerald-400"
                          }
                        >
                          {formatNumber(tenant.open_alerts_count)} open
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleInspectTenant(tenant.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-800/80 border border-slate-700/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700/70 transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
                            Inspect
                          </button>
                          {!isOwnOrg && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleToggleTenantStatus(tenant)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                                tenant.is_active
                                  ? "bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20"
                                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                              }`}
                            >
                              {tenant.is_active ? (
                                <>
                                  <Ban className="h-3 w-3" />
                                  {isUpdating ? "..." : "Suspend"}
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  {isUpdating ? "..." : "Reactivate"}
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Read-Only Support Inspection Modal */}
      {inspectedOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={() => setInspectedOrg(null)}
          />

          <div className="relative z-10 w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#111C2D] border border-slate-700/60 shadow-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-[#22D3EE]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    Support Inspection — {inspectedOrg.organization?.name}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Read-only cross-tenant diagnostic snapshot
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedOrg(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                aria-label="Close inspection"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {inspectLoading ? (
                <LoadingState label="Loading tenant telemetry snapshot..." />
              ) : inspectError ? (
                <ErrorState
                  title="Inspection failed"
                  message={inspectError}
                  onRetry={() =>
                    handleInspectTenant(inspectedOrg.organization?.id)
                  }
                />
              ) : (
                <>
                  {/* Users */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                      Organization Users ({inspectedOrg.users?.length || 0})
                    </h3>
                    <div className="rounded-lg border border-slate-800 bg-[#080D18] divide-y divide-slate-800/70 text-xs">
                      {(inspectedOrg.users || []).map((u) => (
                        <div
                          key={u.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                        >
                          <div>
                            <span className="font-medium text-slate-100">
                              {u.name}
                            </span>{" "}
                            <span className="text-slate-400">({u.email})</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="rounded bg-[#3B82F6]/15 border border-[#3B82F6]/30 px-2 py-0.5 font-mono text-[10px] uppercase text-[#60A5FA]">
                              {u.role}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {formatDateTime(u.created_at)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Machines */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                      Registered Machines ({inspectedOrg.machines?.length || 0})
                    </h3>
                    {(inspectedOrg.machines || []).length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No machines registered by this organization.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#080D18]">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                              <th className="py-2.5 px-3">Machine</th>
                              <th className="py-2.5 px-3">Category</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3 text-right">Readings</th>
                              <th className="py-2.5 px-3 text-right">Predictions</th>
                              <th className="py-2.5 px-3 text-right">Open Alerts</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {inspectedOrg.machines.map((m) => (
                              <tr key={m.id}>
                                <td className="py-2.5 px-3 font-medium text-slate-100">
                                  {m.name}{" "}
                                  <span className="font-mono text-[11px] text-slate-500">
                                    #{m.id}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-300">
                                  {m.machine_type}
                                </td>
                                <td className="py-2.5 px-3">
                                  <StatusBadge value={m.status} />
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                                  {formatNumber(m.readings_count)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                                  {formatNumber(m.predictions_count)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-200">
                                  {formatNumber(m.open_alerts_count)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Recent Alerts */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                      Recent Alerts ({inspectedOrg.recent_alerts?.length || 0})
                    </h3>
                    {(inspectedOrg.recent_alerts || []).length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No alerts recorded for this organization.
                      </p>
                    ) : (
                      <div className="rounded-lg border border-slate-800 bg-[#080D18] divide-y divide-slate-800/70 text-xs">
                        {inspectedOrg.recent_alerts.map((a) => (
                          <div
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <StatusBadge value={a.status} />
                              <span className="text-slate-200 truncate">
                                {a.message}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-slate-500">
                              {formatDateTime(a.created_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
