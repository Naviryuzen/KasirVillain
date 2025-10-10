'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Modal, ModalContent, ModalHeader, ModalTitle } from '@/components/ui/modal';
import { Payment, Transaction, TransactionItem, Receipt } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';
import { Edit, CreditCard, Printer, Package, Wrench } from 'lucide-react';

interface TransactionEditDialogProps {
  transaction: Transaction | null;
  items: TransactionItem[];
  payments: Payment[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

export function TransactionEditDialog({
  transaction,
  items,
  payments,
  open,
  onOpenChange,
  onUpdate
}: TransactionEditDialogProps) {
  const [isEditingAmount, setIsEditingAmount] = useState(false);
  const [editedAmount, setEditedAmount] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [totalPaid, setTotalPaid] = useState(0);

  // Calculate total paid when payments change
  useEffect(() => {
    const total = payments.reduce((sum, payment) => sum + payment.amount, 0);
    setTotalPaid(total);
  }, [payments]);

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setIsEditingAmount(false);
      setEditedAmount('');
      setPaymentAmount('');
    }
  }, [open]);

  // Calculate remaining amount
  const getRemainingAmount = () => {
    if (!transaction) return 0;
    return transaction.total_harga - (isEditingAmount ? parseFloat(editedAmount) || 0 : totalPaid);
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

  // Handle edit transaction amount
  const handleEditAmount = () => {
    if (!transaction) return;
    setEditedAmount(transaction.total_harga.toString());
    setIsEditingAmount(true);
  };

  // Handle save edited amount
  const handleSaveAmount = async () => {
    if (!transaction || !editedAmount) return;

    const newAmount = parseFloat(editedAmount);
    if (isNaN(newAmount) || newAmount < 0) {
      toast.error('Masukkan jumlah yang valid');
      return;
    }

    try {
      // Update transaction status based on new amount
      let newStatus: 'belum_dibayar' | 'kurang_bayar' | 'lunas';
      
      if (newAmount === 0) {
        newStatus = 'belum_dibayar';
      } else if (newAmount < transaction.total_harga) {
        newStatus = 'kurang_bayar';
      } else {
        newStatus = 'lunas';
      }

      await syncDb.transactions.update(transaction.id, {
        total_dibayar: newAmount,
        status: newStatus,
        updated_at: new Date().toISOString()
      });

      // Add payment record if amount increased
      if (newAmount > totalPaid) {
        await syncDb.payments.add({
          id: crypto.randomUUID(),
          tenant_id: transaction.tenant_id,
          transaction_id: transaction.id,
          amount: newAmount - totalPaid,
          tanggal: new Date().toISOString(),
          server_seq: 0,
          updated_at: new Date().toISOString(),
          is_deleted: false
        });
      }

      setIsEditingAmount(false);
      toast.success('Total dibayar berhasil diperbarui');
      onUpdate();
    } catch (error) {
      console.error('Error updating transaction amount:', error);
      toast.error('Gagal memperbarui total dibayar');
    }
  };

  // Handle process payment
  const handleProcessPayment = async () => {
    if (!transaction || !paymentAmount) return;

    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Masukkan jumlah pembayaran yang valid');
      return;
    }

    setIsProcessingPayment(true);

    try {
      const newTotalPaid = totalPaid + amount;
      
      // Add payment record
      await syncDb.payments.add({
        id: crypto.randomUUID(),
        tenant_id: transaction.tenant_id,
        transaction_id: transaction.id,
        amount: amount,
        tanggal: new Date().toISOString(),
        server_seq: 0,
        updated_at: new Date().toISOString(),
        is_deleted: false
      });

      // Update transaction status
      let newStatus: 'belum_dibayar' | 'kurang_bayar' | 'lunas';
      
      if (newTotalPaid === 0) {
        newStatus = 'belum_dibayar';
      } else if (newTotalPaid < transaction.total_harga) {
        newStatus = 'kurang_bayar';
      } else {
        newStatus = 'lunas';
      }

      await syncDb.transactions.update(transaction.id, {
        total_dibayar: newTotalPaid,
        status: newStatus,
        updated_at: new Date().toISOString()
      });

      setPaymentAmount('');
      setIsProcessingPayment(false);
      toast.success('Pembayaran berhasil diproses');
      onUpdate();
    } catch (error) {
      console.error('Error processing payment:', error);
      toast.error('Gagal memproses pembayaran');
      setIsProcessingPayment(false);
    }
  };

  // Handle print receipt
  const handlePrintReceipt = () => {
    if (!transaction) return;

    // Create receipt data
    const receiptData: Receipt = {
      header: 'BENGKEL KAMI',
      nomor_transaksi: transaction.nomor_transaksi,
      tanggal: new Date(transaction.tanggal).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }),
      nama_pelanggan: '', // Would need customer data
      items: items.map(item => ({
        nama: item.nama,
        quantity: item.quantity,
        harga: item.harga,
        subtotal: item.subtotal
      })),
      total_harga: transaction.total_harga,
      total_dibayar: totalPaid,
      kembalian: totalPaid > transaction.total_harga ? totalPaid - transaction.total_harga : 0,
      status: transaction.status,
      footer: 'Terima kasih atas kunjungan Anda'
    };

    // In a real implementation, this would send the receipt to a printer
    console.log('Printing receipt:', receiptData);
    toast.success('Struk sedang dicetak');
  };

  if (!transaction) return null;

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent size="xl" className="max-h-[90vh] overflow-y-auto">
        <ModalHeader className="flex flex-row items-center justify-between">
          <ModalTitle>Edit Transaksi</ModalTitle>
          {getStatusBadge(transaction.status)}
        </ModalHeader>
        
        <div className="space-y-6">
          {/* Transaction Info */}
          <Card>
            <CardHeader className="pt-6 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Informasi Transaksi</CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handlePrintReceipt}
                  >
                    <Printer className="h-4 w-4 mr-1" />
                    Cetak
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleEditAmount}
                  >
                    <Edit className="h-4 w-4 mr-1" />
                    Edit Total Dibayar
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm font-medium">Nomor Transaksi:</span>
                <span className="text-sm">{transaction.nomor_transaksi}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Tanggal:</span>
                <span className="text-sm">
                  {new Date(transaction.tanggal).toLocaleDateString('id-ID', { 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Total Harga:</span>
                <span className="text-sm font-bold">
                  Rp {transaction.total_harga.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Total Dibayar:</span>
                <span className="text-sm font-bold">
                  {isEditingAmount ? (
                    <div className="flex gap-2 items-center">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editedAmount}
                        onChange={(e) => setEditedAmount(e.target.value)}
                        className="w-32"
                      />
                      <Button size="sm" onClick={handleSaveAmount}>Simpan</Button>
                      <Button size="sm" variant="outline" onClick={() => setIsEditingAmount(false)}>Batal</Button>
                    </div>
                  ) : (
                    `Rp ${totalPaid.toLocaleString('id-ID')}`
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Sisa Pembayaran:</span>
                <span className={`text-sm font-bold ${getRemainingAmount() > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  Rp {Math.abs(getRemainingAmount()).toLocaleString('id-ID')}
                </span>
              </div>
              {totalPaid > transaction.total_harga && (
                <div className="flex justify-between">
                  <span className="text-sm font-medium">Kembalian:</span>
                  <span className="text-sm font-bold text-green-600">
                    Rp {(totalPaid - transaction.total_harga).toLocaleString('id-ID')}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Transaction Items */}
          <Card>
            <CardHeader className="pt-6 pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Package className="h-5 w-5" />
                Item Pembelian
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        {item.type === 'product' ? (
                          <Package className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Wrench className="h-4 w-4 text-muted-foreground" />
                        )}
                        <div className="font-medium">{item.nama}</div>
                      </div>
                      <div className="text-sm text-gray-500 ml-6">
                        {item.quantity} x Rp {item.harga.toLocaleString('id-ID')}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium">
                        Rp {item.subtotal.toLocaleString('id-ID')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Payment History */}
          <Card>
            <CardHeader className="pt-6 pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="h-5 w-5" />
                Riwayat Pembayaran
              </CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  Belum ada pembayaran
                </div>
              ) : (
                <div className="space-y-2">
                  {payments.map((payment) => (
                    <div key={payment.id} className="flex justify-between">
                      <div className="flex-1">
                        <div className="font-medium">Pembayaran</div>
                        <div className="text-sm text-gray-500">
                          {new Date(payment.tanggal).toLocaleDateString('id-ID', { 
                            day: 'numeric', 
                            month: 'long', 
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium">
                          Rp {payment.amount.toLocaleString('id-ID')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Process Payment */}
          {transaction.status !== 'lunas' && (
            <Card>
              <CardHeader className="pt-6 pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CreditCard className="h-5 w-5" />
                  Proses Pembayaran
                </CardTitle>
                <CardDescription className="mt-1">
                  Sisa pembayaran: Rp {getRemainingAmount().toLocaleString('id-ID')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="paymentAmount">Jumlah Pembayaran</Label>
                  <Input
                    id="paymentAmount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="0"
                  />
                </div>
                
                {paymentAmount && parseFloat(paymentAmount) > 0 && (
                  <div className="space-y-2">
                    {parseFloat(paymentAmount) < getRemainingAmount() && (
                      <div className="text-sm text-yellow-600">
                        Kurang bayar: Rp {(getRemainingAmount() - parseFloat(paymentAmount)).toLocaleString('id-ID')}
                      </div>
                    )}
                    {parseFloat(paymentAmount) >= getRemainingAmount() && (
                      <div className="text-sm text-green-600">
                        Kembalian: Rp {(parseFloat(paymentAmount) - getRemainingAmount()).toLocaleString('id-ID')}
                      </div>
                    )}
                  </div>
                )}
                
                <Button 
                  onClick={handleProcessPayment} 
                  disabled={!paymentAmount || parseFloat(paymentAmount) <= 0 || isProcessingPayment}
                  className="w-full"
                >
                  {isProcessingPayment ? 'Memproses...' : 'Proses Pembayaran'}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </ModalContent>
    </Modal>
  );
}