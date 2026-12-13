/**
 * Parse a single CSV line handling quoted fields and escaped quotes.
 */
function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parse CSV text in the browser for pre-flight column & numeric validation.
 */
export function parseCsvPreview(text, requiredColumns = [], previewLimit = 6) {
  const rawLines = String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((line) => line.trim().length > 0);

  if (rawLines.length === 0) {
    return {
      headers: [],
      rows: [],
      totalDataRows: 0,
      missingColumns: [...requiredColumns],
      invalidCellsCount: 0,
      parseError: "CSV file contains no readable rows.",
    };
  }

  const headers = parseCsvLine(rawLines[0]);
  const dataLines = rawLines.slice(1);
  const missingColumns = requiredColumns.filter((col) => !headers.includes(col));

  let invalidCellsCount = 0;
  const requiredIndices = requiredColumns
    .map((col) => ({ col, index: headers.indexOf(col) }))
    .filter((item) => item.index >= 0);

  // Inspect all rows for missing/non-numeric required cells (fast enough for typical CSVs)
  const previewRows = [];
  for (let r = 0; r < dataLines.length; r += 1) {
    const parsedCells = parseCsvLine(dataLines[r]);

    for (const { index } of requiredIndices) {
      const rawVal = parsedCells[index];
      const num = Number(rawVal);
      if (
        rawVal === undefined ||
        rawVal === "" ||
        !Number.isFinite(num)
      ) {
        invalidCellsCount += 1;
      }
    }

    if (r < previewLimit) {
      const rowObj = {};
      headers.forEach((header, idx) => {
        rowObj[header] = parsedCells[idx] ?? "";
      });
      previewRows.push(rowObj);
    }
  }

  return {
    headers,
    rows: previewRows,
    totalDataRows: dataLines.length,
    missingColumns,
    invalidCellsCount,
    parseError:
      dataLines.length === 0 ? "CSV contains headers but zero data rows." : "",
  };
}

/**
 * Trigger a client-side CSV file download.
 */
export function downloadCsvFile(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ];

  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
