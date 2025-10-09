'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Service } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';

interface ServiceFormProps {
  service?: Service;
  onSave: (service: Service) => void;
  onCancel: () => void;
}

export function ServiceForm({ service, onSave, onCancel }: ServiceFormProps) {
  const [formData, setFormData] = useState<Partial<Service>>({
    nama: '',
    harga_beli: 0,
    harga_jual: 0,
    keterangan: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (service) {
      setFormData(service);
    }
  }, [service]);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    // Validate required fields
    if (!formData.nama?.trim()) {
      toast.error('Nama layanan harus diisi');
      return;
    }

    if (!formData.harga_beli || formData.harga_beli <= 0) {
      toast.error('Harga beli harus lebih dari 0');
      return;
    }

    if (!formData.harga_jual || formData.harga_jual <= 0) {
      toast.error('Harga jual harus lebih dari 0');
      return;
    }

    setIsSaving(true);

    try {
      const serviceData: Service = {
        id: service?.id || crypto.randomUUID(),
        tenant_id: '', // Will be set after authentication
        nama: formData.nama!,
        harga_beli: formData.harga_beli!,
        harga_jual: formData.harga_jual!,
        keterangan: formData.keterangan || '',
        updated_at: new Date().toISOString(),
        is_deleted: false
      };

      if (service?.id) {
        // Update existing service
        await syncDb.services.update(service.id, { ...serviceData, updated_at: new Date().toISOString() });
        toast.success('Layanan berhasil diperbarui');
      } else {
        // Add new service
        await syncDb.services.add(serviceData);
        toast.success('Layanan berhasil ditambahkan');
      }

      onSave(serviceData);
    } catch (error) {
      console.error('Error saving service:', error);
      toast.error('Gagal menyimpan layanan');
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
            <Label htmlFor="nama">Nama Layanan *</Label>
            <Input
              id="nama"
              value={formData.nama || ''}
              onChange={(e) => handleInputChange('nama', e.target.value)}
              placeholder="Masukkan nama layanan"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="keterangan">Keterangan</Label>
            <Textarea
              id="keterangan"
              value={formData.keterangan || ''}
              onChange={(e) => handleInputChange('keterangan', e.target.value)}
              placeholder="Masukkan keterangan layanan"
              rows={3}
            />
          </div>
        </div>

        <Separator />

        {/* Pricing */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Harga</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="harga_beli">Harga Beli (Rp) *</Label>
              <Input
                id="harga_beli"
                type="number"
                min="0"
                value={formData.harga_beli || ''}
                onChange={(e) => handleInputChange('harga_beli', parseInt(e.target.value) || 0)}
                placeholder="0"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="harga_jual">Harga Jual (Rp) *</Label>
              <Input
                id="harga_jual"
                type="number"
                min="0"
                value={formData.harga_jual || ''}
                onChange={(e) => handleInputChange('harga_jual', parseInt(e.target.value) || 0)}
                placeholder="0"
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={onCancel} disabled={isSaving}>
            Batal
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Menyimpan...' : (service ? 'Perbarui' : 'Simpan')}
          </Button>
        </div>
    </div>
  );
}