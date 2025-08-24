import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  FileText,
  TrendingUp,
  Calendar,
  CreditCard,
  Download,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import TransactionsTab from "@/components/TransactionsTab";
import MonthlySummaryTab from "@/components/MonthlySummaryTab";
import DataInputTab from "@/components/DataInputTab";
import CustomerTab from "@/components/CustomerTab";
import FinalTab from "@/components/FinalTab";
import ExcelUpload from "@/components/ExcelUpload";
import { updateTransactionWithCustomerName } from "@/lib/customer-name-extractor";
import { customerMatcher } from "@/lib/customer-matcher";
import {
  exportToExcel,
  exportMonthlySummaryToExcel,
  exportCustomerSummaryToExcel,
} from "@/lib/excel-export";

// Empty transactions array for testing
const sampleTransactions: any[] = [];

// Empty customers array for testing
const sampleCustomers: any[] = [];

export default function Index() {
  const [transactions, setTransactions] = useState(sampleTransactions);
  const [customers, setCustomers] = useState(sampleCustomers);
  const [activeTab, setActiveTab] = useState("transactions");

  const handleExportTransactions = () => {
    exportToExcel(transactions, "all_transactions");
  };

  const handleExportMonthlySummary = () => {
    exportMonthlySummaryToExcel(transactions, "monthly_summary");
  };

  const handleExportCustomerSummary = () => {
    exportCustomerSummaryToExcel(transactions, "customer_summary");
  };

  const handleDeleteAllTransactions = () => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete ALL ${transactions.length} transactions? This action cannot be undone.`,
    );

    if (confirmDelete) {
      const doubleConfirm = window.confirm(
        "This will permanently delete all transaction data. Are you absolutely sure?",
      );

      if (doubleConfirm) {
        setTransactions([]);
        alert("All transactions have been deleted.");
      }
    }
  };

  // Calculate summary stats
  const totalDeposits = transactions.reduce((sum, t) => sum + t.deposits, 0);
  const totalWithdrawals = transactions.reduce(
    (sum, t) => sum + t.withdrawals,
    0,
  );
  const currentBalance =
    transactions.length > 0 ? transactions[transactions.length - 1].balance : 0;
  const uniqueDepositors = new Set(
    transactions.filter((t) => t.deposits > 0).map((t) => t.depositor),
  ).size;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">
                Transaction Manager
              </h1>
              <p className="text-gray-600 text-lg">
                Manage your bank transactions and monitor cash flow
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                size="lg"
                onClick={() => setActiveTab("import")}
              >
                <Upload className="w-5 h-5 mr-2" />
                Import Excel
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="lg">
                    <Download className="w-5 h-5 mr-2" />
                    Export Excel
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onClick={handleExportTransactions}>
                    <FileText className="w-4 h-4 mr-2" />
                    All Transactions
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportMonthlySummary}>
                    <Calendar className="w-4 h-4 mr-2" />
                    Monthly Summary
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportCustomerSummary}>
                    <CreditCard className="w-4 h-4 mr-2" />
                    Customer Summary
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="destructive"
                size="lg"
                onClick={handleDeleteAllTransactions}
                disabled={transactions.length === 0}
              >
                <X className="w-5 h-5 mr-2" />
                Delete All
              </Button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Deposits
                </CardTitle>
                <TrendingUp className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold deposit-text">
                  ₹{totalDeposits.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">
                  From {transactions.filter((t) => t.deposits > 0).length}{" "}
                  transactions
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Withdrawals
                </CardTitle>
                <TrendingUp className="h-4 w-4 text-red-600 rotate-180" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold withdrawal-text">
                  ₹{totalWithdrawals.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">
                  From {transactions.filter((t) => t.withdrawals > 0).length}{" "}
                  transactions
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Current Balance
                </CardTitle>
                <CreditCard className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold balance-text">
                  ₹{currentBalance.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">
                  As of latest transaction
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Unique Depositors
                </CardTitle>
                <Calendar className="h-4 w-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">
                  {uniqueDepositors}
                </div>
                <p className="text-xs text-muted-foreground">
                  Different customers
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Main Content Tabs */}
        <Card className="bg-white shadow-xl">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <CardHeader>
              <TabsList className="grid w-full grid-cols-6 h-12">
                <TabsTrigger value="transactions" className="text-base">
                  Transactions
                </TabsTrigger>
                <TabsTrigger value="final" className="text-base">
                  Final
                </TabsTrigger>
                <TabsTrigger value="monthly" className="text-base">
                  Monthly Summary
                </TabsTrigger>
                <TabsTrigger value="customers" className="text-base">
                  Customers
                </TabsTrigger>
                <TabsTrigger value="datainput" className="text-base">
                  Data Input
                </TabsTrigger>
                <TabsTrigger value="import" className="text-base">
                  Import Excel
                </TabsTrigger>
              </TabsList>
            </CardHeader>

            <CardContent>
              <TabsContent value="transactions" className="mt-0">
                <TransactionsTab
                  transactions={transactions}
                  setTransactions={setTransactions}
                  customers={customers}
                  setCustomers={setCustomers}
                />
              </TabsContent>

              <TabsContent value="final" className="mt-0">
                <FinalTab
                  transactions={transactions}
                  setTransactions={setTransactions}
                  customers={customers}
                  setCustomers={setCustomers}
                />
              </TabsContent>

              <TabsContent value="monthly" className="mt-0">
                <MonthlySummaryTab transactions={transactions} />
              </TabsContent>

              <TabsContent value="customers" className="mt-0">
                <CustomerTab
                  customers={customers}
                  setCustomers={setCustomers}
                />
              </TabsContent>

              <TabsContent value="datainput" className="mt-0">
                <DataInputTab />
              </TabsContent>

              <TabsContent value="import" className="mt-0">
                <ExcelUpload
                  onTransactionsImported={(newTransactions) => {
                    // Update depositor field with extracted and expanded customer names
                    const updatedTransactions = newTransactions.map(
                      (transaction) =>
                        updateTransactionWithCustomerName(
                          transaction,
                          customers,
                        ),
                    );

                    // Update customer database with new transactions
                    updatedTransactions.forEach((transaction) => {
                      if (
                        transaction.depositor &&
                        transaction.depositor !== "Unknown Customer"
                      ) {
                        customerMatcher.updateCustomerStats(
                          transaction.depositor,
                          transaction.deposits || 0,
                          transaction.date,
                          (transaction.deposits || 0) > 0,
                        );
                      }
                    });

                    // Update customers state with new/updated customers
                    setCustomers(customerMatcher.getAllCustomers());
                    setTransactions([...transactions, ...updatedTransactions]);
                    setActiveTab("transactions");
                  }}
                />
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
