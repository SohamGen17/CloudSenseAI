import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BrainCircuit,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, useSearchParams } from "react-router-dom";
import { extractApiError } from "../api/axios";
import { getMachineAnalytics } from "../api/dashboardApi";
import { getMachines } from "../api/machineApi";
import { trainMachineModel, uploadMachineCsv } from "../api/telemetryApi";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/common/StateFeedback";
import StatusBadge from "../components/common/StatusBadge";
import PageHeader from "../components/layout/PageHeader";
import { downloadCsvFile, parseCsvPreview } from "../utils/csvParser";
import { formatNumber, formatParamLabel } from "../utils/formatters";

export default function DataManagement() {
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const [machines, setMachines] = useState([]);
  const [analyticsMap, setAnalyticsMap] = useState({});
  const [selectedMachineId, setSelectedMachineId] = useState(
    searchParams.get("machineId") || ""
  );

  const [loadingMachines, setLoadingMachines] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedFile, setSelectedFile] = useState(null);
  const [csvPreview, setCsvPreview] = useState(null);
  const [fileError, setFileError] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  const [training, setTraining] = useState(false);
  const [trainError, setTrainError] = useState("");
  const [trainResult, setTrainResult] = useState(null);

  const fetchMachinesAndStats = useCallback(async () => {
    setLoadingMachines(true);
    setLoadError("");

    try {
      const [machinesRes, analyticsRes] = await Promise.all([
        getMachines(),
        getMachineAnalytics(),
      ]);

      const list = Array.isArray(machinesRes) ? machinesRes : [];
      setMachines(list);

      const map = {};
      for (const entry of analyticsRes?.machines || []) {
        map[entry.machine_id] = entry;
      }
      setAnalyticsMap(map);

      setSelectedMachineId((prev) => {
        if (prev && list.some((m) => String(m.id) === String(prev))) {
          return prev;
        }
        return list.length > 0 ? String(list[0].id) : "";
      });
    } catch (err) {
      setLoadError(extractApiError(err, "Failed to load machine inventory."));
    } finally {
      setLoadingMachines(false);
    }
  }, []);

  useEffect(() => {
    fetchMachinesAndStats();
  }, [fetchMachinesAndStats]);

  const selectedMachine = useMemo(
    () => machines.find((m) => String(m.id) === String(selectedMachineId)) || null,
    [machines, selectedMachineId]
  );

  const selectedStats = selectedMachine
    ? analyticsMap[selectedMachine.id] || {}
    : {};

  const requiredColumns = useMemo(
    () => Object.entries(selectedMachine?.parameters || {}),
    [selectedMachine]
  );

  const requiredColNames = useMemo(
    () => requiredColumns.map(([col]) => col),
    [requiredColumns]
  );

  // Re-run pre-flight schema check if selected machine changes while a file is staged
  useEffect(() => {
    let active = true;
    if (!selectedFile) {
      setCsvPreview(null);
      return;
    }

    selectedFile
      .text()
      .then((text) => {
        if (!active) return;
        const preview = parseCsvPreview(text, requiredColNames, 5);
        setCsvPreview(preview);
      })
      .catch(() => {
        if (!active) return;
        setCsvPreview(null);
      });

    return () => {
      active = false;
    };
  }, [selectedFile, requiredColNames]);

  function handleMachineChange(nextId) {
    setSelectedMachineId(nextId);
    setSearchParams(nextId ? { machineId: nextId } : {});
    setUploadResult(null);
    setTrainResult(null);
    setFileError("");
    setTrainError("");
    setUploadProgress(0);
  }

  async function validateAndSetFile(file) {
    setFileError("");
    setUploadResult(null);
    setUploadProgress(0);
    setCsvPreview(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      setFileError(
        `Invalid file "${file.name}". Only .csv files are accepted.`
      );
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setFileError("The selected CSV file is empty.");
      return;
    }

    setSelectedFile(file);
  }

  function handleDownloadTemplate() {
    if (!selectedMachine || requiredColNames.length === 0) return;
    downloadCsvFile(
      `${selectedMachine.name.toLowerCase().replace(/\s+/g, "_")}_template.csv`,
      requiredColNames,
      []
    );
  }

  const preflightBlockingError = useMemo(() => {
    if (!csvPreview) return "";
    if (csvPreview.parseError) return csvPreview.parseError;
    if (csvPreview.missingColumns.length > 0) {
      return `Missing required sensor columns: ${csvPreview.missingColumns.join(", ")}`;
    }
    if (csvPreview.invalidCellsCount > 0) {
      return `Found ${csvPreview.invalidCellsCount} empty or non-numeric cell(s) in required sensor columns.`;
    }
    return "";
  }, [csvPreview]);

  async function handleUploadCsv(event) {
    event.preventDefault();
    if (!selectedMachine || !selectedFile || preflightBlockingError) return;

    setUploading(true);
    setFileError("");
    setUploadResult(null);
    setUploadProgress(0);

    try {
      const res = await uploadMachineCsv(
        selectedMachine.id,
        selectedFile,
        (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            setUploadProgress(percent);
          }
        }
      );

      setUploadProgress(100);
      setUploadResult(res);
      toast.success(
        `Uploaded ${res.records_uploaded} records for ${res.machine_name}`
      );
      setSelectedFile(null);
      setCsvPreview(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      const analyticsRes = await getMachineAnalytics();
      const map = {};
      for (const entry of analyticsRes?.machines || []) {
        map[entry.machine_id] = entry;
      }
      setAnalyticsMap(map);
    } catch (err) {
      const msg = extractApiError(err, "CSV upload failed.");
      setFileError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  async function handleTrainModel() {
    if (!selectedMachine) return;

    setTraining(true);
    setTrainError("");
    setTrainResult(null);

    try {
      const res = await trainMachineModel(selectedMachine.id);
      setTrainResult(res);
      toast.success(
        `Isolation Forest model trained (${res.training_samples} samples)`
      );
    } catch (err) {
      const msg = extractApiError(err, "Model training failed.");
      setTrainError(msg);
      toast.error(msg);
    } finally {
      setTraining(false);
    }
  }

  const totalStoredReadings = selectedStats.total_readings ?? 0;
  const hasEnoughReadings = totalStoredReadings >= 10;

  const pipelineSteps = [
    {
      num: "01",
      title: "Select Machine",
      detail: selectedMachine ? selectedMachine.name : "Pending",
      done: Boolean(selectedMachine),
    },
    {
      num: "02",
      title: "Ingest CSV Data",
      detail: `${formatNumber(totalStoredReadings)} stored readings`,
      done: hasEnoughReadings || Boolean(uploadResult),
    },
    {
      num: "03",
      title: "Train Isolation Forest",
      detail: trainResult
        ? `Trained (${trainResult.training_samples} samples)`
        : hasEnoughReadings
          ? "Ready to train"
          : "Requires >= 10 readings",
      done: Boolean(trainResult),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ML Pipeline & Ingestion"
        title="Historical Data Management"
        subtitle="Upload historical sensor CSV datasets, preview schema compliance, and train machine-specific Isolation Forest models."
        actions={
          <button
            type="button"
            onClick={fetchMachinesAndStats}
            disabled={loadingMachines}
            className="btn-secondary"
          >
            <RefreshCw
              className={`h-4 w-4 ${loadingMachines ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        }
      />

      {loadingMachines ? (
        <LoadingState label="Loading machine configurations..." />
      ) : loadError ? (
        <ErrorState
          title="Unable to load machines"
          message={loadError}
          onRetry={fetchMachinesAndStats}
        />
      ) : machines.length === 0 ? (
        <div className="industrial-card">
          <EmptyState
            icon={Cpu}
            title="No machines available"
            description="Register a machine first so you can upload historical CSV data matching its sensor parameters."
            action={
              <Link to="/machines" className="btn-primary">
                Go to Machines
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* 3-Step Pipeline Stepper */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {pipelineSteps.map((step) => (
              <div
                key={step.num}
                className={`industrial-card px-4 py-3.5 flex items-center gap-3.5 ${
                  step.done ? "border-emerald-500/30" : ""
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold border ${
                    step.done
                      ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-400"
                      : "bg-[#080D18] border-slate-700 text-slate-400"
                  }`}
                >
                  {step.done ? <Check className="h-4 w-4" /> : step.num}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100">
                    {step.title}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {step.detail}
                  </p>
                </div>
              </div>
            ))}
          </section>

          {/* Machine Selector & Schema Overview */}
          <section className="industrial-card p-5">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
              <div>
                <label
                  htmlFor="dm-machine-select"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2"
                >
                  Target Machine Asset
                </label>
                <select
                  id="dm-machine-select"
                  value={selectedMachineId}
                  onChange={(e) => handleMachineChange(e.target.value)}
                  className="industrial-select"
                >
                  {machines.map((machine) => (
                    <option key={machine.id} value={machine.id}>
                      {machine.name} (ID #{machine.id})
                    </option>
                  ))}
                </select>
                {selectedMachine && (
                  <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-400">
                    <StatusBadge value={selectedMachine.status} />
                    <span className="font-mono">
                      {formatNumber(totalStoredReadings)} stored readings
                    </span>
                  </div>
                )}
              </div>

              <div className="lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Required CSV Column Headers
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download CSV Header Template
                  </button>
                </div>

                <div className="rounded-lg bg-[#080D18] border border-slate-800 p-3.5">
                  <div className="flex flex-wrap gap-2">
                    {requiredColumns.map(([col, unit]) => {
                      const inCsv =
                        csvPreview && csvPreview.headers.includes(col);
                      const missingInCsv =
                        csvPreview && !csvPreview.headers.includes(col);
                      return (
                        <span
                          key={col}
                          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs border ${
                            missingInCsv
                              ? "bg-red-500/10 border-red-500/40 text-red-300"
                              : inCsv
                                ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
                                : "bg-[#111C2D] border-slate-700/70 text-slate-200"
                          }`}
                        >
                          <code className="font-mono">{col}</code>
                          <span className="opacity-75">({unit})</span>
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-2.5 text-[11px] text-slate-400">
                    Columns must contain finite numeric values with no missing
                    cells. Additional non-sensor columns in the CSV are ignored
                    by the ingestion parser.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Pre-Flight CSV Preview Panel (renders whenever a CSV file is staged) */}
          {csvPreview && (
            <section className="industrial-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F8FAFC]">
                    Pre-Flight CSV Inspection
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    Detected{" "}
                    <strong className="font-mono text-slate-200">
                      {formatNumber(csvPreview.totalDataRows)}
                    </strong>{" "}
                    data rows across{" "}
                    <strong className="font-mono text-slate-200">
                      {csvPreview.headers.length}
                    </strong>{" "}
                    columns (showing first {csvPreview.rows.length} rows)
                  </p>
                </div>

                {preflightBlockingError ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-red-500/15 border border-red-500/35 px-3 py-1 text-xs font-medium text-red-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Schema / Data Issue Detected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 px-3 py-1 text-xs font-medium text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Pre-Flight Validation Passed
                  </span>
                )}
              </div>

              {preflightBlockingError && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{preflightBlockingError}</span>
                </div>
              )}

              {csvPreview.rows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#080D18]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400">
                        <th className="py-2 px-3">#</th>
                        {csvPreview.headers.map((header) => (
                          <th key={header} className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={
                                requiredColNames.includes(header)
                                  ? "text-[#38BDF8] font-semibold"
                                  : "text-slate-400"
                              }
                            >
                              {header}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {csvPreview.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/25">
                          <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                          {csvPreview.headers.map((header) => {
                            const val = row[header];
                            const isReq = requiredColNames.includes(header);
                            const isInvalid =
                              isReq &&
                              (val === "" ||
                                val === undefined ||
                                !Number.isFinite(Number(val)));
                            return (
                              <td
                                key={header}
                                className={`py-2 px-3 whitespace-nowrap ${
                                  isInvalid
                                    ? "bg-red-500/15 text-red-300 font-semibold"
                                    : "text-slate-200"
                                }`}
                              >
                                {val === "" ? "EMPTY" : val}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* CSV Upload + Model Training Cards */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* CSV Upload Card */}
            <div className="industrial-card p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#60A5FA]">
                    <Upload className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#F8FAFC]">
                      1. Upload Historical CSV
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      Multipart ingestion to{" "}
                      <code className="font-mono text-slate-300">
                        /machines/{selectedMachine?.id}/upload-csv
                      </code>
                    </p>
                  </div>
                </div>

                <form onSubmit={handleUploadCsv} className="space-y-4">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const dropped = e.dataTransfer.files?.[0];
                      validateAndSetFile(dropped);
                    }}
                    className="rounded-xl border border-dashed border-slate-700 bg-[#080D18] p-6 text-center hover:border-[#3B82F6]/60 transition-colors"
                  >
                    <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400 mb-2.5" />
                    <p className="text-xs font-medium text-slate-200">
                      Drag and drop a historical sensor CSV file here
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Or browse from your workstation (.csv only)
                    </p>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => validateAndSetFile(e.target.files?.[0])}
                      className="sr-only"
                      id="csv-file-input"
                    />
                    <label
                      htmlFor="csv-file-input"
                      className="btn-secondary mt-4 cursor-pointer"
                    >
                      Select CSV File
                    </label>

                    {selectedFile && (
                      <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#111C2D] border border-slate-700/70 px-3 py-1.5 text-xs text-slate-200">
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span className="font-medium truncate max-w-[220px]">
                          {selectedFile.name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          ({(selectedFile.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                    )}
                  </div>

                  {uploading && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-300">
                        <span>Uploading historical telemetry...</span>
                        <span className="font-mono">{uploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] transition-all duration-200"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {fileError && (
                    <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                      <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{fileError}</span>
                    </div>
                  )}

                  {uploadResult && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 space-y-1">
                      <div className="flex items-center gap-2 font-semibold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        {uploadResult.message}
                      </div>
                      <p>
                        Machine:{" "}
                        <strong className="text-white">
                          {uploadResult.machine_name}
                        </strong>{" "}
                        • Records uploaded:{" "}
                        <strong className="font-mono text-white">
                          {formatNumber(uploadResult.records_uploaded)}
                        </strong>
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      !selectedFile || uploading || Boolean(preflightBlockingError)
                    }
                    className="btn-primary w-full"
                  >
                    <Upload className="h-4 w-4" />
                    {uploading ? "Uploading Dataset..." : "Upload CSV Dataset"}
                  </button>
                </form>
              </div>
            </div>

            {/* Train ML Model Card */}
            <div className="industrial-card p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-[#22D3EE]">
                    <BrainCircuit className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#F8FAFC]">
                      2. Train Isolation Forest Model
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      Fits StandardScaler + IsolationForest on stored readings
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#080D18] border border-slate-800 p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Selected Asset</span>
                    <span className="font-semibold text-slate-100">
                      {selectedMachine?.name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">
                      Available Training Readings
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        hasEnoughReadings ? "text-emerald-400" : "text-amber-400"
                      }`}
                    >
                      {formatNumber(totalStoredReadings)} (min 10 required)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Feature Dimensions</span>
                    <span className="font-mono text-slate-200">
                      {requiredColumns
                        .map(([key]) => formatParamLabel(key))
                        .join(", ")}
                    </span>
                  </div>
                </div>

                {trainError && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                    <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                    <span>{trainError}</span>
                  </div>
                )}

                {trainResult && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      {trainResult.message}
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <p className="text-[11px] text-emerald-300/75">
                          Training Samples
                        </p>
                        <p className="font-mono font-semibold text-white">
                          {formatNumber(trainResult.training_samples)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-emerald-300/75">
                          Trained Features
                        </p>
                        <p className="font-mono text-white">
                          {(trainResult.features || []).join(", ")}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={handleTrainModel}
                  disabled={training}
                  className="btn-accent w-full"
                >
                  <BrainCircuit className="h-4 w-4" />
                  {training ? "Training ML Model..." : "Train ML Model"}
                </button>
                <p className="text-[11px] text-center text-slate-500">
                  Once trained, evaluate live sensor payloads in{" "}
                  <Link
                    to={`/predictions?machineId=${selectedMachine?.id}`}
                    className="text-[#38BDF8] hover:underline"
                  >
                    Live Telemetry Monitoring
                  </Link>
                  .
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
