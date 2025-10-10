'use client';

import { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, User, Phone, Car, MapPin, RefreshCw, List, Grid, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Customer } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';
import { CustomerForm } from '@/components/forms/customer-form';
import { Modal, ModalContent, ModalHeader, ModalTitle } from '@/components/ui/modal';
import { searchCustomers } from '@/lib/search/fuse-search';
import { SyncStatus } from '@/components/sync/sync-status';
import { syncManager } from '@/lib/sync/sync-manager';
import { CustomerListView } from '@/components/customers/customer-list-view';
import { CustomerGridView } from '@/components/customers/customer-grid-view';
import { CustomerCardView } from '@/components/customers/customer-card-view';
import { DeleteWarningDialog } from '@/components/ui/delete-warning-dialog';
import { ResponsiveLayout, ResponsivePageHeader, ResponsiveSection, ResponsiveCard } from '@/components/layout/responsive-layout';

export default function PelangganPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'card'>('list');
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    customerId: string | null;
    customerName: string | null;
  }>({
    isOpen: false,
    customerId: null,
    customerName: null
  });
  const [isDeleting, setIsDeleting] = useState(false);

  // Load customers from database
  const loadCustomers = async () => {
    try {
      const customersData = await syncDb.customers.filter((item: any) => item.is_deleted === false).toArray();
      setCustomers(customersData);
    } catch (error) {
      console.error('Error loading customers:', error);
      toast.error('Gagal memuat pelanggan');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  // Listen for sync events to refresh data
  useEffect(() => {
    const handleSyncComplete = () => {
      console.log('Sync completed, refreshing customers');
      loadCustomers();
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
      // Reload customers regardless of sync
      await loadCustomers();
      toast.success('Data berhasil diperbarui');
    } catch (error) {
      console.error('Error refreshing data:', error);
      toast.error('Gagal memperbarui data');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Filter customers based on search term
  useEffect(() => {
    let filtered = customers;
    
    // Apply search filter with Fuse.js
    if (searchTerm) {
      filtered = searchCustomers(customers, searchTerm);
    }
    
    setFilteredCustomers(filtered);
  }, [customers, searchTerm]);

  // Handle delete customer
  const handleDeleteCustomer = (id: string, name: string) => {
    setDeleteDialog({
      isOpen: true,
      customerId: id,
      customerName: name
    });
  };

  // Confirm delete customer
  const confirmDeleteCustomer = async () => {
    if (!deleteDialog.customerId) return;
    
    setIsDeleting(true);
    try {
      await syncDb.customers.delete(deleteDialog.customerId);
      toast.success('Pelanggan berhasil dihapus');
      setDeleteDialog({
        isOpen: false,
        customerId: null,
        customerName: null
      });
    } catch (error) {
      console.error('Error deleting customer:', error);
      toast.error('Gagal menghapus pelanggan');
    } finally {
      setIsDeleting(false);
    }
  };

  // Cancel delete
  const cancelDelete = () => {
    setDeleteDialog({
      isOpen: false,
      customerId: null,
      customerName: null
    });
  };

  // Handle add/edit customer
  const handleSaveCustomer = (customer: Customer) => {
    if (editingCustomer) {
      // Update existing customer
      setCustomers(customers.map(c => c.id === customer.id ? customer : c));
    } else {
      // Add new customer
      setCustomers([...customers, customer]);
    }
    
    setShowCustomerForm(false);
    setEditingCustomer(null);
  };

  // Handle edit customer
  const handleEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer);
    setShowCustomerForm(true);
  };

  // Handle add customer
  const handleAddCustomer = () => {
    setEditingCustomer(null);
    setShowCustomerForm(true);
  };

  // Handle cancel customer form
  const handleCancelCustomerForm = () => {
    setShowCustomerForm(false);
    setEditingCustomer(null);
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
          title="Pelanggan"
          description="Kelola daftar pelanggan Anda"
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
              <Button onClick={handleAddCustomer} className="responsive-button">
                <Plus className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Tambah Pelanggan</span>
                <span className="sm:hidden">Tambah</span>
              </Button>
            </>
          }
        />

      {/* Search */}
      <ResponsiveCard>
        <CardHeader className="pb-3">
          <CardTitle className="responsive-text">Pencarian</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari pelanggan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 responsive-text"
            />
          </div>
        </CardContent>
      </ResponsiveCard>

      {/* Customers Display */}
      <ResponsiveCard>
        <CardHeader className="pb-3">
          <CardTitle className="responsive-text">Daftar Pelanggan</CardTitle>
          <CardDescription className="responsive-text">
            Menampilkan {filteredCustomers.length} dari {customers.length} pelanggan
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredCustomers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground responsive-text">
              {searchTerm
                ? 'Tidak ada pelanggan yang sesuai dengan pencarian'
                : 'Belum ada pelanggan. Tambah pelanggan pertama Anda.'}
            </div>
          ) : (
            <>
              {viewMode === 'list' && (
                <CustomerListView
                  customers={filteredCustomers}
                  onEditCustomer={handleEditCustomer}
                  onDeleteCustomer={handleDeleteCustomer}
                />
              )}
              {viewMode === 'grid' && (
                <CustomerGridView
                  customers={filteredCustomers}
                  onEditCustomer={handleEditCustomer}
                  onDeleteCustomer={handleDeleteCustomer}
                />
              )}
              {viewMode === 'card' && (
                <CustomerCardView
                  customers={filteredCustomers}
                  onEditCustomer={handleEditCustomer}
                  onDeleteCustomer={handleDeleteCustomer}
                />
              )}
            </>
          )}
        </CardContent>
      </ResponsiveCard>

      {/* Customer Form Dialog */}
      <Modal open={showCustomerForm} onOpenChange={setShowCustomerForm}>
        <ModalContent size="xl" className="max-h-[90vh] overflow-y-auto">
          <ModalHeader>
            <ModalTitle className="responsive-text">
              {editingCustomer ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
            </ModalTitle>
          </ModalHeader>
          <CustomerForm
            customer={editingCustomer || undefined}
            onSave={handleSaveCustomer}
            onCancel={handleCancelCustomerForm}
          />
        </ModalContent>
      </Modal>

      {/* Delete Warning Dialog */}
      <DeleteWarningDialog
        isOpen={deleteDialog.isOpen}
        onClose={cancelDelete}
        onConfirm={confirmDeleteCustomer}
        title="Hapus Pelanggan"
        description="Apakah Anda yakin ingin menghapus pelanggan ini? Tindakan ini tidak dapat dibatalkan dan akan menghapus semua data terkait pelanggan."
        itemName={deleteDialog.customerName || ''}
        isDeleting={isDeleting}
      />
      </div>
    </ResponsiveLayout>
  );
}