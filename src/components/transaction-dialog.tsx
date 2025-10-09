'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Payment, Transaction, TransactionItem } from '@/types';
import { db } from '@/lib/db/dexie';
import { toast } from 'sonner';
import { Eye, CreditCard } from 'lucide-react';

interface TransactionDialogProps {
  transaction: Transaction | null;
  items: TransactionItem[];
  payments: Payment[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

export function TransactionDialog({
  transaction,
  items,
  payments,
  open,
  onOpenChange,
  onUpdate
}: TransactionDialogProps) {
  const [paymentAmount, setPaymentAmount] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Calculate transaction totals
  const totalPaid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const remainingAmount = transaction ? transaction.total_harga - totalPaid : 0;
  const isPaid = remainingAmount <= 0;
  const change = isPaid ? Math.abs(remainingAmount) : 0;

  // Reset payment amount when dialog opens
  useEffect(() => {
    if (open) {
      setPaymentAmount('');
    }
  }, [open]);

  // Handle payment processing
  const handleProcessPayment = async () => {
    if (!transaction || !paymentAmount || parseFloat(paymentAmount) <= 0) {
      toast.error('Masukkan jumlah pembayaran yang valid');
      return;
    }

    setIsProcessingPayment(true);

    try {
      const amount = parseFloat(paymentAmount);
      
      // Add payment record
      await db.payments.add({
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
      const newTotalPaid = totalPaid + amount;
      let newStatus: 'belum_dibayar' | 'kurang_bayar' | 'lunas';
      
      if (newTotalPaid === 0) {
        newStatus = 'belum_dibayar';
      } else if (newTotalPaid < transaction.total_harga) {
        newStatus = 'kurang_bayar';
      } else {
        newStatus = 'lunas';
      }

      await db.transactions.update(transaction.id, {
        total_dibayar: newTotalPaid,
        status: newStatus,
        updated_at: new Date().toISOString()
      });

      toast.success('Pembayaran berhasil diproses');
      onUpdate();
      onOpenChange(false);
    } catch (error) {
      console.error('Error processing payment:', error);
      toast.error('Gagal memproses pembayaran');
    } finally {
      setIsProcessingPayment(false);
    }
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

  if (!transaction) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detail Transaksi</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Transaction Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Informasi Transaksi</span>
                {getStatusBadge(transaction.status)}
              </CardTitle>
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
                <span className="text-sm font-bold">Rp {transaction.total_harga.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Total Dibayar:</span>
                <span className="text-sm font-bold">Rp {totalPaid.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Sisa Pembayaran:</span>
                <span className={`text-sm font-bold ${remainingAmount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  Rp {Math.abs(remainingAmount).toLocaleString('id-ID')}
                </span>
              </div>
              {change > 0 && (
                <div className="flex justify-between">
                  <span className="text-sm font-medium">Kembalian:</span>
                  <span className="text-sm font-bold text-green-600">
                    Rp {change.toLocaleString('id-ID')}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Transaction Items */}
          <Card>
            <CardHeader>
              <CardTitle>Item Pembelian</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <div className="flex-1">
                      <div className="font-medium">{item.nama}</div>
                      <div className="text-sm text-gray-500">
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
            <CardHeader>
              <CardTitle>Riwayat Pembayaran</CardTitle>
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
          {!isPaid && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  Proses Pembayaran
                </CardTitle>
                <CardDescription>
                  Sisa pembayaran: Rp {remainingAmount.toLocaleString('id-ID')}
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
                    {parseFloat(paymentAmount) < remainingAmount && (
                      <div className="text-sm text-yellow-600">
                        Kurang bayar: Rp {(remainingAmount - parseFloat(paymentAmount)).toLocaleString('id-ID')}
                      </div>
                    )}
                    {parseFloat(paymentAmount) >= remainingAmount && (
                      <div className="text-sm text-green-600">
                        Kembalian: Rp {(parseFloat(paymentAmount) - remainingAmount).toLocaleString('id-ID')}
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
      </DialogContent>
    </Dialog>
  );
}