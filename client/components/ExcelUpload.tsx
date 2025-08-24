import React, { useCallback, useState, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import * as XLSX from "xlsx";
import { extractCustomerName } from "@/lib/customer-name-extractor";
import { customerMatcher } from "@/lib/customer-matcher";

interface ExcelUploadProps {
  onTransactionsImported: (transactions: any[]) => void;
  customers?: any[];
}

export default function ExcelUpload({
  onTransactionsImported,
  customers = [],
}: ExcelUploadProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<
    "idle" | "processing" | "success" | "error"
  >("idle");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (
        file &&
        (file.type ===
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
          file.type === "application/vnd.ms-excel" ||
          file.name.endsWith(".xlsx") ||
          file.name.endsWith(".xls"))
      ) {
        setIsProcessing(true);
        setUploadStatus("processing");
        processExcelFile(file);
      } else if (file) {
        setUploadStatus("error");
        alert("Please select a valid Excel file (.xlsx or .xls).");
      }
    },
    [],
  );

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const processExcelFile = async (file: File) => {
    console.log(
      "Processing Excel file:",
      file.name,
      "Size:",
      file.size,
      "bytes",
    );

    try {
      const data = await readExcelFile(file);
      console.log("Excel data read:", data.length, "rows");

      const transactions = parseExcelData(data);

      if (transactions.length === 0) {
        throw new Error(
          "No transactions found in Excel file. Please check the file format and ensure it contains transaction data.",
        );
      }

      console.log(
        "Successfully parsed",
        transactions.length,
        "transactions from Excel",
      );
      setUploadStatus("success");
      setIsProcessing(false);
      onTransactionsImported(transactions);

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Error processing Excel:", error);
      setUploadStatus("error");
      setIsProcessing(false);

      let errorMessage =
        "Error reading Excel file: " + (error as Error).message;
      errorMessage += "\n\nTips:";
      errorMessage +=
        "\n• Ensure the Excel file has column headers (Date, Description, Amount, etc.)";
      errorMessage +=
        "\n• Check that dates are in a recognizable format (DD/MM/YYYY or YYYY-MM-DD)";
      errorMessage += "\n• Verify that amounts are numeric values";
      errorMessage += "\n• Make sure the file is not password protected";

      alert(errorMessage);
    }
  };

  const readExcelFile = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result as ArrayBuffer;
          const workbook = XLSX.read(data, { type: "array" });

          // Get the first worksheet
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];

          // Convert to JSON
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          console.log("Raw Excel data:", jsonData.slice(0, 5)); // Log first 5 rows

          resolve(jsonData);
        } catch (error) {
          console.error("Excel reading error:", error);
          reject(
            new Error(
              "Failed to read Excel file. Please ensure it's a valid Excel format.",
            ),
          );
        }
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsArrayBuffer(file);
    });
  };

  const parseExcelData = (data: any[]): any[] => {
    const transactions = [];
    let transactionId = Date.now();

    if (data.length === 0) {
      throw new Error("Excel file is empty");
    }

    // Find header row (first non-empty row)
    let headerRowIndex = 0;
    while (
      headerRowIndex < data.length &&
      (!data[headerRowIndex] || data[headerRowIndex].length === 0)
    ) {
      headerRowIndex++;
    }

    if (headerRowIndex >= data.length) {
      throw new Error("No data found in Excel file");
    }

    const headers = data[headerRowIndex].map((h: any) =>
      h ? h.toString().toLowerCase().trim() : "",
    );
    console.log("Detected headers:", headers);

    // Find column indices
    const columnMap = findColumnMappings(headers);
    console.log("Column mappings:", columnMap);

    // Process data rows
    for (let i = headerRowIndex + 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0 || row.every((cell: any) => !cell)) {
        continue; // Skip empty rows
      }

      try {
        const transaction = parseExcelRow(row, columnMap, transactionId++);
        if (transaction) {
          transactions.push(transaction);
          console.log("Parsed transaction:", transaction);
        }
      } catch (error) {
        console.warn("Failed to parse row", i, ":", error);
      }
    }

    console.log("Total parsed transactions:", transactions.length);
    return transactions;
  };

  const findColumnMappings = (headers: string[]) => {
    const mapping: any = {};

    headers.forEach((header, index) => {
      const h = header.toLowerCase();

      // Date columns
      if (
        h.includes("date") ||
        h.includes("txn") ||
        h.includes("transaction")
      ) {
        mapping.date = index;
      }
      // Description/Particulars columns
      else if (
        h.includes("description") ||
        h.includes("particular") ||
        h.includes("detail") ||
        h.includes("narration") ||
        h.includes("transaction") ||
        h.includes("reference")
      ) {
        mapping.description = index;
      }
      // Depositor/Customer name columns
      else if (
        h.includes("depositor") ||
        h.includes("customer") ||
        h.includes("name") ||
        h.includes("from") ||
        h.includes("to")
      ) {
        mapping.depositor = index;
      }
      // Amount columns (deposits)
      else if (
        h.includes("deposit") ||
        h.includes("credit") ||
        h.includes("cr") ||
        (h.includes("amount") &&
          !h.includes("withdraw") &&
          !h.includes("debit"))
      ) {
        if (!mapping.deposits) mapping.deposits = index;
      }
      // Amount columns (withdrawals)
      else if (
        h.includes("withdrawal") ||
        h.includes("debit") ||
        h.includes("dr")
      ) {
        mapping.withdrawals = index;
      }
      // Balance columns
      else if (
        h.includes("balance") ||
        h.includes("running") ||
        h.includes("closing")
      ) {
        mapping.balance = index;
      }
      // Type columns
      else if (
        h.includes("type") ||
        h.includes("mode") ||
        h.includes("method")
      ) {
        mapping.type = index;
      }
      // Generic amount column (if no specific deposit/withdrawal columns found)
      else if (h.includes("amount") && !mapping.amount) {
        mapping.amount = index;
      }
    });

    return mapping;
  };

  const parseExcelRow = (row: any[], columnMap: any, id: number) => {
    const getValue = (colIndex: number) => {
      if (colIndex === undefined || colIndex >= row.length) return "";
      const value = row[colIndex];
      return value !== null && value !== undefined
        ? value.toString().trim()
        : "";
    };

    const getNumericValue = (colIndex: number) => {
      const value = getValue(colIndex);
      if (!value) return 0;

      // Remove currency symbols, commas, and other formatting
      const cleanValue = value.replace(/[₹$,\s]/g, "");
      const parsed = parseFloat(cleanValue);
      return isNaN(parsed) ? 0 : parsed;
    };

    // Extract date
    let date = "";
    if (columnMap.date !== undefined) {
      const dateValue = row[columnMap.date];
      if (dateValue) {
        date = formatExcelDate(dateValue);
      }
    }

    // If no date found, skip this row
    if (!date) {
      console.warn("No date found in row, skipping");
      return null;
    }

    // Extract description
    const description = getValue(columnMap.description) || "Transaction";

    // Extract depositor (try from column first, then extract from description)
    let depositor = getValue(columnMap.depositor);
    if (
      !depositor ||
      depositor === "Unknown Customer" ||
      depositor.trim().length === 0
    ) {
      depositor = extractCustomerName(description);

      // Use customer matcher to expand partial names
      if (customers.length > 0) {
        customerMatcher.updateCustomers(customers);
        depositor = customerMatcher.expandPartialName(depositor);
      }
    }

    // Extract amounts
    let deposits = 0;
    let withdrawals = 0;

    if (columnMap.deposits !== undefined) {
      deposits = getNumericValue(columnMap.deposits);
    }

    if (columnMap.withdrawals !== undefined) {
      withdrawals = getNumericValue(columnMap.withdrawals);
    }

    // If no specific deposit/withdrawal columns, use generic amount column
    if (deposits === 0 && withdrawals === 0 && columnMap.amount !== undefined) {
      const amount = getNumericValue(columnMap.amount);
      // Assume positive amounts are deposits
      if (amount > 0) {
        deposits = amount;
      } else if (amount < 0) {
        withdrawals = Math.abs(amount);
      }
    }

    // Extract balance
    const balance =
      columnMap.balance !== undefined ? getNumericValue(columnMap.balance) : 0;

    // Extract type
    const type = getValue(columnMap.type) || detectTransactionType(description);

    // Skip if no meaningful amount
    if (deposits === 0 && withdrawals === 0) {
      console.warn("No amount found in row, skipping");
      return null;
    }

    return {
      id,
      date,
      particulars: description.substring(0, 100), // Limit length
      depositor: depositor || "Unknown Customer",
      deposits,
      withdrawals,
      balance,
      type,
    };
  };

  const formatExcelDate = (dateValue: any): string => {
    // Handle Excel date numbers
    if (typeof dateValue === "number") {
      // Excel date serial number
      const excelEpoch = new Date(1900, 0, 1);
      const date = new Date(
        excelEpoch.getTime() + (dateValue - 1) * 24 * 60 * 60 * 1000,
      );
      return date.toISOString().split("T")[0];
    }

    // Handle string dates
    if (typeof dateValue === "string") {
      const dateStr = dateValue.trim();

      // Try various date formats
      const formats = [
        /^\d{1,2}\/\d{1,2}\/\d{4}$/, // DD/MM/YYYY or MM/DD/YYYY
        /^\d{1,2}-\d{1,2}-\d{4}$/, // DD-MM-YYYY or MM-DD-YYYY
        /^\d{4}-\d{1,2}-\d{1,2}$/, // YYYY-MM-DD
        /^\d{1,2}\.\d{1,2}\.\d{4}$/, // DD.MM.YYYY
      ];

      for (const format of formats) {
        if (format.test(dateStr)) {
          const date = new Date(dateStr);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split("T")[0];
          }
        }
      }

      // Try parsing with different separators
      const parts = dateStr.split(/[\/\-\.]/);
      if (parts.length === 3) {
        const [p1, p2, p3] = parts.map((p) => parseInt(p));

        // Try DD/MM/YYYY format first
        if (p3 >= 1900 && p2 <= 12 && p1 <= 31) {
          const date = new Date(p3, p2 - 1, p1);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split("T")[0];
          }
        }

        // Try YYYY/MM/DD format
        if (p1 >= 1900 && p2 <= 12 && p3 <= 31) {
          const date = new Date(p1, p2 - 1, p3);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split("T")[0];
          }
        }
      }
    }

    // Fallback to today's date
    console.warn("Could not parse date:", dateValue, "using today");
    return new Date().toISOString().split("T")[0];
  };

  const detectTransactionType = (description: string): string => {
    const desc = description.toLowerCase();

    if (desc.includes("upi") || desc.includes("mpay")) return "UPI";
    if (desc.includes("neft") || desc.includes("transfer")) return "TRANSFER";
    if (desc.includes("rtgs")) return "RTGS";
    if (desc.includes("atm") || desc.includes("cash")) return "ATM";
    if (desc.includes("cheque") || desc.includes("check")) return "CHEQUE";

    return "OTHER";
  };

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
  }, []);

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    const files = event.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (
        file.type ===
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file.type === "application/vnd.ms-excel" ||
        file.name.endsWith(".xlsx") ||
        file.name.endsWith(".xls")
      ) {
        setIsProcessing(true);
        setUploadStatus("processing");
        processExcelFile(file);
      } else {
        alert("Please drop a valid Excel file (.xlsx or .xls).");
      }
    }
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Import Excel File
        </CardTitle>
        <CardDescription>
          Upload your Excel file to automatically extract and import transaction
          data
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            uploadStatus === "processing"
              ? "border-blue-300 bg-blue-50"
              : uploadStatus === "success"
                ? "border-green-300 bg-green-50"
                : uploadStatus === "error"
                  ? "border-red-300 bg-red-50"
                  : "border-gray-300 hover:border-primary"
          }`}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {isProcessing ? (
            <Loader2 className="w-12 h-12 text-blue-500 mx-auto mb-4 animate-spin" />
          ) : uploadStatus === "success" ? (
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
          ) : uploadStatus === "error" ? (
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          ) : (
            <FileSpreadsheet className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          )}

          <h3 className="text-lg font-medium text-gray-900 mb-2">
            {isProcessing
              ? "Processing Excel file..."
              : uploadStatus === "success"
                ? "Excel file imported successfully!"
                : uploadStatus === "error"
                  ? "Upload failed"
                  : "Drop your Excel file here or click to browse"}
          </h3>
          <p className="text-gray-500 mb-4">
            {isProcessing
              ? "Extracting transaction data from your Excel file"
              : uploadStatus === "success"
                ? "Transaction data has been added to your records"
                : uploadStatus === "error"
                  ? "Please try again with a valid Excel file"
                  : "Supports .xlsx and .xls files with transaction data"}
          </p>

          <Input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileSelect}
            className="hidden"
            ref={fileInputRef}
            disabled={isProcessing}
          />

          <Button
            onClick={handleButtonClick}
            disabled={isProcessing}
            className="cursor-pointer"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Choose Excel File
              </>
            )}
          </Button>

          <div className="mt-4 flex flex-wrap gap-2 justify-center">
            <Badge variant="outline">
              <CheckCircle className="w-3 h-3 mr-1" />
              Auto-detect Columns
            </Badge>
            <Badge variant="outline">
              <CheckCircle className="w-3 h-3 mr-1" />
              Date Parsing
            </Badge>
            <Badge variant="outline">
              <CheckCircle className="w-3 h-3 mr-1" />
              Amount Recognition
            </Badge>
            <Badge variant="outline">
              <CheckCircle className="w-3 h-3 mr-1" />
              Transaction Types
            </Badge>
          </div>
        </div>

        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-blue-600 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-blue-900">
                Supported Excel Formats:
              </p>
              <ul className="text-blue-700 mt-1 space-y-1">
                <li>
                  • Automatically detects column headers (Date, Description,
                  Amount, etc.)
                </li>
                <li>
                  • Supports various date formats (DD/MM/YYYY, YYYY-MM-DD, etc.)
                </li>
                <li>• Recognizes deposits, withdrawals, and balance columns</li>
                <li>• Handles currency formatting (₹, $, commas, etc.)</li>
              </ul>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
