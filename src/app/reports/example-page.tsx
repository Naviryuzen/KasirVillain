'use client';

import { useState } from 'react';
import { useTenantReports } from '@/hooks/useTenantData';

// Example Reports Page with Account Separation
export default function ReportsPage() {
  const [reportType, setReportType] = useState('sales');
  const [dateRange, setDateRange] = useState({
    start: '',
    end: ''
  });
  
  // Use tenant-scoped hook for reports
  const {
    reportData,
    loading,
    error,
    tenantId,
    generateReport
  } = useTenantReports();

  const handleGenerateReport = async () => {
    try {
      await generateReport(reportType, dateRange.start && dateRange.end ? dateRange : undefined);
    } catch (err) {
      console.error('Error generating report:', err);
      alert('Failed to generate report');
    }
  };

  if (loading && !reportData) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      {/* Header with tenant info */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Reports</h1>
        <div className="text-xs text-gray-500">
          Account: {tenantId?.substring(0, 8)}
        </div>
      </div>

      {/* Report Options */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Report Options</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium mb-2">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full border rounded px-3 py-2"
            >
              <option value="sales">Sales Report</option>
              <option value="inventory">Inventory Report</option>
              <option value="customers">Customer Report</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Start Date</label>
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange({...dateRange, start: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">End Date</label>
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange({...dateRange, end: e.target.value})}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>
        <button
          onClick={handleGenerateReport}
          disabled={loading}
          className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-400"
        >
          {loading ? 'Generating...' : 'Generate Report'}
        </button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Report Display */}
      {reportData && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">
            {reportType === 'sales' && 'Sales Report'}
            {reportType === 'inventory' && 'Inventory Report'}
            {reportType === 'customers' && 'Customer Report'}
          </h2>
          
          {reportType === 'sales' && reportData.totalSales !== undefined && (
            <div>
              <div className="mb-4">
                <div className="text-sm text-gray-500">Total Sales</div>
                <div className="text-2xl font-bold">
                  Rp {reportData.totalSales.toLocaleString()}
                </div>
                <div className="text-sm text-gray-500">
                  {reportData.transactionCount} transactions
                </div>
              </div>
              
              {reportData.productSales && reportData.productSales.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-md font-semibold mb-2">Top Products</h3>
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-2 py-1 text-left">Product</th>
                        <th className="px-2 py-1 text-right">Quantity</th>
                        <th className="px-2 py-1 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.productSales.slice(0, 5).map((product: any) => (
                        <tr key={product.id}>
                          <td className="px-2 py-1">{product.name}</td>
                          <td className="px-2 py-1 text-right">{product.quantity}</td>
                          <td className="px-2 py-1 text-right">
                            Rp {product.total.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          
          {reportType === 'inventory' && reportData.products && (
            <div>
              <h3 className="text-md font-semibold mb-2">Products Inventory</h3>
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-2 py-1 text-left">Product</th>
                    <th className="px-2 py-1 text-right">Stock</th>
                    <th className="px-2 py-1 text-right">Buy Price</th>
                    <th className="px-2 py-1 text-right">Sell Price</th>
                    <th className="px-2 py-1 text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.products.map((product: any) => (
                    <tr key={product.id}>
                      <td className="px-2 py-1">{product.name}</td>
                      <td className="px-2 py-1 text-right">{product.stock}</td>
                      <td className="px-2 py-1 text-right">
                        Rp {product.buyPrice.toLocaleString()}
                      </td>
                      <td className="px-2 py-1 text-right">
                        Rp {product.sellPrice.toLocaleString()}
                      </td>
                      <td className="px-2 py-1 text-right">
                        Rp {product.value.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          
          {reportType === 'customers' && reportData.customers && (
            <div>
              <div className="mb-4">
                <div className="text-sm text-gray-500">Total Customers</div>
                <div className="text-2xl font-bold">{reportData.totalCustomers}</div>
              </div>
              
              <h3 className="text-md font-semibold mb-2">Top Customers by Spending</h3>
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-2 py-1 text-left">Customer</th>
                    <th className="px-2 py-1 text-left">Phone</th>
                    <th className="px-2 py-1 text-right">Transactions</th>
                    <th className="px-2 py-1 text-right">Total Spent</th>
                    <th className="px-2 py-1 text-right">Avg Transaction</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.customers.slice(0, 10).map((customer: any) => (
                    <tr key={customer.id}>
                      <td className="px-2 py-1">{customer.name}</td>
                      <td className="px-2 py-1">{customer.phone || '-'}</td>
                      <td className="px-2 py-1 text-right">{customer.transactionCount}</td>
                      <td className="px-2 py-1 text-right">
                        Rp {customer.totalSpent.toLocaleString()}
                      </td>
                      <td className="px-2 py-1 text-right">
                        Rp {customer.avgTransactionValue.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          
          <div className="mt-4 text-xs text-gray-500">
            Generated at: {new Date(reportData.generatedAt).toLocaleString()}
          </div>
        </div>
      )}
    </div>
  );
}