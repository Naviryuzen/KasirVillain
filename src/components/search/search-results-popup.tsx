import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Product, Service, Customer } from '@/types';
import { Package, Wrench, User, Plus } from 'lucide-react';

interface SearchResultsPopupProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery: string;
  products: Product[];
  services: Service[];
  customers: Customer[];
  onAddProduct: (product: Product) => void;
  onAddService: (service: Service) => void;
  onSelectCustomer: (customer: Customer) => void;
  selectedCustomer: Customer | null;
}

export function SearchResultsPopup({
  isOpen,
  onClose,
  searchQuery,
  products,
  services,
  customers,
  onAddProduct,
  onAddService,
  onSelectCustomer,
  selectedCustomer
}: SearchResultsPopupProps) {
  const [activeTab, setActiveTab] = useState<'products' | 'services' | 'customers'>('products');
  
  // Filter items based on search query
  const filteredProducts = products.filter(product =>
    product.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.barcode?.includes(searchQuery) ||
    product.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredServices = services.filter(service =>
    service.nama.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredCustomers = customers.filter(customer =>
    customer.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.no_kendaraan?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.no_hp?.includes(searchQuery)
  );

  // Auto-select tab based on results
  useEffect(() => {
    if (filteredProducts.length > 0) {
      setActiveTab('products');
    } else if (filteredServices.length > 0) {
      setActiveTab('services');
    } else if (filteredCustomers.length > 0) {
      setActiveTab('customers');
    }
  }, [filteredProducts, filteredServices, filteredCustomers]);

  // Close dialog when there are no results
  useEffect(() => {
    if (isOpen && 
        filteredProducts.length === 0 && 
        filteredServices.length === 0 && 
        filteredCustomers.length === 0) {
      setTimeout(() => onClose(), 1000);
    }
  }, [isOpen, filteredProducts, filteredServices, filteredCustomers, onClose]);

  const handleAddProduct = (product: Product) => {
    onAddProduct(product);
    onClose();
  };

  const handleAddService = (service: Service) => {
    onAddService(service);
    onClose();
  };

  const handleSelectCustomer = (customer: Customer) => {
    onSelectCustomer(customer);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Hasil Pencarian: "{searchQuery}"</DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 overflow-hidden flex flex-col">
          {/* Tab buttons */}
          <div className="flex space-x-1 mb-4 border-b">
            <button
              className={`px-4 py-2 font-medium text-sm ${
                activeTab === 'products'
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setActiveTab('products')}
            >
              Produk ({filteredProducts.length})
            </button>
            <button
              className={`px-4 py-2 font-medium text-sm ${
                activeTab === 'services'
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setActiveTab('services')}
            >
              Layanan ({filteredServices.length})
            </button>
            <button
              className={`px-4 py-2 font-medium text-sm ${
                activeTab === 'customers'
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setActiveTab('customers')}
            >
              Pelanggan ({filteredCustomers.length})
            </button>
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'products' && (
              <div className="space-y-2">
                {filteredProducts.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    Tidak ada produk yang cocok dengan pencarian
                  </div>
                ) : (
                  filteredProducts.map(product => (
                    <Card key={product.id} className="overflow-hidden">
                      <CardContent className="p-0">
                        <div className="flex items-center p-4">
                          <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center mr-4">
                            <Package className="h-6 w-6 text-gray-500" />
                          </div>
                          <div className="flex-1">
                            <div className="font-medium">{product.nama}</div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <span>Rp {product.harga_jual.toLocaleString('id-ID')}</span>
                              <Separator orientation="vertical" className="h-4" />
                              <span>Stok: {product.stok}</span>
                              {product.barcode && (
                                <>
                                  <Separator orientation="vertical" className="h-4" />
                                  <span>Barcode: {product.barcode}</span>
                                </>
                              )}
                            </div>
                            {product.tags && product.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {product.tags.slice(0, 3).map((tag, index) => (
                                  <Badge key={index} variant="secondary" className="text-xs">
                                    {tag}
                                  </Badge>
                                ))}
                                {product.tags.length > 3 && (
                                  <Badge variant="secondary" className="text-xs">
                                    +{product.tags.length - 3}
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                          <Button
                            size="sm"
                            onClick={() => handleAddProduct(product)}
                            disabled={product.stok <= 0}
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Tambah
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            )}

            {activeTab === 'services' && (
              <div className="space-y-2">
                {filteredServices.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    Tidak ada layanan yang cocok dengan pencarian
                  </div>
                ) : (
                  filteredServices.map(service => (
                    <Card key={service.id} className="overflow-hidden">
                      <CardContent className="p-0">
                        <div className="flex items-center p-4">
                          <div className="w-12 h-12 bg-blue-50 rounded-md flex items-center justify-center mr-4">
                            <Wrench className="h-6 w-6 text-blue-500" />
                          </div>
                          <div className="flex-1">
                            <div className="font-medium">{service.nama}</div>
                            <div className="text-sm text-muted-foreground">
                              Rp {service.harga_jual.toLocaleString('id-ID')}
                            </div>
                            {service.keterangan && (
                              <div className="text-sm text-muted-foreground mt-1">
                                {service.keterangan}
                              </div>
                            )}
                          </div>
                          <Button
                            size="sm"
                            onClick={() => handleAddService(service)}
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Tambah
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            )}

            {activeTab === 'customers' && (
              <div className="space-y-2">
                {filteredCustomers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    Tidak ada pelanggan yang cocok dengan pencarian
                  </div>
                ) : (
                  filteredCustomers.map(customer => (
                    <Card key={customer.id} className="overflow-hidden">
                      <CardContent className="p-0">
                        <div className="flex items-center p-4">
                          <div className="w-12 h-12 bg-purple-50 rounded-md flex items-center justify-center mr-4">
                            <User className="h-6 w-6 text-purple-500" />
                          </div>
                          <div className="flex-1">
                            <div className="font-medium">{customer.nama}</div>
                            <div className="text-sm text-muted-foreground">
                              {customer.no_hp && (
                                <span>HP: {customer.no_hp}</span>
                              )}
                              {customer.no_hp && customer.no_kendaraan && (
                                <span className="mx-2">•</span>
                              )}
                              {customer.no_kendaraan && (
                                <span>Kendaraan: {customer.no_kendaraan}</span>
                              )}
                            </div>
                            {customer.alamat && (
                              <div className="text-sm text-muted-foreground mt-1">
                                {customer.alamat}
                              </div>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant={selectedCustomer?.id === customer.id ? "default" : "outline"}
                            onClick={() => handleSelectCustomer(customer)}
                          >
                            {selectedCustomer?.id === customer.id ? "Terpilih" : "Pilih"}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}