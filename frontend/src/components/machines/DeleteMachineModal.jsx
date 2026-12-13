import { useEffect, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { extractApiError } from "../../api/axios";
import { deleteMachine } from "../../api/machineApi";

export default function DeleteMachineModal({
  machine,
  onClose,
  onDeleted,
}) {
  const cancelBtnRef = useRef(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (machine) {
      setErrorMessage("");
      setDeleting(false);
      const focusTimer = setTimeout(() => {
        cancelBtnRef.current?.focus();
      }, 50);

      function handleKeyDown(event) {
        if (event.key === "Escape" && !deleting) {
          onClose();
        }
      }
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        clearTimeout(focusTimer);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [machine, deleting, onClose]);

  if (!machine) return null;

  async function handleConfirmDelete() {
    setErrorMessage("");
    setDeleting(true);

    try {
      const result = await deleteMachine(machine.id);
      toast.success(
        `Machine "${result?.machine_name || machine.name}" deleted`
      );
      onDeleted?.(machine.id, result);
      onClose();
    } catch (err) {
      setErrorMessage(
        extractApiError(err, "Unable to delete machine. Please try again.")
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
        onClick={() => {
          if (!deleting) onClose();
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-xl bg-[#111C2D] border border-red-500/30 shadow-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/15 border border-red-500/30 text-red-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                Delete Machine Asset
              </h2>
              <p className="text-[11px] text-slate-400">
                Permanent removal from organization fleet
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="rounded-lg bg-[#080D18] border border-slate-800 p-4 space-y-1.5">
            <p className="text-xs text-slate-400">Selected Machine</p>
            <p className="text-sm font-semibold text-white">
              {machine.name}{" "}
              <span className="font-mono text-xs text-slate-400">
                (ID #{machine.id})
              </span>
            </p>
          </div>

          <p className="text-xs leading-relaxed text-slate-300">
            This action permanently deletes{" "}
            <strong className="text-white">{machine.name}</strong> along with all
            associated sensor readings, ML predictions, alerts, and its trained
            Isolation Forest model. This cannot be undone.
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
            <button
              ref={cancelBtnRef}
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-red-500 active:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete Machine"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
