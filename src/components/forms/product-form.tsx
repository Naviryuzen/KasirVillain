'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ImageUpload } from '@/components/image/image-upload';
import { ImagePreviewDialog } from '@/components/image/image-preview-dialog';
import { Product } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';
import { X, Camera, Plus } from 'lucide-react';
import { BarcodeInputScanner } from '@/components/barcode/barcode-input-scanner';
import { generateTagsFromProductName } from '@/lib/tags/tag-generator';

interface ProductFormProps {
  product?: Product;
  onSave: (product: Product) => void;
  onCancel: () => void;
}

export function ProductForm({ product, onSave, onCancel }: ProductFormProps) {
  const [formData, setFormData] = useState<Partial<Product>>({
    nama: '',
    barcode: '',
    harga_beli: 0,
    harga_jual: 0,
    supplier: '',
    stok: 0,
    stok_minimum: null,
    stok_kritis: null,
    tags: [],
    gambar_url: undefined,
    deskripsi: '',
  });
  const [tagInput, setTagInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);
  const [autoTags, setAutoTags] = useState<string[]>([]);

  useEffect(() => {
    if (product) {
      setFormData(product);
      // Generate auto tags for existing product
      const tags = product.tags || [];
      const newAutoTags = generateTagsFromProductName(product.nama, tags);
      setAutoTags(newAutoTags);
    }
  }, [product]);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => {
      const updatedData = { ...prev, [field]: value };
      
      // Auto-generate tags when product name changes
      if (field === 'nama') {
        const currentTags = prev.tags || [];
        const hasManualTags =
          currentTags.length > 0 &&
          currentTags.some(tag => !autoTags.includes(tag));
        const newAutoTags = generateTagsFromProductName(
          value,
          hasManualTags ? currentTags : [],
        );
        setAutoTags(newAutoTags);
        
        // If no manual tags are set, keep tags in sync with auto tags
        if (!hasManualTags) {
          updatedData.tags = newAutoTags;
        }
      }
      
      return updatedData;
    });
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags?.includes(tagInput.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...(prev.tags || []), tagInput.trim()]
      }));
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags?.filter(t => t !== tag) || []
    }));
  };

  const handleSave = async () => {
    // Validate required fields
    if (!formData.nama?.trim()) {
      toast.error('Nama produk harus diisi');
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
      // Always regenerate auto tags based on current product name
      const currentAutoTags = generateTagsFromProductName(formData.nama || '');
      
      // Use existing tags if they exist and are not empty, otherwise use auto tags
      const tags = formData.tags && formData.tags.length > 0
        ? formData.tags
        : currentAutoTags;
      
      const productData: Product = {
        id: product?.id || crypto.randomUUID(),
        tenant_id: '', // Will be set after authentication
        nama: formData.nama!,
        barcode: formData.barcode || '',
        harga_beli: formData.harga_beli!,
        harga_jual: formData.harga_jual!,
        supplier: formData.supplier || '',
        stok: formData.stok || 0,
        stok_minimum: formData.stok_minimum,
        stok_kritis: formData.stok_kritis,
        tags: tags,
        gambar_url: formData.gambar_url || undefined,
        deskripsi: formData.deskripsi || '',
        updated_at: new Date().toISOString(),
        is_deleted: false
      };

      if (product?.id) {
        // Update existing product
        await syncDb.products.update(product.id, { ...productData, updated_at: new Date().toISOString() });
        toast.success('Produk berhasil diperbarui');
      } else {
        // Add new product
        await syncDb.products.add(productData);
        toast.success('Produk berhasil ditambahkan');
      }

      onSave(productData);
    } catch (error) {
      console.error('Error saving product:', error);
      toast.error('Gagal menyimpan produk');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
        {/* Product Image */}
        <div className="space-y-2">
          <Label htmlFor="gambar">Gambar Produk</Label>
          <ImageUpload
            value={formData.gambar_url}
            onChange={(url) => handleInputChange('gambar_url', url)}
            productId={product?.id || (formData.id as string)}
            compressionOptions={{
              maxWidth: 800,
              maxHeight: 800,
              quality: 0.8,
              format: 'jpeg'
            }}
          />
          {formData.gambar_url && (
            <div className="mt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewImage({ url: formData.gambar_url!, name: formData.nama || 'Product Image' })}
                className="gap-2"
              >
                Preview Image
              </Button>
            </div>
          )}
        </div>

        {/* Basic Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Informasi Dasar</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nama">Nama Produk *</Label>
              <Input
                id="nama"
                value={formData.nama || ''}
                onChange={(e) => handleInputChange('nama', e.target.value)}
                placeholder="Masukkan nama produk"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="barcode">Barcode</Label>
              <div className="flex gap-2">
                <Input
                  id="barcode"
                  value={formData.barcode || ''}
                  onChange={(e) => handleInputChange('barcode', e.target.value)}
                  placeholder="Masukkan barcode (opsional)"
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowBarcodeScanner(true)}
                  title="Scan barcode"
                >
                  <Camera className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="deskripsi">Deskripsi</Label>
            <Textarea
              id="deskripsi"
              value={formData.deskripsi || ''}
              onChange={(e) => handleInputChange('deskripsi', e.target.value)}
              placeholder="Masukkan deskripsi produk"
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

        <Separator />

        {/* Inventory */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Inventaris</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="stok">Stok Saat Ini</Label>
              <Input
                id="stok"
                type="number"
                min="0"
                value={formData.stok || ''}
                onChange={(e) => handleInputChange('stok', parseInt(e.target.value) || 0)}
                placeholder="0"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="stok_minimum">Stok Minimum (kosongkan jika tidak dipakai)</Label>
              <Input
                id="stok_minimum"
                type="number"
                min="0"
                value={formData.stok_minimum === null ? '' : formData.stok_minimum || ''}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    handleInputChange('stok_minimum', null);
                  } else {
                    handleInputChange('stok_minimum', parseInt(value) || 0);
                  }
                }}
                placeholder="Kosongkan jika tidak dipakai"
              />
            </div>
           
            <div className="space-y-2">
              <Label htmlFor="stok_kritis">Stok Kritis (kosongkan jika tidak dipakai)</Label>
              <Input
                id="stok_kritis"
                type="number"
                min="0"
                value={formData.stok_kritis === null ? '' : formData.stok_kritis || ''}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    handleInputChange('stok_kritis', null);
                  } else {
                    handleInputChange('stok_kritis', parseInt(value) || 0);
                  }
                }}
                placeholder="Kosongkan jika tidak dipakai"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="supplier">Supplier</Label>
            <Input
              id="supplier"
              value={formData.supplier || ''}
              onChange={(e) => handleInputChange('supplier', e.target.value)}
              placeholder="Masukkan nama supplier"
            />
          </div>
        </div>

        <Separator />

        {/* Tags */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Tag</h3>
          
          <div className="flex gap-2">
            <Input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="Tambah tag"
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
            />
            <Button type="button" onClick={handleAddTag}>
              Tambah
            </Button>
          </div>
          
          {/* Show auto-generated tags */}
          {autoTags.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Tag yang dihasilkan otomatis:</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormData(prev => ({ ...prev, tags: autoTags }))}
                  className="h-7 px-2 text-xs"
                >
                  Gunakan
                </Button>
              </div>
              <div className="flex flex-wrap gap-1">
                {autoTags.map((tag, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          
          {/* Show current tags */}
          {formData.tags && formData.tags.length > 0 && (
            <div className="space-y-2">
              <span className="text-sm text-muted-foreground">Tag saat ini:</span>
              <div className="flex flex-wrap gap-1">
                {formData.tags.map((tag, index) => (
                  <Badge key={index} variant="secondary" className="gap-1">
                    {tag}
                    <X
                      className="h-3 w-3 cursor-pointer"
                      onClick={() => handleRemoveTag(tag)}
                    />
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={onCancel} disabled={isSaving}>
            Batal
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Menyimpan...' : (product ? 'Perbarui' : 'Simpan')}
          </Button>
        </div>
      
      {/* Barcode Scanner Dialog */}
      <BarcodeInputScanner
        open={showBarcodeScanner}
        onOpenChange={setShowBarcodeScanner}
        onBarcodeScanned={(barcode) => {
          handleInputChange('barcode', barcode);
          setShowBarcodeScanner(false);
        }}
      />
      
      {/* Image Preview Dialog */}
      {previewImage && (
        <ImagePreviewDialog
          isOpen={!!previewImage}
          onClose={() => setPreviewImage(null)}
          imageUrl={previewImage.url}
          imageName={previewImage.name}
        />
      )}
    </div>
  );
}
