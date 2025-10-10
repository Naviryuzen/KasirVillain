'use client';

import { useState, useEffect } from 'react';
import { Plus, Search, Filter, Edit, Trash2, Package, RefreshCw, List, Grid, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Product } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';
import { ProductForm } from '@/components/forms/product-form';
import { Modal, ModalContent, ModalHeader, ModalTitle } from '@/components/ui/modal';
import { searchProducts } from '@/lib/search/fuse-search';
import { SyncStatus } from '@/components/sync/sync-status';
import { syncManager } from '@/lib/sync/sync-manager';
import { ProductListView } from '@/components/products/product-list-view';
import { ProductGridView } from '@/components/products/product-grid-view';
import { ProductCardView } from '@/components/products/product-card-view';
import { TagFilter } from '@/components/tags/tag-filter';
import { filterProductsByTags } from '@/lib/tags/tag-generator';
import { DeleteWarningDialog } from '@/components/ui/delete-warning-dialog';
import { ResponsiveLayout, ResponsivePageHeader, ResponsiveSection, ResponsiveCard } from '@/components/layout/responsive-layout';

export default function ProdukPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'card'>('list');
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    productId: string | null;
    productName: string | null;
  }>({
    isOpen: false,
    productId: null,
    productName: null
  });
  const [isDeleting, setIsDeleting] = useState(false);

  // Load products from database
  const loadProducts = async () => {
    try {
      const productsData = await syncDb.products.filter((item: any) => item.is_deleted === false).toArray();
      setProducts(productsData);
    } catch (error) {
      console.error('Error loading products:', error);
      toast.error('Gagal memuat produk');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  // Listen for sync events to refresh data
  useEffect(() => {
    const handleSyncComplete = () => {
      console.log('Sync completed, refreshing products');
      loadProducts();
    };

    // Get the sync manager instance
    const manager = syncManager();
    
    // Add event listener for sync completion
    window.addEventListener('sync:complete', handleSyncComplete);
    
    return () => {
      window.removeEventListener('sync:complete', handleSyncComplete);
    };
  }, []);

  // Manual refresh function
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      // Force a sync if online
      if (navigator.onLine) {
        const manager = syncManager();
        await manager.attemptSync();
      }
      // Reload products regardless of sync
      await loadProducts();
      toast.success('Data berhasil diperbarui');
    } catch (error) {
      console.error('Error refreshing data:', error);
      toast.error('Gagal memperbarui data');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Filter products based on search term, stock filter, and tags
  useEffect(() => {
    let filtered = products;
    
    // Apply search filter with Fuse.js
    if (searchTerm) {
      filtered = searchProducts(products, searchTerm);
    }
    
    // Apply stock filter
    if (stockFilter !== 'all') {
      filtered = filtered.filter(product => {
        // Only apply filters if stok_minimum or stok_kritis are not null
        if (stockFilter === 'low') return product.stok_minimum !== null && product.stok_minimum !== undefined && product.stok <= product.stok_minimum;
        if (stockFilter === 'critical') return product.stok_kritis !== null && product.stok_kritis !== undefined && product.stok <= product.stok_kritis;
        return true;
      });
    }
    
    // Apply tag filter
    if (selectedTags.length > 0) {
      filtered = filterProductsByTags(filtered, selectedTags);
    }
    
    setFilteredProducts(filtered);
  }, [products, searchTerm, stockFilter, selectedTags]);

  // Get stock status badge
  const getStockBadge = (stok: number, stokMinimum?: number | null, stokKritis?: number | null) => {
    // Only show critical warning if stok_kritis is not null
    if (stokKritis !== null && stokKritis !== undefined && stok <= stokKritis) {
      return <Badge variant="destructive">Kritis</Badge>;
    }
    // Only show low warning if stok_minimum is not null
    else if (stokMinimum !== null && stokMinimum !== undefined && stok <= stokMinimum) {
      return <Badge variant="outline">Rendah</Badge>;
    }
    else {
      return <Badge variant="default">Tersedia</Badge>;
    }
  };

  // Handle delete product
  const handleDeleteProduct = (id: string, name: string) => {
    setDeleteDialog({
      isOpen: true,
      productId: id,
      productName: name
    });
  };

  // Confirm delete product
  const confirmDeleteProduct = async () => {
    if (!deleteDialog.productId) return;
    
    setIsDeleting(true);
    try {
      await syncDb.products.delete(deleteDialog.productId);
      // Don't filter out immediately - let the sync process handle it
      // The UI will update automatically when the sync completes
      toast.success('Produk berhasil dihapus');
      setDeleteDialog({
        isOpen: false,
        productId: null,
        productName: null
      });
    } catch (error) {
      console.error('Error deleting product:', error);
      toast.error('Gagal menghapus produk');
    } finally {
      setIsDeleting(false);
    }
  };

  // Cancel delete
  const cancelDelete = () => {
    setDeleteDialog({
      isOpen: false,
      productId: null,
      productName: null
    });
  };

  // Handle add/edit product
  const handleSaveProduct = (product: Product) => {
    if (editingProduct) {
      // Update existing product
      setProducts(products.map(p => p.id === product.id ? product : p));
    } else {
      // Add new product
      setProducts([...products, product]);
    }
    
    setShowProductForm(false);
    setEditingProduct(null);
  };

  // Handle edit product
  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setShowProductForm(true);
  };

  // Handle add product
  const handleAddProduct = () => {
    setEditingProduct(null);
    setShowProductForm(true);
  };

  // Handle cancel product form
  const handleCancelProductForm = () => {
    setShowProductForm(false);
    setEditingProduct(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <ResponsiveLayout>
      <div className="space-y-4 sm:space-y-6 main-content-container">
        <ResponsivePageHeader
          title="Produk"
          description="Kelola inventori produk Anda"
          className="px-0.5"
          actions={
            <>
              <SyncStatus />
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="responsive-button"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
              <Select value={viewMode} onValueChange={(value: 'list' | 'grid' | 'card') => setViewMode(value)}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="list">
                    <div className="flex items-center gap-2">
                      <List className="h-4 w-4" />
                      <span>List</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="grid">
                    <div className="flex items-center gap-2">
                      <Grid className="h-4 w-4" />
                      <span>Grid</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="card">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4" />
                      <span>Card</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleAddProduct} className="responsive-button">
                <Plus className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Tambah Produk</span>
                <span className="sm:hidden">Tambah</span>
              </Button>
            </>
          }
        />

      {/* Search and Filter */}
      <ResponsiveCard>
        <CardHeader className="pb-3">
          <CardTitle className="responsive-text">Pencarian dan Filter</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex gap-2 flex-col sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
                <Input
                  placeholder="Cari produk berdasarkan nama, barcode, atau supplier..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 responsive-text"
                />
              </div>
              <Select value={stockFilter} onValueChange={setStockFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Filter stok" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Stok</SelectItem>
                  <SelectItem value="low">Stok Rendah</SelectItem>
                  <SelectItem value="critical">Stok Kritis</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium responsive-text">Filter Tags:</span>
              <TagFilter
                products={products}
                selectedTags={selectedTags}
                onTagsChange={setSelectedTags}
              />
            </div>
          </div>
        </CardContent>
      </ResponsiveCard>

      {/* Products Display */}
      <ResponsiveCard>
        <CardHeader className="pb-3">
          <CardTitle className="responsive-text">Daftar Produk</CardTitle>
          <CardDescription className="responsive-text">
            Menampilkan {filteredProducts.length} dari {products.length} produk
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredProducts.length === 0 ? (
            <div className="text-center py-8 text-gray-500 responsive-text">
              {searchTerm || stockFilter !== 'all'
                ? 'Tidak ada produk yang sesuai dengan filter'
                : 'Belum ada produk. Tambah produk pertama Anda.'}
            </div>
          ) : (
            <>
              {viewMode === 'list' && (
                <ProductListView
                  products={filteredProducts}
                  onEditProduct={handleEditProduct}
                  onDeleteProduct={handleDeleteProduct}
                  getStockBadge={getStockBadge}
                />
              )}
              {viewMode === 'grid' && (
                <ProductGridView
                  products={filteredProducts}
                  onEditProduct={handleEditProduct}
                  onDeleteProduct={handleDeleteProduct}
                  getStockBadge={getStockBadge}
                />
              )}
              {viewMode === 'card' && (
                <ProductCardView
                  products={filteredProducts}
                  onEditProduct={handleEditProduct}
                  onDeleteProduct={handleDeleteProduct}
                  getStockBadge={getStockBadge}
                />
              )}
            </>
          )}
        </CardContent>
      </ResponsiveCard>

      {/* Product Form Dialog */}
      <Modal open={showProductForm} onOpenChange={setShowProductForm}>
        <ModalContent size="xl" className="max-h-[90vh] overflow-y-auto">
          <ModalHeader>
            <ModalTitle>{editingProduct ? 'Edit Produk' : 'Tambah Produk'}</ModalTitle>
          </ModalHeader>
          <ProductForm
            product={editingProduct || undefined}
            onSave={handleSaveProduct}
            onCancel={handleCancelProductForm}
          />
        </ModalContent>
      </Modal>

      {/* Delete Warning Dialog */}
      <DeleteWarningDialog
        isOpen={deleteDialog.isOpen}
        onClose={cancelDelete}
        onConfirm={confirmDeleteProduct}
        title="Hapus Produk"
        description="Apakah Anda yakin ingin menghapus produk ini? Tindakan ini tidak dapat dibatalkan dan akan menghapus semua data terkait produk."
        itemName={deleteDialog.productName || ''}
        isDeleting={isDeleting}
      />
      </div>
    </ResponsiveLayout>
  );
}