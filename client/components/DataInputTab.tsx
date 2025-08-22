import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Plus, Download, Trash2, Save, Edit3, FileSpreadsheet, Upload, RefreshCw } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import * as XLSX from 'xlsx';
import { extractCustomerName } from '@/lib/customer-name-extractor';

interface DataRow {
  id: number;
  date: string;
  description: string;
  amount: number;
  type: string;
  category: string;
}

interface DataInputTabProps {
  onDataExport?: (data: DataRow[], filename: string) => void;
}

export default function DataInputTab({ onDataExport }: DataInputTabProps) {
  const [dataRows, setDataRows] = useState<DataRow[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newRow, setNewRow] = useState<Partial<DataRow>>({
    date: new Date().toISOString().split('T')[0],
    description: '',
    amount: 0,
    type: 'Income',
    category: 'General'
  });
  const [bulkInput, setBulkInput] = useState('');
  const [filename, setFilename] = useState('data_export');

  // Excel processing states
  const [isProcessingExcel, setIsProcessingExcel] = useState(false);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [extractedData, setExtractedData] = useState<DataRow[]>([]);
  const [excelStatus, setExcelStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');

  const handleAddRow = () => {
    if (!newRow.description || !newRow.amount) {
      alert('Please fill in description and amount');
      return;
    }

    const row: DataRow = {
      id: Date.now(),
      date: newRow.date || new Date().toISOString().split('T')[0],
      description: newRow.description || '',
      amount: Number(newRow.amount) || 0,
      type: newRow.type || 'Income',
      category: newRow.category || 'General'
    };

    setDataRows([...dataRows, row]);
    setNewRow({
      date: new Date().toISOString().split('T')[0],
      description: '',
      amount: 0,
      type: 'Income',
      category: 'General'
    });
  };

  const handleEditRow = (id: number) => {
    setEditingId(id);
  };

  const handleSaveEdit = (id: number, updatedRow: Partial<DataRow>) => {
    setDataRows(dataRows.map(row => 
      row.id === id ? { ...row, ...updatedRow } : row
    ));
    setEditingId(null);
  };

  const handleDeleteRow = (id: number) => {
    setDataRows(dataRows.filter(row => row.id !== id));
  };

  const handleBulkImport = () => {
    if (!bulkInput.trim()) {
      alert('Please enter data to import');
      return;
    }

    const lines = bulkInput.trim().split('\n');
    const newRows: DataRow[] = [];

    lines.forEach((line, index) => {
      const parts = line.split(',').map(part => part.trim());
      if (parts.length >= 3) {
        try {
          const row: DataRow = {
            id: Date.now() + index,
            date: parts[0] || new Date().toISOString().split('T')[0],
            description: parts[1] || `Item ${index + 1}`,
            amount: parseFloat(parts[2]) || 0,
            type: parts[3] || 'Income',
            category: parts[4] || 'General'
          };
          newRows.push(row);
        } catch (error) {
          console.warn('Failed to parse line:', line);
        }
      }
    });

    if (newRows.length > 0) {
      setDataRows([...dataRows, ...newRows]);
      setBulkInput('');
      alert(`Imported ${newRows.length} rows successfully!`);
    } else {
      alert('No valid data found. Please check the format.');
    }
  };

  const handleExportToExcel = () => {
    if (dataRows.length === 0) {
      alert('No data to export');
      return;
    }

    // Create Excel-compatible CSV content
    const headers = ['Date', 'Description', 'Amount', 'Type', 'Category'];
    const csvContent = [
      headers.join(','),
      ...dataRows.map(row => [
        row.date,
        `"${row.description}"`,
        row.amount.toFixed(2),
        row.type,
        row.category
      ].join(','))
    ].join('\n');

    // Create and download file
    const blob = new Blob([csvContent], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8;'
    });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    alert(`Exported ${dataRows.length} rows to ${filename}.xlsx`);
  };

  // Excel Processing Functions
  const handleExcelUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && (file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || 
                 file.type === 'application/vnd.ms-excel' ||
                 file.name.endsWith('.xlsx') ||
                 file.name.endsWith('.xls'))) {
      setExcelFile(file);
      setExcelStatus('idle');
      setExtractedData([]);
    } else if (file) {
      alert('Please select a valid Excel file (.xlsx or .xls)');
    }
  };

  const processExcelImport = async () => {
    if (!excelFile) {
      alert('Please select an Excel file first');
      return;
    }

    setIsProcessingExcel(true);
    setExcelStatus('processing');
    setExtractedData([]); // Clear previous data

    try {
      console.log('Processing Excel file:', excelFile.name, 'Size:', excelFile.size, 'bytes');

      // Read Excel file
      const data = await readExcelFile(excelFile);
      console.log('Excel data read:', data.length, 'rows');
      console.log('Sample Excel data:', data.slice(0, 3));

      // Parse data from Excel
      const parsedData = parseExcelData(data);
      console.log('Parsed data rows:', parsedData.length);
      console.log('Sample parsed data:', parsedData.slice(0, 3));

      if (parsedData.length === 0) {
        throw new Error('No data found in Excel file. Please check the file format and ensure it contains valid data.');
      }

      setExtractedData(parsedData);
      setExcelStatus('success');

      console.log('Excel import successful, extracted', parsedData.length, 'rows');

    } catch (error) {
      console.error('Excel processing error:', error);
      setExcelStatus('error');

      let errorMessage = 'Error processing Excel file: ' + (error as Error).message;
      errorMessage += '\n\nTroubleshooting tips:';
      errorMessage += '\n• Ensure the Excel file has column headers';
      errorMessage += '\n• Check that dates are in a recognizable format';
      errorMessage += '\n• Verify that amounts are numeric values';
      errorMessage += '\n• Make sure the file is not password protected';

      alert(errorMessage);
    } finally {
      setIsProcessingExcel(false);
    }
  };

  const readExcelFile = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result as ArrayBuffer;
          const workbook = XLSX.read(data, { type: 'array' });
          
          // Get the first worksheet
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          
          // Convert to JSON
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          console.log('Raw Excel data:', jsonData.slice(0, 5)); // Log first 5 rows
          
          resolve(jsonData);
        } catch (error) {
          console.error('Excel reading error:', error);
          reject(new Error('Failed to read Excel file. Please ensure it\'s a valid Excel format.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  };

  const parseExcelData = (data: any[]): DataRow[] => {
    console.log('Parsing Excel data with', data.length, 'rows');
    
    const transactions = [];
    let transactionId = Date.now();

    if (data.length === 0) {
      throw new Error('Excel file is empty');
    }

    // Find header row (first non-empty row)
    let headerRowIndex = 0;
    while (headerRowIndex < data.length && (!data[headerRowIndex] || data[headerRowIndex].length === 0)) {
      headerRowIndex++;
    }

    if (headerRowIndex >= data.length) {
      throw new Error('No data found in Excel file');
    }

    const headers = data[headerRowIndex].map((h: any) => h ? h.toString().toLowerCase().trim() : '');
    console.log('Detected headers:', headers);

    // Find column indices
    const columnMap = findExcelColumnMappings(headers);
    console.log('Column mappings:', columnMap);

    // Process data rows
    for (let i = headerRowIndex + 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0 || row.every((cell: any) => !cell)) {
        continue; // Skip empty rows
      }

      try {
        const dataRow = parseExcelRow(row, columnMap, transactionId++);
        if (dataRow) {
          transactions.push(dataRow);
          console.log('Parsed Excel row:', dataRow);
        }
      } catch (error) {
        console.warn('Failed to parse row', i, ':', error);
      }
    }

    console.log('Total parsed Excel rows:', transactions.length);
    return transactions;
  };

  const findExcelColumnMappings = (headers: string[]) => {
    const mapping: any = {};

    headers.forEach((header, index) => {
      const h = header.toLowerCase();
      
      // Date columns
      if (h.includes('date') || h.includes('txn') || h.includes('transaction')) {
        mapping.date = index;
      }
      // Description/Particulars columns
      else if (h.includes('description') || h.includes('particular') || h.includes('detail') || 
               h.includes('narration') || h.includes('transaction') || h.includes('reference')) {
        mapping.description = index;
      }
      // Amount columns (single amount column)
      else if (h.includes('amount') && !h.includes('withdraw') && !h.includes('debit')) {
        if (!mapping.amount) mapping.amount = index;
      }
      // Type columns
      else if (h.includes('type') || h.includes('mode') || h.includes('method') || h.includes('category')) {
        mapping.type = index;
      }
      // Category columns
      else if (h.includes('category') || h.includes('class')) {
        mapping.category = index;
      }
    });

    return mapping;
  };

  const parseExcelRow = (row: any[], columnMap: any, id: number): DataRow | null => {
    const getValue = (colIndex: number) => {
      if (colIndex === undefined || colIndex >= row.length) return '';
      const value = row[colIndex];
      return value !== null && value !== undefined ? value.toString().trim() : '';
    };

    const getNumericValue = (colIndex: number) => {
      const value = getValue(colIndex);
      if (!value) return 0;
      
      // Remove currency symbols, commas, and other formatting
      const cleanValue = value.replace(/[₹$,\s]/g, '');
      const parsed = parseFloat(cleanValue);
      return isNaN(parsed) ? 0 : parsed;
    };

    // Extract date
    let date = '';
    if (columnMap.date !== undefined) {
      const dateValue = row[columnMap.date];
      if (dateValue) {
        date = formatExcelDate(dateValue);
      }
    }

    // If no date found, skip this row
    if (!date) {
      console.warn('No date found in row, skipping');
      return null;
    }

    // Extract description
    const description = getValue(columnMap.description) || 'Transaction';

    // Extract amount
    const amount = columnMap.amount !== undefined ? getNumericValue(columnMap.amount) : 0;

    // Skip if no meaningful amount
    if (amount === 0) {
      console.warn('No amount found in row, skipping');
      return null;
    }

    // Extract type
    const type = getValue(columnMap.type) || (amount > 0 ? 'Income' : 'Expense');

    // Extract category
    const category = getValue(columnMap.category) || 'General';

    // Extract customer name from description if available
    const customerName = extractCustomerName(description);

    return {
      id,
      date,
      description: description.substring(0, 100), // Limit length
      amount: Math.abs(amount),
      type: amount > 0 ? 'Income' : 'Expense',
      category,
      customerName: customerName !== 'Unknown Customer' ? customerName : undefined
    };
  };

  const formatExcelDate = (dateValue: any): string => {
    // Handle Excel date numbers
    if (typeof dateValue === 'number') {
      // Excel date serial number
      const excelEpoch = new Date(1900, 0, 1);
      const date = new Date(excelEpoch.getTime() + (dateValue - 1) * 24 * 60 * 60 * 1000);
      return date.toISOString().split('T')[0];
    }

    // Handle string dates
    if (typeof dateValue === 'string') {
      const dateStr = dateValue.trim();
      
      // Try various date formats
      const formats = [
        /^\d{1,2}\/\d{1,2}\/\d{4}$/, // DD/MM/YYYY or MM/DD/YYYY
        /^\d{1,2}-\d{1,2}-\d{4}$/, // DD-MM-YYYY or MM-DD-YYYY
        /^\d{4}-\d{1,2}-\d{1,2}$/, // YYYY-MM-DD
        /^\d{1,2}\.\d{1,2}\.\d{4}$/ // DD.MM.YYYY
      ];

      for (const format of formats) {
        if (format.test(dateStr)) {
          const date = new Date(dateStr);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0];
          }
        }
      }

      // Try parsing with different separators
      const parts = dateStr.split(/[\/\-\.]/);
      if (parts.length === 3) {
        const [p1, p2, p3] = parts.map(p => parseInt(p));
        
        // Try DD/MM/YYYY format first
        if (p3 >= 1900 && p2 <= 12 && p1 <= 31) {
          const date = new Date(p3, p2 - 1, p1);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0];
          }
        }
        
        // Try YYYY/MM/DD format
        if (p1 >= 1900 && p2 <= 12 && p3 <= 31) {
          const date = new Date(p1, p2 - 1, p3);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0];
          }
        }
      }
    }

    // Fallback to today's date
    console.warn('Could not parse date:', dateValue, 'using today');
    return new Date().toISOString().split('T')[0];
  };

  const importExcelDataToTable = () => {
    if (extractedData.length === 0) {
      alert('No data to import. Please process an Excel file first.');
      return;
    }

    setDataRows([...dataRows, ...extractedData]);
    alert(`Imported ${extractedData.length} rows from Excel to data table!`);
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString()}`;
  };

  const totalAmount = dataRows.reduce((sum, row) => {
    return sum + (row.type === 'Income' ? row.amount : -row.amount);
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">Data Input & Export</h3>
          <p className="text-muted-foreground">
            Manually input data and export to Excel format
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleExportToExcel} disabled={dataRows.length === 0}>
            <Download className="w-4 h-4 mr-2" />
            Export to Excel
          </Button>
        </div>
      </div>

      {/* Summary Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-900">Data Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-blue-600">Total Rows</p>
              <p className="text-2xl font-bold text-blue-900">{dataRows.length}</p>
            </div>
            <div>
              <p className="text-sm text-blue-600">Net Amount</p>
              <p className={`text-2xl font-bold ${totalAmount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(totalAmount)}
              </p>
            </div>
            <div>
              <p className="text-sm text-blue-600">Export Filename</p>
              <Input
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="data_export"
                className="mt-1"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add New Row */}
      <Card>
        <CardHeader>
          <CardTitle>Add New Data Row</CardTitle>
          <CardDescription>Add individual data entries</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            <div>
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={newRow.date}
                onChange={(e) => setNewRow({...newRow, date: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                placeholder="Item description"
                value={newRow.description}
                onChange={(e) => setNewRow({...newRow, description: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={newRow.amount}
                onChange={(e) => setNewRow({...newRow, amount: parseFloat(e.target.value) || 0})}
              />
            </div>
            <div>
              <Label htmlFor="type">Type</Label>
              <Select value={newRow.type} onValueChange={(value) => setNewRow({...newRow, type: value})}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Income">Income</SelectItem>
                  <SelectItem value="Expense">Expense</SelectItem>
                  <SelectItem value="Transfer">Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="category">Category</Label>
              <Input
                id="category"
                placeholder="General"
                value={newRow.category}
                onChange={(e) => setNewRow({...newRow, category: e.target.value})}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={handleAddRow} className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Add Row
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Excel Import */}
      <Card className="bg-green-50 border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            Excel File Import
          </CardTitle>
          <CardDescription>
            Upload an Excel file to automatically import data into your table
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Excel Upload */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
              <div className="flex-1">
                <Label htmlFor="excelFile">Select Excel File</Label>
                <Input
                  id="excelFile"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleExcelUpload}
                  className="mt-1"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={processExcelImport}
                  disabled={!excelFile || isProcessingExcel}
                  className="whitespace-nowrap"
                >
                  {isProcessingExcel ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      Import Data
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Excel Status */}
            {excelFile && (
              <div className="p-3 bg-white rounded border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">Selected File:</p>
                    <p className="text-gray-600 text-sm">{excelFile.name} ({(excelFile.size / 1024).toFixed(1)} KB)</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {excelStatus === 'processing' && (
                      <span className="text-blue-600 text-sm">Processing...</span>
                    )}
                    {excelStatus === 'success' && (
                      <span className="text-green-600 text-sm">✓ Import Successful</span>
                    )}
                    {excelStatus === 'error' && (
                      <span className="text-red-600 text-sm">✗ Import Failed</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Extracted Data Preview */}
            {extractedData.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-green-900">
                    Imported Data Preview ({extractedData.length} rows)
                  </h4>
                  <Button
                    onClick={importExcelDataToTable}
                    variant="outline"
                    size="sm"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add to Data Table
                  </Button>
                </div>
                <div className="bg-white rounded border max-h-40 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Category</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {extractedData.slice(0, 5).map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="text-sm">{new Date(row.date).toLocaleDateString('en-IN')}</TableCell>
                          <TableCell className="text-sm">{row.description}</TableCell>
                          <TableCell className="text-sm text-green-600">{formatCurrency(row.amount)}</TableCell>
                          <TableCell className="text-sm">{row.type}</TableCell>
                          <TableCell className="text-sm">{row.category}</TableCell>
                        </TableRow>
                      ))}
                      {extractedData.length > 5 && (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-gray-500 text-sm">
                            ... and {extractedData.length - 5} more rows
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* Instructions */}
            <div className="text-sm text-green-700 bg-green-100 p-3 rounded">
              <p className="font-medium mb-1">How it works:</p>
              <ul className="space-y-1 text-xs">
                <li>1. Select an Excel file (.xlsx or .xls) with your data</li>
                <li>2. Click "Import Data" to process the file and extract the data</li>
                <li>3. Preview the imported data and click "Add to Data Table" to include it</li>
                <li>4. The system automatically detects common column formats (Date, Description, Amount, etc.)</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Import */}
      <Card>
        <CardHeader>
          <CardTitle>Bulk Data Import</CardTitle>
          <CardDescription>
            Import multiple rows at once. Format: Date,Description,Amount,Type,Category (one per line)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Textarea
              placeholder="2024-01-01,Sample Item,100.00,Income,General&#10;2024-01-02,Another Item,50.00,Expense,Food"
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              rows={6}
            />
            <Button onClick={handleBulkImport} disabled={!bulkInput.trim()}>
              <Save className="w-4 h-4 mr-2" />
              Import Data
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <CardTitle>Data Entries ({dataRows.length})</CardTitle>
          <CardDescription>Review and edit your data before export</CardDescription>
        </CardHeader>
        <CardContent>
          {dataRows.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No data entries yet. Add some data using the forms above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dataRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        {editingId === row.id ? (
                          <Input
                            type="date"
                            defaultValue={row.date}
                            onBlur={(e) => handleSaveEdit(row.id, { date: e.target.value })}
                          />
                        ) : (
                          new Date(row.date).toLocaleDateString('en-IN')
                        )}
                      </TableCell>
                      <TableCell>
                        {editingId === row.id ? (
                          <Input
                            defaultValue={row.description}
                            onBlur={(e) => handleSaveEdit(row.id, { description: e.target.value })}
                          />
                        ) : (
                          row.description
                        )}
                      </TableCell>
                      <TableCell>
                        {editingId === row.id ? (
                          <Input
                            type="number"
                            step="0.01"
                            defaultValue={row.amount}
                            onBlur={(e) => handleSaveEdit(row.id, { amount: parseFloat(e.target.value) || 0 })}
                          />
                        ) : (
                          <span className={row.type === 'Income' ? 'text-green-600' : 'text-red-600'}>
                            {formatCurrency(row.amount)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {editingId === row.id ? (
                          <Select
                            defaultValue={row.type}
                            onValueChange={(value) => handleSaveEdit(row.id, { type: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Income">Income</SelectItem>
                              <SelectItem value="Expense">Expense</SelectItem>
                              <SelectItem value="Transfer">Transfer</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            row.type === 'Income' ? 'bg-green-100 text-green-800' :
                            row.type === 'Expense' ? 'bg-red-100 text-red-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {row.type}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {editingId === row.id ? (
                          <Input
                            defaultValue={row.category}
                            onBlur={(e) => handleSaveEdit(row.id, { category: e.target.value })}
                          />
                        ) : (
                          row.category
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex gap-2 justify-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => editingId === row.id ? setEditingId(null) : handleEditRow(row.id)}
                          >
                            <Edit3 className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeleteRow(row.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
