import { useEffect, useRef, useState } from "react";
import { AlertCircle, Globe, Layers, Lock, Plus, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { extractApiError } from "../../api/axios";
import { createMachineType } from "../../api/machineApi";
import {
  createGlobalMachineType,
  updateCatalogMachineType,
} from "../../api/superAdminApi";
import { useAuth } from "../../context/AuthContext";

const QUICK_TEMPLATES = [
  {
    name: "Centrifugal Pump",
    description: "Industrial fluid transfer pump monitoring",
    parameters: [
      { name: "flow_rate", unit: "L/min", description: "Volumetric flow rate" },
      { name: "pressure", unit: "bar", description: "Discharge pressure" },
      { name: "temperature", unit: "°C", description: "Bearing housing temperature" },
      { name: "vibration", unit: "mm/s", description: "Shaft vibration" },
    ],
  },
  {
    name: "Air Compressor",
    description: "Rotary screw compressed air system monitoring",
    parameters: [
      { name: "pressure", unit: "bar", description: "Outlet air pressure" },
      { name: "temperature", unit: "°C", description: "Discharge air temperature" },
      { name: "current", unit: "A", description: "Drive motor current" },
      { name: "rpm", unit: "RPM", description: "Rotor rotational speed" },
    ],
  },
  {
    name: "CNC Spindle",
    description: "High-speed precision machining spindle",
    parameters: [
      { name: "rpm", unit: "RPM", description: "Spindle speed" },
      { name: "vibration", unit: "mm/s", description: "Radial vibration" },
      { name: "temperature", unit: "°C", description: "Spindle nose temperature" },
      { name: "torque", unit: "Nm", description: "Cutting torque load" },
    ],
  },
];

function createEmptyParam() {
  return { name: "", unit: "", description: "" };
}

function normalizeParamKey(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export default function CreateMachineTypeModal({
  isOpen,
  onClose,
  onCreated,
  forceGlobal = false,
  initialData = null,
}) {
  const { isSuperAdmin } = useAuth();
  const nameInputRef = useRef(null);
  const isEditing = Boolean(initialData?.id);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isGlobal, setIsGlobal] = useState(forceGlobal);
  const [parameters, setParameters] = useState([createEmptyParam()]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setErrorMessage("");
    if (initialData) {
      setName(initialData.name || "");
      setDescription(initialData.description || "");
      setIsGlobal(initialData.organization_id === null);
      setParameters(
        (initialData.supported_parameters || []).length > 0
          ? initialData.supported_parameters.map((p) => ({
              name: p.name || "",
              unit: p.unit || "",
              description: p.description || "",
            }))
          : [createEmptyParam()]
      );
    } else {
      setName("");
      setDescription("");
      setIsGlobal(forceGlobal);
      setParameters([createEmptyParam()]);
    }

    const focusTimer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);

    function handleKeyDown(event) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, submitting, onClose, initialData, forceGlobal]);

  if (!isOpen) return null;

  function applyTemplate(template) {
    setName(template.name);
    setDescription(template.description);
    setParameters(template.parameters.map((p) => ({ ...p })));
    setErrorMessage("");
  }

  function handleParamChange(index, field, value) {
    setParameters((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  }

  function handleAddParam() {
    setParameters((prev) => [...prev, createEmptyParam()]);
  }

  function handleRemoveParam(index) {
    setParameters((prev) =>
      prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage("Category name must be at least 2 characters.");
      return;
    }

    const cleanedParams = [];
    const seen = new Set();

    for (let i = 0; i < parameters.length; i += 1) {
      const normalizedKey = normalizeParamKey(parameters[i].name);
      const unit = parameters[i].unit.trim();
      const desc = parameters[i].description.trim();

      if (!normalizedKey) {
        setErrorMessage(`Sensor row #${i + 1} requires a valid parameter name.`);
        return;
      }
      if (!unit) {
        setErrorMessage(
          `Sensor "${normalizedKey}" requires a unit (e.g., °C, bar, RPM).`
        );
        return;
      }
      if (seen.has(normalizedKey)) {
        setErrorMessage(`Duplicate sensor parameter "${normalizedKey}".`);
        return;
      }

      seen.add(normalizedKey);
      cleanedParams.push({
        name: normalizedKey,
        unit,
        ...(desc ? { description: desc } : {}),
      });
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        supported_parameters: cleanedParams,
      };

      let res;
      if (isEditing) {
        res = await updateCatalogMachineType(initialData.id, payload);
        toast.success(`Category "${res?.machine_type?.name || name.trim()}" updated`);
      } else if (forceGlobal) {
        res = await createGlobalMachineType({ ...payload, is_global: true });
        toast.success(
          `Global category "${res?.machine_type?.name || name.trim()}" published`
        );
      } else {
        res = await createMachineType({
          ...payload,
          is_global: isSuperAdmin ? isGlobal : false,
        });
        toast.success(
          `Category "${res?.machine_type?.name || name.trim()}" created`
        );
      }

      onCreated?.(res?.machine_type);
      onClose();
    } catch (err) {
      setErrorMessage(
        extractApiError(
          err,
          isEditing
            ? "Failed to update machine category."
            : "Failed to create machine category."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
        onClick={() => {
          if (!submitting) onClose();
        }}
      />

      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-[#111C2D] border border-slate-700/60 shadow-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-[#22D3EE]">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                {isEditing
                  ? "Edit Machine Category"
                  : forceGlobal
                    ? "Publish Global Catalog Category"
                    : "Create Machine Category"}
              </h2>
              <p className="text-[11px] text-slate-400">
                {forceGlobal || (isSuperAdmin && isGlobal)
                  ? "Visible across all organizations in the shared Global Catalog"
                  : "Private to your organization's asset registry"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-5 overflow-y-auto flex-1"
        >
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Optional starter presets when creating */}
          {!isEditing && (
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
                Quick Industrial Presets (Optional)
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    disabled={submitting}
                    className="rounded-lg bg-[#080D18] border border-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:border-[#06B6D4]/50 hover:text-[#22D3EE] transition-colors"
                  >
                    + {tpl.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Scope selector for Super Admin when opening from /machines */}
          {!isEditing && !forceGlobal && isSuperAdmin && (
            <div className="rounded-lg bg-[#080D18] border border-slate-800 p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {isGlobal ? (
                  <Globe className="h-4 w-4 text-[#22D3EE]" />
                ) : (
                  <Lock className="h-4 w-4 text-slate-400" />
                )}
                <div>
                  <p className="text-xs font-medium text-slate-200">
                    Publish to Global Catalog
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {isGlobal
                      ? "Available to all organizations on CloudSense-AI"
                      : "Private to your current workspace only"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGlobal((prev) => !prev)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                  isGlobal
                    ? "bg-[#06B6D4]/15 border-[#06B6D4]/40 text-[#22D3EE]"
                    : "bg-slate-800 border-slate-700 text-slate-300"
                }`}
              >
                {isGlobal ? "Global" : "Private"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="category-name-input"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Category Name
              </label>
              <input
                ref={nameInputRef}
                id="category-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Centrifugal Pump"
                className="industrial-input"
                disabled={submitting}
                required
              />
            </div>

            <div>
              <label
                htmlFor="category-desc-input"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Description (Optional)
              </label>
              <input
                id="category-desc-input"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Fluid transfer pump monitoring"
                className="industrial-input"
                disabled={submitting}
              />
            </div>
          </div>

          {/* Dynamic Supported Parameters */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-slate-300">
                  Supported Sensor Parameters
                </span>
                <p className="text-[11px] text-slate-500">
                  Parameter names become the CSV column headers &amp; telemetry keys.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddParam}
                disabled={submitting}
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 px-2.5 py-1.5 text-xs font-medium text-[#60A5FA] hover:bg-[#3B82F6]/25 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Sensor
              </button>
            </div>

            <div className="space-y-2.5">
              {parameters.map((param, idx) => {
                const normalizedKey = normalizeParamKey(param.name);
                return (
                  <div
                    key={idx}
                    className="rounded-lg bg-[#080D18] border border-slate-800 p-3 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          value={param.name}
                          onChange={(e) =>
                            handleParamChange(idx, "name", e.target.value)
                          }
                          placeholder="Name (e.g., flow_rate)"
                          className="industrial-input py-2 text-xs font-mono"
                          disabled={submitting}
                          required
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={param.unit}
                          onChange={(e) =>
                            handleParamChange(idx, "unit", e.target.value)
                          }
                          placeholder="Unit (e.g., L/min)"
                          className="industrial-input py-2 text-xs font-mono"
                          disabled={submitting}
                          required
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          value={param.description}
                          onChange={(e) =>
                            handleParamChange(idx, "description", e.target.value)
                          }
                          placeholder="Description (optional)"
                          className="industrial-input py-2 text-xs"
                          disabled={submitting}
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveParam(idx)}
                          disabled={parameters.length <= 1 || submitting}
                          className="rounded-md p-2 text-slate-400 hover:bg-red-500/15 hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          aria-label={`Remove sensor row ${idx + 1}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {param.name && normalizedKey !== param.name.trim() && (
                      <p className="text-[11px] text-slate-400">
                        Telemetry / CSV key:{" "}
                        <code className="font-mono text-[#38BDF8]">
                          {normalizedKey || "invalid"}
                        </code>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary"
            >
              {submitting
                ? isEditing
                  ? "Saving Changes..."
                  : "Creating Category..."
                : isEditing
                  ? "Save Changes"
                  : "Create Category"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
