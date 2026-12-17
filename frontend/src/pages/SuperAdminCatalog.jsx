import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Edit3,
  Globe,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { extractApiError } from "../api/axios";
import {
  deleteCatalogMachineType,
  getAllCatalogMachineTypes,
} from "../api/superAdminApi";
import KpiCard from "../components/common/KpiCard";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "../components/common/StateFeedback";
import PageHeader from "../components/layout/PageHeader";
import CreateMachineTypeModal from "../components/machines/CreateMachineTypeModal";
import { formatNumber, formatParamLabel } from "../utils/formatters";

export default function SuperAdminCatalog() {
  const [categories, setCategories] = useState([]);
  const [scopeFilter, setScopeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAllCatalogMachineTypes();
      setCategories(res?.machine_types || []);
    } catch (err) {
      setError(extractApiError(err, "Failed to load machine category catalog."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const counts = useMemo(() => {
    const globalCount = categories.filter((c) => c.scope === "global").length;
    const privateCount = categories.length - globalCount;
    return {
      total: categories.length,
      globalCount,
      privateCount,
    };
  }, [categories]);

  const filteredCategories = useMemo(() => {
    if (scopeFilter === "GLOBAL") {
      return categories.filter((c) => c.scope === "global");
    }
    if (scopeFilter === "PRIVATE") {
      return categories.filter((c) => c.scope === "organization");
    }
    return categories;
  }, [categories, scopeFilter]);

  async function handleDeleteCategory(category) {
    setDeletingId(category.id);
    try {
      const res = await deleteCatalogMachineType(category.id);
      toast.success(res.message);
      await fetchCatalog();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to delete category."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Global Catalog & Role Protection"
        title="Machine Category Catalog"
        subtitle="Manage shared Global Catalog templates available to all tenants and audit tenant-private categories."
        actions={
          <>
            <button
              type="button"
              onClick={fetchCatalog}
              disabled={loading}
              className="btn-secondary"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setModalOpen(true);
              }}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              New Global Category
            </button>
          </>
        }
      />

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Total Categories"
          value={counts.total}
          sublabel="Across platform"
          icon={Layers}
          tone="blue"
          loading={loading}
        />
        <KpiCard
          label="Global Catalog"
          value={counts.globalCount}
          sublabel="Shared across all tenants"
          icon={Globe}
          tone="cyan"
          loading={loading}
        />
        <KpiCard
          label="Tenant-Private"
          value={counts.privateCount}
          sublabel="Scoped to single organizations"
          icon={Lock}
          tone="emerald"
          loading={loading}
        />
      </section>

      <section className="industrial-card p-4 flex items-center gap-2">
        {["ALL", "GLOBAL", "PRIVATE"].map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => setScopeFilter(filter)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              scopeFilter === filter
                ? "bg-[#3B82F6] text-white"
                : "bg-[#080D18] text-slate-400 border border-slate-800 hover:text-slate-200"
            }`}
          >
            {filter}
          </button>
        ))}
      </section>

      <section className="industrial-card overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              title="Unable to load catalog"
              message={error}
              onRetry={fetchCatalog}
            />
          </div>
        ) : filteredCategories.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No categories found"
            description="Create a Global Catalog category to make new industrial equipment types available to every organization."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/90 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Scope</th>
                  <th className="py-3.5 px-4">Owner</th>
                  <th className="py-3.5 px-4">Supported Sensors</th>
                  <th className="py-3.5 px-4 text-right">Machines Using</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredCategories.map((cat) => {
                  const isGlobal = cat.scope === "global";
                  const inUse = (cat.machines_using_count || 0) > 0;
                  return (
                    <tr
                      key={cat.id}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-4 px-4 whitespace-nowrap">
                        <p className="font-semibold text-[#F8FAFC]">{cat.name}</p>
                        {cat.description && (
                          <p className="text-[11px] text-slate-400">
                            {cat.description}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        {isGlobal ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase text-cyan-300">
                            <Globe className="h-3 w-3" />
                            Global
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-blue-500/35 bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase text-blue-300">
                            <Lock className="h-3 w-3" />
                            Private
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-slate-300 whitespace-nowrap">
                        {cat.organization_name}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-md">
                          {(cat.supported_parameters || []).map((param) => (
                            <span
                              key={param.name}
                              className="inline-flex items-center gap-1 rounded bg-[#080D18] border border-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
                            >
                              <span>{formatParamLabel(param.name)}</span>
                              <span className="font-mono text-[#38BDF8]">
                                ({param.unit})
                              </span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatNumber(cat.machines_using_count || 0)}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategory(cat);
                              setModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-800/80 border border-slate-700/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700/70 transition-colors"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-[#38BDF8]" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={inUse || deletingId === cat.id}
                            onClick={() => handleDeleteCategory(cat)}
                            title={
                              inUse
                                ? "Cannot delete category while machines reference it"
                                : `Delete ${cat.name}`
                            }
                            className="inline-flex items-center gap-1 rounded-md bg-red-500/10 border border-red-500/30 px-2.5 py-1.5 text-[11px] font-medium text-red-400 hover:bg-red-500/20 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {deletingId === cat.id ? "..." : "Delete"}
                          </button>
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

      <CreateMachineTypeModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingCategory(null);
        }}
        forceGlobal={!editingCategory}
        initialData={editingCategory}
        onCreated={() => fetchCatalog()}
      />
    </div>
  );
}
