'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Calendar, Download, TrendingUp, Package, Users, DollarSign, Edit, Trash2, Loader2 } from 'lucide-react';
import { Transaction, TransactionItem, Product, Service, Customer, Payment } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';
import { SyncStatus } from '@/components/sync/sync-status';
import { TransactionEditDialog } from '@/components/transaction-edit-dialog';
import { DeleteWarningDialog } from '@/components/ui/delete-warning-dialog';
import { ResponsiveLayout, ResponsivePageHeader, ResponsiveSection, ResponsiveCard, ResponsiveGrid, ResponsiveTable } from '@/components/layout/responsive-layout';
import { generatePDFReport, ReportData } from '@/lib/pdf/pdf-generator';

export default function LaporanPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionItems, setTransactionItems] = useState<TransactionItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('7days');
  const [statusFilter, setStatusFilter] = useState('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [showCustomDateFilter, setShowCustomDateFilter] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [showTransactionEditDialog, setShowTransactionEditDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    transactionId: string | null;
    transactionNumber: string | null;
  }>({
    isOpen: false,
    transactionId: null,
    transactionNumber: null
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  // Load data from database
  useEffect(() => {
    const loadData = async () => {
      try {
        const [
          transactionsData,
          transactionItemsData,
          paymentsData,
          productsData,
          servicesData,
          customersData
        ] = await Promise.all([
          syncDb.transactions.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.transactionItems.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.payments.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.products.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.services.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.customers.filter((item: any) => item.is_deleted === false).toArray()
        ]);

        setTransactions(transactionsData);
        setTransactionItems(transactionItemsData);
        setPayments(paymentsData);
        setProducts(productsData);
        setServices(servicesData);
        setCustomers(customersData);
      } catch (error) {
        console.error('Error loading data:', error);
        toast.error('Gagal memuat data laporan');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  // Filter transactions based on date and status
  const getFilteredTransactions = () => {
    let filtered = [...transactions];

    // Apply date filter
    const now = new Date();
    let startDate: Date;
    let endDate: Date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); // End of today

    switch (dateFilter) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case '7days':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30days':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90days':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case 'custom':
        if (customStartDate && customEndDate) {
          startDate = new Date(customStartDate);
          endDate = new Date(customEndDate);
          // Add one day to endDate to include the entire end date
          endDate.setDate(endDate.getDate() + 1);
        } else {
          // If custom dates are not set, default to 7 days
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        }
        break;
      default:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    filtered = filtered.filter(transaction => {
      const transactionDate = new Date(transaction.tanggal);
      return transactionDate >= startDate && transactionDate < endDate;
    });

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(transaction => transaction.status === statusFilter);
    }

    // Sort by date (newest first)
    filtered.sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());

    return filtered;
  };

  // Calculate statistics
  const calculateStats = () => {
    const totalRevenue = filteredTransactions.reduce((sum, transaction) => sum + transaction.total_harga, 0);
    const totalTransactions = filteredTransactions.length;
    const paidTransactions = filteredTransactions.filter(t => t.status === 'lunas').length;
    const unpaidTransactions = filteredTransactions.filter(t => t.status === 'belum_dibayar').length;
    const partialTransactions = filteredTransactions.filter(t => t.status === 'kurang_bayar').length;

    return {
      totalRevenue,
      totalTransactions,
      paidTransactions,
      unpaidTransactions,
      partialTransactions
    };
  };

  // Get top products by quantity sold
  const getTopProducts = () => {
    const productSales: Record<string, { name: string; quantity: number; revenue: number }> = {};
    
    // Get filtered transaction IDs
    const filteredTransactionIds = filteredTransactions.map(t => t.id);
    
    transactionItems
      .filter(item => item.type === 'product' && filteredTransactionIds.includes(item.transaction_id))
      .forEach(item => {
        if (!productSales[item.item_id]) {
          const product = products.find(p => p.id === item.item_id);
          productSales[item.item_id] = {
            name: product?.nama || 'Unknown Product',
            quantity: 0,
            revenue: 0
          };
        }
        
        productSales[item.item_id].quantity += item.quantity;
        productSales[item.item_id].revenue += item.subtotal;
      });

    return Object.values(productSales)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  };

  // Get top services by revenue
  const getTopServices = () => {
    const serviceSales: Record<string, { name: string; quantity: number; revenue: number }> = {};
    
    // Get filtered transaction IDs
    const filteredTransactionIds = filteredTransactions.map(t => t.id);
    
    transactionItems
      .filter(item => item.type === 'service' && filteredTransactionIds.includes(item.transaction_id))
      .forEach(item => {
        if (!serviceSales[item.item_id]) {
          const service = services.find(s => s.id === item.item_id);
          serviceSales[item.item_id] = {
            name: service?.nama || 'Unknown Service',
            quantity: 0,
            revenue: 0
          };
        }
        
        serviceSales[item.item_id].quantity += item.quantity;
        serviceSales[item.item_id].revenue += item.subtotal;
      });

    return Object.values(serviceSales)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  };

  // Get sales data for chart
  const getSalesChartData = () => {
    const filtered = getFilteredTransactions();
    const salesByDate: Record<string, { total: number; min: number; max: number; count: number }> = {};

    filtered.forEach(transaction => {
      const date = new Date(transaction.tanggal).toISOString().split('T')[0];
      if (!salesByDate[date]) {
        salesByDate[date] = { total: 0, min: transaction.total_harga, max: transaction.total_harga, count: 0 };
      }
      salesByDate[date].total += transaction.total_harga;
      salesByDate[date].min = Math.min(salesByDate[date].min, transaction.total_harga);
      salesByDate[date].max = Math.max(salesByDate[date].max, transaction.total_harga);
      salesByDate[date].count += 1;
    });

    return Object.entries(salesByDate)
      .map(([date, data]) => ({
        date,
        total: data.total,
        average: data.count > 0 ? data.total / data.count : 0,
        min: data.min,
        max: data.max,
        formattedDate: new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  };

  // Get top items for pie chart
  const getTopItemsForPieChart = () => {
    const filtered = getFilteredTransactions();
    const itemSales: Record<string, {
      name: string;
      type: string;
      value: number;
      color: string;
    }> = {};
    
    // Define colors for the pie chart
    const colors = [
      'bg-blue-500',
      'bg-green-500',
      'bg-yellow-500',
      'bg-red-500',
      'bg-purple-500',
      'bg-pink-500',
      'bg-indigo-500',
      'bg-teal-500',
      'bg-orange-500',
      'bg-cyan-500'
    ];
    
    // Process transaction items
    transactionItems
      .filter(item => {
        // Check if the transaction is in the filtered date range
        return filtered.some(transaction => transaction.id === item.transaction_id);
      })
      .forEach(item => {
        // Initialize item if not exists
        if (!itemSales[item.item_id]) {
          const product = products.find(p => p.id === item.item_id);
          const service = services.find(s => s.id === item.item_id);
          itemSales[item.item_id] = {
            name: (product?.nama || service?.nama || 'Unknown Item'),
            type: item.type,
            value: 0,
            color: colors[Object.keys(itemSales).length % colors.length]
          };
        }
        
        // Add to total value
        itemSales[item.item_id].value += item.subtotal;
      });
    
    // Get top 5 items by total revenue
    return Object.values(itemSales)
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  };

  // Get customer name by ID
  const getCustomerName = (customerId?: string) => {
    if (!customerId) return 'Pelanggan Umum';
    const customer = customers.find(c => c.id === customerId);
    return customer?.nama || 'Pelanggan Tidak Diketahui';
  };

  // Get transaction items by transaction ID
  const getTransactionItems = (transactionId: string) => {
    return transactionItems.filter(item => item.transaction_id === transactionId);
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'lunas':
        return <Badge className="bg-green-100 text-green-800">Lunas</Badge>;
      case 'kurang_bayar':
        return <Badge className="bg-yellow-100 text-yellow-800">Kurang Bayar</Badge>;
      case 'belum_dibayar':
        return <Badge className="bg-red-100 text-red-800">Belum Dibayar</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  // Handle download report
  const handleDownloadReport = async () => {
    setIsGeneratingPDF(true);
    
    try {
      // Prepare date range string
      let dateRangeStr = '';
      const now = new Date();
      
      switch (dateFilter) {
        case 'today':
          dateRangeStr = now.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          });
          break;
        case '7days':
          dateRangeStr = `${new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })} - ${now.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}`;
          break;
        case '30days':
          dateRangeStr = `${new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })} - ${now.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}`;
          break;
        case '90days':
          dateRangeStr = `${new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })} - ${now.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}`;
          break;
        case 'custom':
          if (customStartDate && customEndDate) {
            dateRangeStr = `${new Date(customStartDate).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            })} - ${new Date(customEndDate).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            })}`;
          } else {
            dateRangeStr = '7 Hari Terakhir';
          }
          break;
        default:
          dateRangeStr = '7 Hari Terakhir';
      }
      
      // Prepare report data
      const reportData: ReportData = {
        title: 'Laporan Penjualan',
        dateRange: dateRangeStr,
        stats: {
          totalRevenue: stats.totalRevenue,
          totalTransactions: stats.totalTransactions,
          paidTransactions: stats.paidTransactions,
          unpaidTransactions: stats.unpaidTransactions,
          partialTransactions: stats.partialTransactions
        },
        topProducts: topProducts.map(p => ({
          name: p.name,
          quantity: p.quantity,
          revenue: p.revenue
        })),
        topServices: topServices.map(s => ({
          name: s.name,
          quantity: s.quantity,
          revenue: s.revenue
        })),
        transactions: filteredTransactions.slice(0, 50).map(t => ({
          nomor_transaksi: t.nomor_transaksi,
          tanggal: new Date(t.tanggal).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          }),
          pelanggan: getCustomerName(t.customer_id),
          total: t.total_harga,
          status: t.status === 'lunas' ? 'Lunas' :
                  t.status === 'belum_dibayar' ? 'Belum Dibayar' :
                  t.status === 'kurang_bayar' ? 'Kurang Bayar' : t.status
        }))
      };
      
      // Generate and download PDF
      await generatePDFReport(reportData);
      toast.success('Laporan PDF berhasil diunduh');
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Gagal menghasilkan laporan PDF');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  // Handle edit transaction
  const handleEditTransaction = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setShowTransactionEditDialog(true);
  };


  // Handle mark as paid
  const handleMarkAsPaid = async (transaction: Transaction) => {
    if (!confirm(`Apakah Anda yakin ingin menandai transaksi ${transaction.nomor_transaksi} sebagai lunas?`)) {
      return;
    }

    try {
      // Calculate remaining amount
      const transactionPayments = payments.filter(p => p.transaction_id === transaction.id);
      const totalPaid = transactionPayments.reduce((sum, payment) => sum + payment.amount, 0);
      const remainingAmount = transaction.total_harga - totalPaid;

      // Add payment record for remaining amount
      if (remainingAmount > 0) {
        await syncDb.payments.add({
          id: crypto.randomUUID(),
          tenant_id: transaction.tenant_id,
          transaction_id: transaction.id,
          amount: remainingAmount,
          tanggal: new Date().toISOString(),
          server_seq: 0,
          updated_at: new Date().toISOString(),
          is_deleted: false
        });
      }

      // Update transaction status
      await syncDb.transactions.update(transaction.id, {
        total_dibayar: transaction.total_harga,
        status: 'lunas',
        updated_at: new Date().toISOString()
      });

      toast.success('Transaksi berhasil ditandai sebagai lunas');
      handleTransactionUpdate();
    } catch (error) {
      console.error('Error marking transaction as paid:', error);
      toast.error('Gagal menandai transaksi sebagai lunas');
    }
  };

  // Handle delete transaction
  const handleDeleteTransaction = (id: string, number: string) => {
    setDeleteDialog({
      isOpen: true,
      transactionId: id,
      transactionNumber: number
    });
  };

  // Confirm delete transaction
  const confirmDeleteTransaction = async () => {
    if (!deleteDialog.transactionId) return;
    
    setIsDeleting(true);
    try {
      // Delete transaction items first
      const transactionItemsToDelete = transactionItems.filter(
        item => item.transaction_id === deleteDialog.transactionId
      );
      
      // Mark all transaction items as deleted
      for (const item of transactionItemsToDelete) {
        await syncDb.transactionItems.update(item.id, {
          is_deleted: true,
          updated_at: new Date().toISOString()
        });
      }
      
      // Delete payments related to the transaction
      const paymentsToDelete = payments.filter(
        payment => payment.transaction_id === deleteDialog.transactionId
      );
      
      // Mark all payments as deleted
      for (const payment of paymentsToDelete) {
        await syncDb.payments.update(payment.id, {
          is_deleted: true,
          updated_at: new Date().toISOString()
        });
      }
      
      // Mark transaction as deleted
      await syncDb.transactions.update(deleteDialog.transactionId, {
        is_deleted: true,
        updated_at: new Date().toISOString()
      });
      
      toast.success('Transaksi berhasil dihapus');
      setDeleteDialog({
        isOpen: false,
        transactionId: null,
        transactionNumber: null
      });
      
      // Reload data to reflect changes
      loadData();
    } catch (error) {
      console.error('Error deleting transaction:', error);
      toast.error('Gagal menghapus transaksi');
    } finally {
      setIsDeleting(false);
    }
  };

  // Cancel delete
  const cancelDelete = () => {
    setDeleteDialog({
      isOpen: false,
      transactionId: null,
      transactionNumber: null
    });
  };

  // Helper function to load data
  const loadData = async () => {
    try {
      const [
        transactionsData,
        transactionItemsData,
        paymentsData,
        productsData,
        servicesData,
        customersData
      ] = await Promise.all([
        syncDb.transactions.filter((item: any) => item.is_deleted === false).toArray(),
        syncDb.transactionItems.filter((item: any) => item.is_deleted === false).toArray(),
        syncDb.payments.filter((item: any) => item.is_deleted === false).toArray(),
        syncDb.products.filter((item: any) => item.is_deleted === false).toArray(),
        syncDb.services.filter((item: any) => item.is_deleted === false).toArray(),
        syncDb.customers.filter((item: any) => item.is_deleted === false).toArray()
      ]);

      setTransactions(transactionsData);
      setTransactionItems(transactionItemsData);
      setPayments(paymentsData);
      setProducts(productsData);
      setServices(servicesData);
      setCustomers(customersData);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Gagal memuat data laporan');
    }
  };

  // Handle transaction update
  const handleTransactionUpdate = () => {
    // Reload data to reflect changes
    loadData();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Calculate filtered transactions first
  const filteredTransactions = getFilteredTransactions();
  
  // Then calculate other data based on filtered transactions
  const stats = calculateStats();
  const topProducts = getTopProducts();
  const topServices = getTopServices();
  const salesChartData = getSalesChartData();
  const topItemsForPieChart = getTopItemsForPieChart();

  return (
    <ResponsiveLayout>
      <div className="space-y-4 sm:space-y-6 main-content-container">
      <ResponsivePageHeader
        title="Laporan"
        description="Analisis penjualan dan transaksi"
        className="px-0.5"
        actions={
          <>
            <SyncStatus />
            <Button
              onClick={handleDownloadReport}
              className="responsive-button"
              disabled={isGeneratingPDF}
            >
              {isGeneratingPDF ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {isGeneratingPDF ? 'Menghasilkan...' : 'Unduh Laporan'}
              </span>
              <span className="sm:hidden">
                {isGeneratingPDF ? 'Meng...' : 'Unduh'}
              </span>
            </Button>
          </>
        }
      />

      {/* Date and Status Filters */}
      <ResponsiveCard>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="responsive-text">Filter</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-4">
            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <Select value={dateFilter} onValueChange={(value) => {
                setDateFilter(value);
                if (value === 'custom') {
                  setShowCustomDateFilter(true);
                } else {
                  setShowCustomDateFilter(false);
                }
              }}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Pilih periode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Hari Ini</SelectItem>
                  <SelectItem value="7days">7 Hari Terakhir</SelectItem>
                  <SelectItem value="30days">30 Hari Terakhir</SelectItem>
                  <SelectItem value="90days">90 Hari Terakhir</SelectItem>
                  <SelectItem value="custom">Tanggal Kustom</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {showCustomDateFilter && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                <Input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full sm:w-[130px]"
                />
                <span className="text-sm text-muted-foreground text-center sm:text-left">s/d</span>
                <Input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full sm:w-[130px]"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (customStartDate && customEndDate) {
                      // Force re-render by updating the date filter
                      setDateFilter('custom');
                    }
                  }}
                  className="w-full sm:w-auto"
                >
                  Terapkan
                </Button>
              </div>
            )}
            
            <div className="w-full sm:w-auto">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Filter status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="lunas">Lunas</SelectItem>
                  <SelectItem value="belum_dibayar">Belum Dibayar</SelectItem>
                  <SelectItem value="kurang_bayar">Kurang Bayar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </ResponsiveCard>

      {/* Stats Cards */}
      <ResponsiveGrid cols={2} gap="md">
        <ResponsiveCard padding="md">
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium responsive-text">Total Pendapatan</CardTitle>
            <DollarSign className="h-4 w-4 text-gray-500" />
          </div>
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-bold responsive-text">Rp {stats.totalRevenue.toLocaleString('id-ID')}</div>
            <p className="text-xs text-gray-600 responsive-text">
              Dari {stats.totalTransactions} transaksi
            </p>
          </div>
        </ResponsiveCard>
        
        <ResponsiveCard padding="md">
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium responsive-text">Transaksi Lunas</CardTitle>
            <TrendingUp className="h-4 w-4 text-gray-500" />
          </div>
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-bold responsive-text">{stats.paidTransactions}</div>
            <p className="text-xs text-gray-600 responsive-text">
              {stats.totalTransactions > 0
                ? `${Math.round((stats.paidTransactions / stats.totalTransactions) * 100)}% dari total`
                : 'Tidak ada transaksi'
              }
            </p>
          </div>
        </ResponsiveCard>
        
        <ResponsiveCard padding="md">
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium responsive-text">Produk Terlaris</CardTitle>
            <Package className="h-4 w-4 text-gray-500" />
          </div>
          <div className="space-y-1">
            <div className="text-base sm:text-xl font-bold responsive-text truncate">
              {topProducts.length > 0 ? topProducts[0].name : 'N/A'}
            </div>
            <p className="text-xs text-gray-600 responsive-text">
              {topProducts.length > 0
                ? `${topProducts[0].quantity} terjual`
                : 'Belum ada penjualan'
              }
            </p>
          </div>
        </ResponsiveCard>
        
        <ResponsiveCard padding="md">
          <div className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium responsive-text">Pelanggan</CardTitle>
            <Users className="h-4 w-4 text-gray-500" />
          </div>
          <div className="space-y-1">
            <div className="text-xl sm:text-2xl font-bold responsive-text">{customers.length}</div>
            <p className="text-xs text-gray-600 responsive-text">
              Total pelanggan terdaftar
            </p>
          </div>
        </ResponsiveCard>
      </ResponsiveGrid>

      {/* Report Sections */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 lg:gap-6">
        {/* Sales Chart Section */}
        <ResponsiveCard className="xl:col-span-2" padding="md">
          <CardHeader className="pb-3">
            <CardTitle className="responsive-text">Grafik Penjualan</CardTitle>
            <CardDescription className="responsive-text">
              Tren penjualan harian
            </CardDescription>
          </CardHeader>
          <CardContent>
            {salesChartData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground responsive-text">
                Tidak ada data penjualan dalam periode yang dipilih
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-64 sm:h-80 w-full overflow-x-auto">
                  <div className="flex flex-col h-full min-w-[300px]">
                    {/* Chart area */}
                    <div className="flex-1 relative">
                      {/* Grid lines */}
                      <div className="absolute inset-0 flex flex-col justify-between">
                        {Array.from({ length: 6 }, (_, i) => (
                          <div key={i} className="border-b border-gray-200 w-full"></div>
                        ))}
                      </div>
                      
                      {/* Y-axis labels */}
                      <div className="absolute left-0 top-0 bottom-0 w-8 sm:w-12 flex flex-col justify-between text-xs text-gray-500 pr-2">
                        {(() => {
                          const maxValue = Math.max(...salesChartData.map(d => d.total));
                          const steps = 5;
                          return Array.from({ length: steps + 1 }, (_, i) => {
                            const value = (maxValue / steps) * (steps - i);
                            return (
                              <div key={i} className="flex justify-end text-xs">
                                <span className="hidden sm:inline">Rp {(value / 1000).toFixed(0)}K</span>
                                <span className="sm:hidden">{(value / 1000).toFixed(0)}K</span>
                              </div>
                            );
                          });
                        })()}
                      </div>
                      
                      {/* Bars */}
                      <div className="absolute inset-0 flex items-end justify-between px-2 sm:px-8 sm:px-12 pb-6">
                        {salesChartData.map((item, index) => {
                          const maxValue = Math.max(...salesChartData.map(d => d.total));
                          const heightPercent = maxValue > 0 ? (item.total / maxValue) * 100 : 0;
                          const barHeight = Math.max((heightPercent / 100) * 100, 5); // Minimum 5% height
                          
                          return (
                            <div key={index} className="flex flex-col items-center justify-end flex-1 mx-0.5 sm:mx-1 relative group">
                              <div
                                className="w-full bg-blue-500 rounded-t-md transition-all duration-300 hover:bg-blue-600 cursor-pointer"
                                style={{ height: `${barHeight}%` }}
                              >
                                {/* Tooltip */}
                                <div className="absolute bottom-full mb-2 hidden group-hover:block bg-gray-800 text-white text-xs rounded py-1 px-2 whitespace-nowrap z-10">
                                  <div>{item.formattedDate}</div>
                                  <div>Rp {item.total.toLocaleString('id-ID')}</div>
                                  <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-800"></div>
                                </div>
                              </div>
                              
                              {/* X-axis labels */}
                              <div className="absolute bottom-0 left-0 right-0 flex justify-center text-xs text-gray-500 mt-1">
                                <div className="text-center truncate max-w-full">
                                  <span className="hidden sm:inline">{item.formattedDate}</span>
                                  <span className="sm:hidden">{item.formattedDate.split(' ')[0]}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </ResponsiveCard>
        
        {/* Products Section */}
        <ResponsiveCard padding="md">
          <CardHeader className="pb-3">
            <CardTitle className="responsive-text">Produk Terlaris</CardTitle>
            <CardDescription className="responsive-text">
              Berdasarkan jumlah terjual
            </CardDescription>
          </CardHeader>
          <CardContent>
            {topProducts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground responsive-text">
                Belum ada penjualan produk
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="responsive-text">Nama Produk</TableHead>
                      <TableHead className="responsive-text">Jumlah</TableHead>
                      <TableHead className="responsive-text">Pendapatan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topProducts.map((product, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium responsive-text truncate max-w-[120px] sm:max-w-none" title={product.name}>{product.name}</TableCell>
                        <TableCell className="responsive-text">{product.quantity}</TableCell>
                        <TableCell className="responsive-text">Rp {product.revenue.toLocaleString('id-ID')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </ResponsiveCard>
        
        {/* Services Section */}
        <ResponsiveCard padding="md">
          <CardHeader className="pb-3">
            <CardTitle className="responsive-text">Layanan Terlaris</CardTitle>
            <CardDescription className="responsive-text">
              Berdasarkan pendapatan
            </CardDescription>
          </CardHeader>
          <CardContent>
            {topServices.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground responsive-text">
                Belum ada penjualan layanan
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="responsive-text">Nama Layanan</TableHead>
                      <TableHead className="responsive-text">Jumlah</TableHead>
                      <TableHead className="responsive-text">Pendapatan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topServices.map((service, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium responsive-text truncate max-w-[120px] sm:max-w-none" title={service.name}>{service.name}</TableCell>
                        <TableCell className="responsive-text">{service.quantity}</TableCell>
                        <TableCell className="responsive-text">Rp {service.revenue.toLocaleString('id-ID')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </ResponsiveCard>
      </div>
      
      {/* Top Items Pie Chart Section */}
      <ResponsiveCard padding="md">
        <CardHeader className="pb-3">
          <CardTitle className="responsive-text">Produk & Layanan Terlaris</CardTitle>
          <CardDescription className="responsive-text">
            Berdasarkan total pendapatan
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topItemsForPieChart.length > 0 ? (
            <div className="flex flex-col lg:flex-row items-center justify-center gap-4 lg:gap-8">
              <div className="relative h-48 w-48 sm:h-64 sm:w-64 flex-shrink-0">
                {/* Pie Chart */}
                <div className="absolute inset-0 rounded-full overflow-hidden">
                  {topItemsForPieChart.map((item, index) => {
                    const total = topItemsForPieChart.reduce((sum, item) => sum + item.value, 0);
                    const percentage = (item.value / total) * 100;
                    const rotation = topItemsForPieChart.slice(0, index).reduce((sum, item) => {
                      return sum + (item.value / total) * 360;
                    }, 0);
                     
                    return (
                      <div
                        key={index}
                        className={`absolute inset-0 ${item.color}`}
                        style={{
                          clipPath: `polygon(50% 50%, ${50 + 50 * Math.cos((rotation - 90) * Math.PI / 180)}% ${50 + 50 * Math.sin((rotation - 90) * Math.PI / 180)}%, ${50 + 50 * Math.cos((rotation + percentage * 3.6 - 90) * Math.PI / 180)}% ${50 + 50 * Math.sin((rotation + percentage * 3.6 - 90) * Math.PI / 180)}%)`
                        }}
                      ></div>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2 max-w-full lg:max-w-xs">
                {topItemsForPieChart.map((item, index) => {
                  const total = topItemsForPieChart.reduce((sum, item) => sum + item.value, 0);
                  const percentage = ((item.value / total) * 100).toFixed(1);
                   
                  return (
                    <div key={index} className="flex flex-wrap items-center gap-1 sm:gap-2">
                      <div className={`w-3 h-3 sm:w-4 sm:h-4 rounded ${item.color} flex-shrink-0`}></div>
                      <span className="text-xs sm:text-sm font-medium truncate">{item.name}</span>
                      <Badge variant={item.type === 'product' ? 'default' : 'secondary'} className="text-xs flex-shrink-0">
                        {item.type === 'product' ? 'Produk' : 'Layanan'}
                      </Badge>
                      <span className="text-xs sm:text-sm text-muted-foreground">{percentage}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="h-48 sm:h-64 w-full flex items-center justify-center">
              <p className="text-muted-foreground responsive-text">Tidak ada data penjualan dalam periode yang dipilih</p>
            </div>
          )}
        </CardContent>
      </ResponsiveCard>
      
      {/* Transactions Section - Moved to bottom */}
      <ResponsiveCard>
        <CardHeader className="pb-3">
          <CardTitle className="responsive-text">Daftar Transaksi</CardTitle>
          <CardDescription className="responsive-text">
            Menampilkan {filteredTransactions.length} transaksi
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredTransactions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground responsive-text">
              Tidak ada transaksi dalam periode yang dipilih
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="responsive-text">Nomor</TableHead>
                    <TableHead className="responsive-text hidden sm:table-cell">Tanggal</TableHead>
                    <TableHead className="responsive-text">Pelanggan</TableHead>
                    <TableHead className="responsive-text">Total</TableHead>
                    <TableHead className="responsive-text">Status</TableHead>
                    <TableHead className="responsive-text text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.map((transaction) => (
                    <TableRow key={transaction.id}>
                      <TableCell className="font-medium responsive-text truncate max-w-[100px]" title={transaction.nomor_transaksi}>{transaction.nomor_transaksi}</TableCell>
                      <TableCell className="responsive-text hidden sm:table-cell">
                        {new Date(transaction.tanggal).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </TableCell>
                      <TableCell className="responsive-text truncate max-w-[120px]" title={getCustomerName(transaction.customer_id)}>{getCustomerName(transaction.customer_id)}</TableCell>
                      <TableCell className="responsive-text">Rp {transaction.total_harga.toLocaleString('id-ID')}</TableCell>
                      <TableCell>{getStatusBadge(transaction.status)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditTransaction(transaction)}
                            className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2"
                          >
                            <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                            <span className="hidden sm:inline ml-1">Edit</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteTransaction(transaction.id, transaction.nomor_transaksi)}
                            className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2"
                          >
                            <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                            <span className="hidden sm:inline ml-1">Hapus</span>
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
      </ResponsiveCard>

      {/* Transaction Edit Dialog */}
      {selectedTransaction && (
        <TransactionEditDialog
          transaction={selectedTransaction}
          items={getTransactionItems(selectedTransaction.id)}
          payments={payments.filter(p => p.transaction_id === selectedTransaction.id)}
          open={showTransactionEditDialog}
          onOpenChange={setShowTransactionEditDialog}
          onUpdate={handleTransactionUpdate}
        />
      )}

      {/* Delete Warning Dialog */}
      <DeleteWarningDialog
        isOpen={deleteDialog.isOpen}
        onClose={cancelDelete}
        onConfirm={confirmDeleteTransaction}
        title="Hapus Transaksi"
        description="Apakah Anda yakin ingin menghapus transaksi ini? Tindakan ini tidak dapat dibatalkan dan akan menghapus semua data terkait transaksi termasuk item dan pembayaran."
        itemName={deleteDialog.transactionNumber || ''}
        isDeleting={isDeleting}
      />
      </div>
    </ResponsiveLayout>
  );
}