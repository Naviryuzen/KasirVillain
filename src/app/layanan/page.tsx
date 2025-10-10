'use client';

import { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, Wrench, RefreshCw, List, Grid, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Service } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';
import { ServiceForm } from '@/components/forms/service-form';
import { Modal, ModalContent, ModalHeader, ModalTitle } from '@/components/ui/modal';
import { searchServices } from '@/lib/search/fuse-search';
import { SyncStatus } from '@/components/sync/sync-status';
import { syncManager } from '@/lib/sync/sync-manager';
import { ServiceListView } from '@/components/services/service-list-view';
import { ServiceGridView } from '@/components/services/service-grid-view';
import { ServiceCardView } from '@/components/services/service-card-view';
import { DeleteWarningDialog } from '@/components/ui/delete-warning-dialog';
import { ResponsiveLayout, ResponsivePageHeader, ResponsiveSection, ResponsiveCard } from '@/components/layout/responsive-layout';

export default function LayananPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [filteredServices, setFilteredServices] = useState<Service[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'card'>('list');
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    serviceId: string | null;
    serviceName: string | null;
  }>({
    isOpen: false,
    serviceId: null,
    serviceName: null
  });
  const [isDeleting, setIsDeleting] = useState(false);

  // Load services from database
  const loadServices = async () => {
    try {
      const servicesData = await syncDb.services.filter((item: any) => item.is_deleted === false).toArray();
      setServices(servicesData);
    } catch (error) {
      console.error('Error loading services:', error);
      toast.error('Gagal memuat layanan');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadServices();
  }, []);

  // Listen for sync events to refresh data
  useEffect(() => {
    const handleSyncComplete = () => {
      console.log('Sync completed, refreshing services');
      loadServices();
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
      // Reload services regardless of sync
      await loadServices();
      toast.success('Data berhasil diperbarui');
    } catch (error) {
      console.error('Error refreshing data:', error);
      toast.error('Gagal memperbarui data');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Filter services based on search term
  useEffect(() => {
    let filtered = services;
    
    // Apply search filter with Fuse.js
    if (searchTerm) {
      filtered = searchServices(services, searchTerm);
    }
    
    setFilteredServices(filtered);
  }, [services, searchTerm]);

  // Handle delete service
  const handleDeleteService = (id: string, name: string) => {
    setDeleteDialog({
      isOpen: true,
      serviceId: id,
      serviceName: name
    });
  };

  // Confirm delete service
  const confirmDeleteService = async () => {
    if (!deleteDialog.serviceId) return;
    
    setIsDeleting(true);
    try {
      await syncDb.services.delete(deleteDialog.serviceId);
      toast.success('Layanan berhasil dihapus');
      setDeleteDialog({
        isOpen: false,
        serviceId: null,
        serviceName: null
      });
    } catch (error) {
      console.error('Error deleting service:', error);
      toast.error('Gagal menghapus layanan');
    } finally {
      setIsDeleting(false);
    }
  };

  // Cancel delete
  const cancelDelete = () => {
    setDeleteDialog({
      isOpen: false,
      serviceId: null,
      serviceName: null
    });
  };

  // Handle add/edit service
  const handleSaveService = (service: Service) => {
    if (editingService) {
      // Update existing service
      setServices(services.map(s => s.id === service.id ? service : s));
    } else {
      // Add new service
      setServices([...services, service]);
    }
    
    setShowServiceForm(false);
    setEditingService(null);
  };

  // Handle edit service
  const handleEditService = (service: Service) => {
    setEditingService(service);
    setShowServiceForm(true);
  };

  // Handle add service
  const handleAddService = () => {
    setEditingService(null);
    setShowServiceForm(true);
  };

  // Handle cancel service form
  const handleCancelServiceForm = () => {
    setShowServiceForm(false);
    setEditingService(null);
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
          title="Layanan"
          description="Kelola daftar layanan Anda"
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
              <Button onClick={handleAddService} className="responsive-button">
                <Plus className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Tambah Layanan</span>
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
              placeholder="Cari layanan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 responsive-text"
            />
          </div>
        </CardContent>
      </ResponsiveCard>

      {/* Services Display */}
      <ResponsiveCard>
        <CardHeader className="pb-3">
          <CardTitle className="responsive-text">Daftar Layanan</CardTitle>
          <CardDescription className="responsive-text">
            Menampilkan {filteredServices.length} dari {services.length} layanan
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredServices.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground responsive-text">
              {searchTerm
                ? 'Tidak ada layanan yang sesuai dengan pencarian'
                : 'Belum ada layanan. Tambah layanan pertama Anda.'}
            </div>
          ) : (
            <>
              {viewMode === 'list' && (
                <ServiceListView
                  services={filteredServices}
                  onEditService={handleEditService}
                  onDeleteService={handleDeleteService}
                />
              )}
              {viewMode === 'grid' && (
                <ServiceGridView
                  services={filteredServices}
                  onEditService={handleEditService}
                  onDeleteService={handleDeleteService}
                />
              )}
              {viewMode === 'card' && (
                <ServiceCardView
                  services={filteredServices}
                  onEditService={handleEditService}
                  onDeleteService={handleDeleteService}
                />
              )}
            </>
          )}
        </CardContent>
      </ResponsiveCard>

      {/* Service Form Dialog */}
      <Modal open={showServiceForm} onOpenChange={setShowServiceForm}>
        <ModalContent size="xl" className="max-h-[90vh] overflow-y-auto">
          <ModalHeader>
            <ModalTitle className="responsive-text">
              {editingService ? 'Edit Layanan' : 'Tambah Layanan'}
            </ModalTitle>
          </ModalHeader>
          <ServiceForm
            service={editingService || undefined}
            onSave={handleSaveService}
            onCancel={handleCancelServiceForm}
          />
        </ModalContent>
      </Modal>

      {/* Delete Warning Dialog */}
      <DeleteWarningDialog
        isOpen={deleteDialog.isOpen}
        onClose={cancelDelete}
        onConfirm={confirmDeleteService}
        title="Hapus Layanan"
        description="Apakah Anda yakin ingin menghapus layanan ini? Tindakan ini tidak dapat dibatalkan dan akan menghapus semua data terkait layanan."
        itemName={deleteDialog.serviceName || ''}
        isDeleting={isDeleting}
      />
      </div>
    </ResponsiveLayout>
  );
}