'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Customer } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';

interface CustomerFormProps {
  customer?: Customer;
  onSave: (customer: Customer) => void;
  onCancel: () => void;
}

export function CustomerForm({ customer, onSave, onCancel }: CustomerFormProps) {
  const [formData, setFormData] = useState<Partial<Customer>>({
    nama: '',
    no_kendaraan: '',
    no_hp: '',
    alamat: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (customer) {
      setFormData(customer);
    }
  }, [customer]);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    // Validate required fields
    if (!formData.nama?.trim()) {
      toast.error('Nama pelanggan harus diisi');
      return;
    }

    setIsSaving(true);

    try {
      const customerData: Customer = {
        id: customer?.id || crypto.randomUUID(),
        tenant_id: '', // Will be set after authentication
        nama: formData.nama!,
        no_kendaraan: formData.no_kendaraan || '',
        no_hp: formData.no_hp || '',
        alamat: formData.alamat || '',
        updated_at: new Date().toISOString(),
        is_deleted: false
      };

      if (customer?.id) {
        // Update existing customer
        await syncDb.customers.update(customer.id, { ...customerData, updated_at: new Date().toISOString() });
        toast.success('Pelanggan berhasil diperbarui');
      } else {
        // Add new customer
        await syncDb.customers.add(customerData);
        toast.success('Pelanggan berhasil ditambahkan');
      }

      onSave(customerData);
    } catch (error) {
      console.error('Error saving customer:', error);
      toast.error('Gagal menyimpan pelanggan');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
        {/* Basic Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Informasi Dasar</h3>
          
          <div className="space-y-2">
            <Label htmlFor="nama">Nama Pelanggan *</Label>
            <Input
              id="nama"
              value={formData.nama || ''}
              onChange={(e) => handleInputChange('nama', e.target.value)}
              placeholder="Masukkan nama pelanggan"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="no_kendaraan">Nomor Kendaraan</Label>
              <Input
                id="no_kendaraan"
                value={formData.no_kendaraan || ''}
                onChange={(e) => handleInputChange('no_kendaraan', e.target.value)}
                placeholder="Contoh: B 1234 CD"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="no_hp">Nomor HP</Label>
              <Input
                id="no_hp"
                value={formData.no_hp || ''}
                onChange={(e) => handleInputChange('no_hp', e.target.value)}
                placeholder="Contoh: 0812-3456-7890"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="alamat">Alamat</Label>
            <Textarea
              id="alamat"
              value={formData.alamat || ''}
              onChange={(e) => handleInputChange('alamat', e.target.value)}
              placeholder="Masukkan alamat pelanggan"
              rows={3}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={onCancel} disabled={isSaving}>
            Batal
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Menyimpan...' : (customer ? 'Perbarui' : 'Simpan')}
          </Button>
        </div>
    </div>
  );
}