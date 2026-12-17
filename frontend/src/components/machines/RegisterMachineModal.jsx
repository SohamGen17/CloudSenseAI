import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Cpu, X } from "lucide-react";
import toast from "react-hot-toast";
import { extractApiError } from "../../api/axios";
import { getMachineTypes, registerMachine } from "../../api/machineApi";
import { formatParamLabel } from "../../utils/formatters";

export default function RegisterMachineModal({
  isOpen,
  onClose,
  onCreated,
  preferredTypeId = null,
  typesRefreshKey = 0,
  onOpenCreateCategory,
  suspendEscape = false,
}) {
  const nameInputRef = useRef(null);
  const [machineTypes, setMachineTypes] = useState([]);
  const [loadingTypes, setLoadingTypes] = useState(false);

  const [name, setName] = useState("");
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [selectedParams, setSelectedParams] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    const focusTimer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);

    function handleKeyDown(event) {
      if (event.key === "Escape" && !submitting && !suspendEscape) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, submitting, suspendEscape, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    setErrorMessage("");
    setLoadingTypes(true);

    getMachineTypes()
      .then((types) => {
        if (!active) return;
        const list = Array.isArray(types) ? types : [];
        setMachineTypes(list);
        if (list.length > 0) {
          const target =
            (preferredTypeId &&
              list.find((t) => String(t.id) === String(preferredTypeId))) ||
            list[0];
          setSelectedTypeId(String(target.id));
          const initialParams = {};
          for (const param of target.supported_parameters || []) {
            initialParams[param.name] = param.unit;
          }
          setSelectedParams(initialParams);
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          extractApiError(err, "Unable to load machine types from API.")
        );
      })
      .finally(() => {
        if (active) setLoadingTypes(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, typesRefreshKey, preferredTypeId]);

  if (!isOpen) return null;

  const activeType = machineTypes.find(
    (type) => String(type.id) === String(selectedTypeId)
  );
  const supportedParameters = activeType?.supported_parameters || [];

  function handleTypeChange(typeId) {
    setSelectedTypeId(typeId);
    const nextType = machineTypes.find((type) => String(type.id) === typeId);
    const defaults = {};
    for (const param of nextType?.supported_parameters || []) {
      defaults[param.name] = param.unit;
    }
    setSelectedParams(defaults);
  }

  function toggleParameter(param) {
    setSelectedParams((prev) => {
      const next = { ...prev };
      if (param.name in next) {
        delete next[param.name];
      } else {
        next[param.name] = param.unit;
      }
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage("Machine name must be at least 2 characters.");
      return;
    }

    if (!selectedTypeId) {
      setErrorMessage("Please select a machine category.");
      return;
    }

    if (Object.keys(selectedParams).length === 0) {
      setErrorMessage("Select at least one supported sensor parameter.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerMachine({
        name: name.trim(),
        machine_type_id: Number(selectedTypeId),
        parameters: selectedParams,
      });

      toast.success(
        `Machine "${result?.machine?.name || name.trim()}" registered`
      );
      setName("");
      onCreated?.(result?.machine);
      onClose();
    } catch (err) {
      setErrorMessage(extractApiError(err, "Failed to register machine."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg rounded-xl bg-[#111C2D] border border-slate-700/60 shadow-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#60A5FA]">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                Register Industrial Machine
              </h2>
              <p className="text-[11px] text-slate-400">
                Configure asset type and active telemetry sensors
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="machine-name-input"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Machine Identifier / Name
            </label>
            <input
              ref={nameInputRef}
              id="machine-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Heater-002 or Motor-Line-B"
              className="industrial-input"
              disabled={submitting}
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="machine-type-select"
                className="block text-xs font-medium text-slate-300"
              >
                Machine Category
              </label>
              {typeof onOpenCreateCategory === "function" && (
                <button
                  type="button"
                  onClick={onOpenCreateCategory}
                  className="text-[11px] font-medium text-[#38BDF8] hover:text-cyan-300 hover:underline"
                >
                  + New Category
                </button>
              )}
            </div>
            <select
              id="machine-type-select"
              value={selectedTypeId}
              onChange={(e) => handleTypeChange(e.target.value)}
              className="industrial-select"
              disabled={loadingTypes || submitting}
            >
              {loadingTypes ? (
                <option value="">Loading machine types...</option>
              ) : machineTypes.length === 0 ? (
                <option value="">No machine types available</option>
              ) : (
                machineTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name} ({type.scope === "organization" ? "Private" : "Global"})
                  </option>
                ))
              )}
            </select>
            {activeType && (
              <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase border ${
                    activeType.scope === "organization"
                      ? "bg-blue-500/10 border-blue-500/30 text-blue-300"
                      : "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
                  }`}
                >
                  {activeType.scope === "organization" ? "Private" : "Global"}
                </span>
                {activeType.description && <span>{activeType.description}</span>}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">
                Supported Sensor Parameters
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {Object.keys(selectedParams).length} /{" "}
                {supportedParameters.length} selected
              </span>
            </div>

            {loadingTypes ? (
              <div className="rounded-lg bg-[#080D18] border border-slate-800 p-4 text-xs text-slate-400">
                Loading supported sensors...
              </div>
            ) : supportedParameters.length === 0 ? (
              <div className="rounded-lg bg-[#080D18] border border-slate-800 p-4 text-xs text-slate-400">
                No sensor parameters returned for this machine type.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {supportedParameters.map((param) => {
                  const isSelected = param.name in selectedParams;
                  return (
                    <button
                      key={param.name}
                      type="button"
                      onClick={() => toggleParameter(param)}
                      className={`flex items-start justify-between gap-2 rounded-lg border p-3 text-left transition-all ${
                        isSelected
                          ? "bg-[#3B82F6]/12 border-[#3B82F6]/50 text-slate-100"
                          : "bg-[#080D18] border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold truncate">
                            {formatParamLabel(param.name)}
                          </span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                            {param.unit}
                          </span>
                        </div>
                        {param.description && (
                          <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-1">
                            {param.description}
                          </p>
                        )}
                      </div>
                      <div
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          isSelected
                            ? "bg-[#3B82F6] border-[#3B82F6] text-white"
                            : "border-slate-600"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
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
              disabled={submitting || loadingTypes}
              className="btn-primary"
            >
              {submitting ? "Registering..." : "Register Machine"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
