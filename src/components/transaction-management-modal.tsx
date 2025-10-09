'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Payment, Transaction, TransactionItem, Receipt } from '@/types';
import { db } from '@/lib/db/dexie';
import { toast } from 'sonner';
import { Search, Edit, Printer, CreditCard, Calendar, User, Package, Wrench } from 'lucide-react';

interface TransactionManagementModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TransactionManagementModal({
  open,
  onOpenChange
}: TransactionManagementModalProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionItems, setTransactionItems] = useState<TransactionItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedAmount, setEditedAmount] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Load data when modal opens
  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open]);

  // Filter transactions based on search and status
  const filteredTransactions = transactions.filter(transaction => {
    const matchesSearch = searchQuery === '' || 
      transaction.nomor_transaksi.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || transaction.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  // Load all necessary data
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [
        transactionsData,
        transactionItemsData,
        paymentsData,
        productsData,
        servicesData,
        customersData
      ] = await Promise.all([
        db.transactions.filter(item => item.is_deleted === false).toArray(),
        db.transactionItems.filter(item => item.is_deleted === false).toArray(),
        db.payments.filter(item => item.is_deleted === false).toArray(),
        db.products.filter(item => item.is_deleted === false).toArray(),
        db.services.filter(item => item.is_deleted === false).toArray(),
        db.customers.filter(item => item.is_deleted === false).toArray()
      ]);

      setTransactions(transactionsData.sort((a, b) => 
        new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()
      ));
      setTransactionItems(transactionItemsData);
      setPayments(paymentsData);
      setProducts(productsData);
      setServices(servicesData);
      setCustomers(customersData);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Gagal memuat data transaksi');
    } finally {
      setIsLoading(false);
    }
  };

  // Get transaction items by transaction ID
  const getTransactionItems = (transactionId: string) => {
    return transactionItems.filter(item => item.transaction_id === transactionId);
  };

  // Get payments by transaction ID
  const getTransactionPayments = (transactionId: string) => {
    return payments.filter(payment => payment.transaction_id === transactionId);
  };

  // Get customer name by ID
  const getCustomerName = (customerId?: string) => {
    if (!customerId) return 'Pelanggan Umum';
    const customer = customers.find(c => c.id === customerId);
    return customer?.nama || 'Pelanggan Tidak Diketahui';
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

  // Handle view transaction details
  const handleViewTransaction = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setIsEditing(false);
    setEditedAmount('');
  };

  // Handle edit transaction amount
  const handleEditAmount = () => {
    if (!selectedTransaction) return;
    setEditedAmount(selectedTransaction.total_harga.toString());
    setIsEditing(true);
  };

  // Handle save edited amount
  const handleSaveAmount = async () => {
    if (!selectedTransaction || !editedAmount) return;

    const newAmount = parseFloat(editedAmount);
    if (isNaN(newAmount) || newAmount <= 0) {
      toast.error('Masukkan jumlah yang valid');
      return;
    }

    try {
      await db.transactions.update(selectedTransaction.id, {
        total_harga: newAmount,
        updated_at: new Date().toISOString()
      });

      // Update selected transaction
      setSelectedTransaction({
        ...selectedTransaction,
        total_harga: newAmount
      });

      // Reload transactions
      await loadData();

      setIsEditing(false);
      toast.success('Jumlah transaksi berhasil diperbarui');
    } catch (error) {
      console.error('Error updating transaction amount:', error);
      toast.error('Gagal memperbarui jumlah transaksi');
    }
  };

  // Handle process payment
  const handleProcessPayment = async () => {
    if (!selectedTransaction || !editedAmount) return;

    const paymentAmount = parseFloat(editedAmount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      toast.error('Masukkan jumlah pembayaran yang valid');
      return;
    }

    setIsProcessingPayment(true);

    try {
      const transactionPayments = getTransactionPayments(selectedTransaction.id);
      const totalPaid = transactionPayments.reduce((sum, payment) => sum + payment.amount, 0);
      const newTotalPaid = totalPaid + paymentAmount;
      
      // Add payment record
      await db.payments.add({
        id: crypto.randomUUID(),
        tenant_id: selectedTransaction.tenant_id,
        transaction_id: selectedTransaction.id,
        amount: paymentAmount,
        tanggal: new Date().toISOString(),
        server_seq: 0,
        updated_at: new Date().toISOString(),
        is_deleted: false
      });

      // Update transaction status
      let newStatus: 'belum_dibayar' | 'kurang_bayar' | 'lunas';
      
      if (newTotalPaid === 0) {
        newStatus = 'belum_dibayar';
      } else if (newTotalPaid < selectedTransaction.total_harga) {
        newStatus = 'kurang_bayar';
      } else {
        newStatus = 'lunas';
      }

      await db.transactions.update(selectedTransaction.id, {
        total_dibayar: newTotalPaid,
        status: newStatus,
        updated_at: new Date().toISOString()
      });

      // Update selected transaction
      setSelectedTransaction({
        ...selectedTransaction,
        total_dibayar: newTotalPaid,
        status: newStatus
      });

      // Reload data
      await loadData();

      setEditedAmount('');
      toast.success('Pembayaran berhasil diproses');
    } catch (error) {
      console.error('Error processing payment:', error);
      toast.error('Gagal memproses pembayaran');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Handle print receipt
  const handlePrintReceipt = () => {
    if (!selectedTransaction) return;

    // Create receipt data
    const items = getTransactionItems(selectedTransaction.id);
    const transactionPayments = getTransactionPayments(selectedTransaction.id);
    const totalPaid = transactionPayments.reduce((sum, payment) => sum + payment.amount, 0);
    const change = totalPaid > selectedTransaction.total_harga ? totalPaid - selectedTransaction.total_harga : 0;

    const receiptData: Receipt = {
      header: 'BENGKEL KAMI',
      nomor_transaksi: selectedTransaction.nomor_transaksi,
      tanggal: new Date(selectedTransaction.tanggal).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }),
      nama_pelanggan: getCustomerName(selectedTransaction.customer_id),
      items: items.map(item => ({
        nama: item.nama,
        quantity: item.quantity,
        harga: item.harga,
        subtotal: item.subtotal
      })),
      total_harga: selectedTransaction.total_harga,
      total_dibayar: totalPaid,
      kembalian: change,
      status: selectedTransaction.status,
      footer: 'Terima kasih atas kunjungan Anda'
    };

    // In a real implementation, this would send the receipt to a printer
    console.log('Printing receipt:', receiptData);
    toast.success('Struk sedang dicetak');
  };

  // Calculate remaining amount
  const getRemainingAmount = () => {
    if (!selectedTransaction) return 0;
    const transactionPayments = getTransactionPayments(selectedTransaction.id);
    const totalPaid = transactionPayments.reduce((sum, payment) => sum + payment.amount, 0);
    return selectedTransaction.total_harga - totalPaid;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Manajemen Transaksi</DialogTitle>
        </DialogHeader>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Transaction List */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Daftar Transaksi</CardTitle>
                <CardDescription>
                  Pilih transaksi untuk melihat detail
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Search and Filter */}
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Cari nomor transaksi..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[180px]">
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

                {/* Transaction List */}
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {isLoading ? (
                    <div className="flex justify-center py-4">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                    </div>
                  ) : filteredTransactions.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">
                      Tidak ada transaksi yang ditemukan
                    </div>
                  ) : (
                    filteredTransactions.map((transaction) => (
                      <div
                        key={transaction.id}
                        className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                          selectedTransaction?.id === transaction.id
                            ? 'border-primary bg-primary/5'
                            : 'hover:bg-gray-50'
                        }`}
                        onClick={() => handleViewTransaction(transaction)}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium">{transaction.nomor_transaksi}</div>
                            <div className="text-sm text-gray-500 flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(transaction.tanggal).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}
                            </div>
                            <div className="text-sm text-gray-500 flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {getCustomerName(transaction.customer_id)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-medium">
                              Rp {transaction.total_harga.toLocaleString('id-ID')}
                            </div>
                            {getStatusBadge(transaction.status)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Transaction Details */}
          <div className="space-y-4">
            {selectedTransaction ? (
              <>
                <Card>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>Detail Transaksi</CardTitle>
                        <CardDescription>
                          {selectedTransaction.nomor_transaksi}
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handlePrintReceipt}
                        >
                          <Printer className="h-4 w-4 mr-1" />
                          Cetak
                        </Button>
                        {selectedTransaction.status !== 'lunas' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleEditAmount}
                          >
                            <Edit className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Transaction Info */}
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">Tanggal:</span>
                        <span className="text-sm">
                          {new Date(selectedTransaction.tanggal).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">Pelanggan:</span>
                        <span className="text-sm">{getCustomerName(selectedTransaction.customer_id)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">Total Harga:</span>
                        <span className="text-sm font-bold">
                          Rp {selectedTransaction.total_harga.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">Status:</span>
                        {getStatusBadge(selectedTransaction.status)}
                      </div>
                    </div>

                    <Separator />

                    {/* Transaction Items */}
                    <div className="space-y-2">
                      <h4 className="font-medium">Item Pembelian</h4>
                      <div className="space-y-2">
                        {getTransactionItems(selectedTransaction.id).map((item) => (
                          <div key={item.id} className="flex justify-between">
                            <div className="flex items-center gap-2">
                              {item.type === 'product' ? (
                                <Package className="h-4 w-4 text-gray-500" />
                              ) : (
                                <Wrench className="h-4 w-4 text-gray-500" />
                              )}
                              <div>
                                <div className="font-medium text-sm">{item.nama}</div>
                                <div className="text-xs text-gray-500">
                                  {item.quantity} x Rp {item.harga.toLocaleString('id-ID')}
                                </div>
                              </div>
                            </div>
                            <div className="text-sm font-medium">
                              Rp {item.subtotal.toLocaleString('id-ID')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Separator />

                    {/* Payment History */}
                    <div className="space-y-2">
                      <h4 className="font-medium">Riwayat Pembayaran</h4>
                      <div className="space-y-2">
                        {getTransactionPayments(selectedTransaction.id).length === 0 ? (
                          <div className="text-sm text-gray-500">Belum ada pembayaran</div>
                        ) : (
                          getTransactionPayments(selectedTransaction.id).map((payment) => (
                            <div key={payment.id} className="flex justify-between">
                              <div>
                                <div className="font-medium text-sm">Pembayaran</div>
                                <div className="text-xs text-gray-500">
                                  {new Date(payment.tanggal).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </div>
                              </div>
                              <div className="text-sm font-medium">
                                Rp {payment.amount.toLocaleString('id-ID')}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Edit Amount Section */}
                    {isEditing && (
                      <>
                        <Separator />
                        <div className="space-y-2">
                          <h4 className="font-medium">Edit Jumlah</h4>
                          <div className="flex gap-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={editedAmount}
                              onChange={(e) => setEditedAmount(e.target.value)}
                              placeholder="0"
                            />
                            <Button onClick={handleSaveAmount}>Simpan</Button>
                            <Button variant="outline" onClick={() => setIsEditing(false)}>
                              Batal
                            </Button>
                          </div>
                        </div>
                      </>
                    )}

                    {/* Payment Section */}
                    {selectedTransaction.status !== 'lunas' && !isEditing && (
                      <>
                        <Separator />
                        <div className="space-y-2">
                          <h4 className="font-medium">Proses Pembayaran</h4>
                          <div className="text-sm text-gray-500">
                            Sisa pembayaran: Rp {getRemainingAmount().toLocaleString('id-ID')}
                          </div>
                          <div className="flex gap-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={editedAmount}
                              onChange={(e) => setEditedAmount(e.target.value)}
                              placeholder="Jumlah pembayaran"
                            />
                            <Button
                              onClick={handleProcessPayment}
                              disabled={!editedAmount || parseFloat(editedAmount) <= 0 || isProcessingPayment}
                            >
                              {isProcessingPayment ? 'Memproses...' : 'Bayar'}
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </>
            ) : (
              <Card>
                <CardContent className="flex items-center justify-center h-64">
                  <div className="text-center text-muted-foreground">
                    <p>Pilih transaksi untuk melihat detail</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}