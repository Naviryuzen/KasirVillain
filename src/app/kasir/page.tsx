'use client';

import { useState, useEffect, useRef } from 'react';
import {
  ShoppingCart,
  Plus,
  Search,
  Camera,
  User,
  Receipt,
  CreditCard,
  Calculator,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Modal, ModalContent, ModalHeader, ModalTitle, ModalTrigger } from '@/components/ui/modal';
import { CartItem, Customer, Product, Service } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';
import { toast } from 'sonner';
import { BarcodeScannerDialog } from '@/components/barcode/barcode-scanner-dialog';
import { SyncStatus } from '@/components/sync/sync-status';
import { SearchResultsPopup } from '@/components/search/search-results-popup';
import { ResponsiveLayout, ResponsivePageHeader, ResponsiveSection, ResponsiveCard, ResponsiveGrid } from '@/components/layout/responsive-layout';

export default function KasirPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('0');
  const [searchQuery, setSearchQuery] = useState('');
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [showServiceDialog, setShowServiceDialog] = useState(false);
  const [showCustomerDialog, setShowCustomerDialog] = useState(false);
  const [showReceiptDialog, setShowReceiptDialog] = useState(false);
  const [showBarcodeDialog, setShowBarcodeDialog] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactionNumber, setTransactionNumber] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [receiptData, setReceiptData] = useState<{
    cart: CartItem[];
    customer: Customer | null;
    subtotal: number;
    payment: number;
    transactionNumber: string;
  } | null>(null);
  
  // Store settings from database
  const [storeSettings, setStoreSettings] = useState<{
    store_name: string;
    store_phone: string;
    store_email: string;
    store_website: string;
    store_address: string;
    struk_header: string;
    struk_footer: string;
  }>({
    store_name: 'KASIR POS',
    store_phone: '',
    store_email: '',
    store_website: '',
    store_address: 'Jl. Contoh No. 123',
    struk_header: 'TERIMA KASIH',
    struk_footer: 'Barang yang sudah dibeli tidak dapat dikembalikan'
  });

  // Calculate totals
  const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const payment = parseFloat(paymentAmount) || 0;
  const change = payment - subtotal;
  const isShortPayment = payment > 0 && payment < subtotal;
  const isPaid = payment >= subtotal;

  // Transaction status
  const getTransactionStatus = () => {
    if (payment === 0) return { text: 'Belum dibayar', color: 'bg-gray-100 text-gray-800' };
    if (isShortPayment) return { text: `Kurang bayar = Rp${(subtotal - payment).toLocaleString('id-ID')}`, color: 'bg-yellow-100 text-yellow-800' };
    return { text: 'Lunas', color: 'bg-green-100 text-green-800' };
  };

  // Load data from IndexedDB
  useEffect(() => {
    const loadData = async () => {
      try {
        const [productsData, servicesData, customersData, settingsData] = await Promise.all([
          syncDb.products.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.services.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.customers.filter((item: any) => item.is_deleted === false).toArray(),
          syncDb.appSettings.toArray()
        ]);
        
        setProducts(productsData);
        setServices(servicesData);
        setCustomers(customersData);
        
        // Load store settings
        if (settingsData.length > 0) {
          const settings = settingsData[0];
          setStoreSettings({
            store_name: settings.store_name || 'KASIR POS',
            store_phone: settings.store_phone || '',
            store_email: settings.store_email || '',
            store_website: settings.store_website || '',
            store_address: settings.store_address || 'Jl. Contoh No. 123',
            struk_header: settings.struk_header || 'TERIMA KASIH',
            struk_footer: settings.struk_footer || 'Barang yang sudah dibeli tidak dapat dikembalikan'
          });
        }
      } catch (error) {
        console.error('Error loading data:', error);
        toast.error('Gagal memuat data');
      }
    };

    loadData();
  }, []);

  // Add item to cart
  const addToCart = (item: Product | Service, type: 'product' | 'service') => {
    const existingItem = cart.find(cartItem => 
      cartItem.type === type && cartItem.item.id === item.id
    );

    if (existingItem) {
      setCart(cart.map(cartItem =>
        cartItem.type === type && cartItem.item.id === item.id
          ? { ...cartItem, quantity: cartItem.quantity + 1, subtotal: (cartItem.quantity + 1) * cartItem.harga }
          : cartItem
      ));
    } else {
      const cartItem: CartItem = {
        id: `${type}-${item.id}`,
        type,
        item,
        quantity: 1,
        harga: type === 'product' ? (item as Product).harga_jual : (item as Service).harga_jual,
        subtotal: type === 'product' ? (item as Product).harga_jual : (item as Service).harga_jual
      };
      setCart([...cart, cartItem]);
    }

    toast.success(`${type === 'product' ? 'Produk' : 'Layanan'} ditambahkan ke keranjang`);
  };

  const handleBarcodeProductFound = (product: Product) => {
    addToCart(product, 'product');
    setShowBarcodeDialog(false);
    // Clear search query after adding product
    setSearchQuery('');
  };

  // Handle search input change and barcode detection
  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    
    // Check if input looks like a barcode (typically 8-13 digits)
    if (/^\d{8,13}$/.test(value)) {
      // Find product by barcode
      const productByBarcode = products.find(p => p.barcode === value);
      if (productByBarcode) {
        addToCart(productByBarcode, 'product');
        setSearchQuery('');
        toast.success(`Produk "${productByBarcode.nama}" ditambahkan ke keranjang`);
      }
    }
  };

  // Handle search input key press
  const handleSearchKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      setShowSearchResults(true);
    }
  };

  // Add product from search results
  const handleAddProductFromSearch = (product: Product) => {
    addToCart(product, 'product');
  };

  // Add service from search results
  const handleAddServiceFromSearch = (service: Service) => {
    addToCart(service, 'service');
  };

  // Select customer from search results
  const handleSelectCustomerFromSearch = (customer: Customer) => {
    setSelectedCustomer(customer);
  };

  // Update cart item quantity
  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(id);
      return;
    }

    setCart(cart.map(item => 
      item.id === id
        ? { ...item, quantity, subtotal: quantity * item.harga }
        : item
    ));
  };

  // Remove item from cart
  const removeFromCart = (id: string) => {
    setCart(cart.filter(item => item.id !== id));
  };

  // Clear cart
  const clearCart = () => {
    setCart([]);
    setSelectedCustomer(null);
    setPaymentAmount('0');
    setTransactionNumber('');
  };
  
  // Clear receipt data
  const clearReceiptData = () => {
    setReceiptData(null);
  };

  // Generate transaction number
  const generateTransactionNumber = () => {
    return `TRX${Date.now()}`;
  };

  // Handle payment
  const handlePayment = async () => {
    if (cart.length === 0) {
      toast.error('Keranjang masih kosong');
      return;
    }

    try {
      // Use existing transaction number or generate a new one
      const txnNumber = transactionNumber || generateTransactionNumber();
      
      // Create transaction in IndexedDB
      const transactionId = await syncDb.transactions.add({
        id: crypto.randomUUID(),
        tenant_id: 'demo-tenant', // Will be set after authentication
        nomor_transaksi: txnNumber,
        customer_id: selectedCustomer?.id,
        total_harga: subtotal,
        total_dibayar: payment,
        status: payment === 0 ? 'belum_dibayar' : isShortPayment ? 'kurang_bayar' : 'lunas',
        tanggal: new Date().toISOString(),
        server_seq: 0,
        updated_at: new Date().toISOString(),
        is_deleted: false
      });

      // Add transaction items
      for (const cartItem of cart) {
        await syncDb.transactionItems.add({
          id: crypto.randomUUID(),
          tenant_id: 'demo-tenant', // Will be set after authentication
          transaction_id: transactionId,
          type: cartItem.type,
          item_id: cartItem.item.id,
          nama: cartItem.item.nama,
          harga: cartItem.harga,
          quantity: cartItem.quantity,
          subtotal: cartItem.subtotal,
          server_seq: 0,
          updated_at: new Date().toISOString(),
          is_deleted: false
        });

        // Update product stock if it's a product
        if (cartItem.type === 'product') {
          const product = cartItem.item as Product;
          await syncDb.products.update(product.id, {
            stok: product.stok - cartItem.quantity,
            updated_at: new Date().toISOString()
          });

          // Add stock movement
          await syncDb.stockMovements.add({
            id: crypto.randomUUID(),
            tenant_id: 'demo-tenant', // Will be set after authentication
            product_id: product.id,
            jenis: 'JUAL',
            quantity: cartItem.quantity,
            tanggal: new Date().toISOString(),
            keterangan: `Penjualan ${txnNumber}`,
            server_seq: 0,
            updated_at: new Date().toISOString(),
            is_deleted: false
          });
        }
      }

      // Add payment record if payment > 0
      if (payment > 0) {
        await syncDb.payments.add({
          id: crypto.randomUUID(),
          tenant_id: 'demo-tenant', // Will be set after authentication
          transaction_id: transactionId,
          amount: payment,
          tanggal: new Date().toISOString(),
          server_seq: 0,
          updated_at: new Date().toISOString(),
          is_deleted: false
        });
      }

      toast.success('Transaksi berhasil disimpan');
      
      // Store receipt data before clearing cart
      setReceiptData({
        cart: [...cart],
        customer: selectedCustomer,
        subtotal,
        payment,
        transactionNumber: txnNumber
      });
      
      clearCart();
      // Keep the transaction number for the receipt
      setTransactionNumber(txnNumber);
      setShowReceiptDialog(true);
    } catch (error) {
      console.error('Error saving transaction:', error);
      toast.error('Gagal menyimpan transaksi');
    }
  };

  // Filter items based on search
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

  return (
    <ResponsiveLayout>
      <div className="flex flex-col h-full space-y-4 overflow-auto">
        <ResponsivePageHeader
          title="Kasir"
          description="Pilih produk atau layanan untuk transaksi"
          className="px-0.5"
          actions={
            <>
              <SyncStatus />
            </>
          }
        />

      <div className="flex flex-col lg:flex-row gap-4 flex-1 overflow-hidden">
        {/* Left side - Cart */}
        <div className="flex-1 lg:flex-initial lg:w-2/3 xl:w-3/4 space-y-4 overflow-hidden flex flex-col">
          {/* Search and Actions */}
          <ResponsiveCard className="flex-shrink-0">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 responsive-text">
                <ShoppingCart className="h-5 w-5" />
                Keranjang
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    ref={searchInputRef}
                    placeholder="Cari produk, layanan, atau pelanggan..."
                    value={searchQuery}
                    onChange={handleSearchInputChange}
                    onKeyPress={handleSearchKeyPress}
                    className="pl-10 responsive-text"
                  />
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setShowBarcodeDialog(true)}
                  className="h-10 w-10"
                >
                  <Camera className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Modal open={showProductDialog} onOpenChange={setShowProductDialog}>
                  <ModalTrigger asChild>
                    <Button variant="outline" className="flex items-center gap-2">
                      <Plus className="h-4 w-4" />
                      Produk
                    </Button>
                  </ModalTrigger>
                  <ModalContent size="lg" className="max-h-[80vh] overflow-y-auto">
                    <ModalHeader>
                      <Title>Pilih Produk</Title>
                    </ModalHeader>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {filteredProducts.map(product => (
                        <Button
                          key={product.id}
                          variant="outline"
                          className="justify-start h-auto p-3"
                          onClick={() => {
                            addToCart(product, 'product');
                            setShowProductDialog(false);
                          }}
                        >
                          <div className="text-left">
                            <div className="font-medium">{product.nama}</div>
                            <div className="text-sm text-gray-500">
                              Rp{product.harga_jual.toLocaleString('id-ID')} | Stok: {product.stok}
                            </div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </ModalContent>
                </Modal>

                <Modal open={showServiceDialog} onOpenChange={setShowServiceDialog}>
                  <ModalTrigger asChild>
                    <Button variant="outline" className="flex items-center gap-2">
                      <Plus className="h-4 w-4" />
                      Layanan
                    </Button>
                  </ModalTrigger>
                  <ModalContent size="lg" className="max-h-[80vh] overflow-y-auto">
                    <ModalHeader>
                      <Title>Pilih Layanan</Title>
                    </ModalHeader>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {filteredServices.map(service => (
                        <Button
                          key={service.id}
                          variant="outline"
                          className="justify-start h-auto p-3"
                          onClick={() => {
                            addToCart(service, 'service');
                            setShowServiceDialog(false);
                          }}
                        >
                          <div className="text-left">
                            <div className="font-medium">{service.nama}</div>
                            <div className="text-sm text-gray-500">
                              Rp{service.harga_jual.toLocaleString('id-ID')}
                            </div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </ModalContent>
                </Modal>

                <Modal open={showCustomerDialog} onOpenChange={setShowCustomerDialog}>
                  <ModalTrigger asChild>
                    <Button variant="outline" className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Pelanggan
                    </Button>
                  </ModalTrigger>
                  <ModalContent size="lg" className="max-h-[80vh] overflow-y-auto">
                    <ModalHeader>
                      <Title>Pilih Pelanggan</Title>
                    </ModalHeader>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {filteredCustomers.map(customer => (
                        <Button
                          key={customer.id}
                          variant={selectedCustomer?.id === customer.id ? "default" : "outline"}
                          className="justify-start h-auto p-3"
                          onClick={() => {
                            setSelectedCustomer(customer);
                            setShowCustomerDialog(false);
                          }}
                        >
                          <div className="text-left">
                            <div className="font-medium">{customer.nama}</div>
                            <div className="text-sm text-gray-500">
                              {customer.no_kendaraan && `${customer.no_kendaraan} | `}
                              {customer.no_hp}
                            </div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </ModalContent>
                </Modal>
              </div>

              {/* Selected Customer */}
              {selectedCustomer && (
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-blue-600" />
                    <span className="font-medium">{selectedCustomer.nama}</span>
                    {selectedCustomer.no_kendaraan && (
                      <span className="text-sm text-gray-600">| {selectedCustomer.no_kendaraan}</span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedCustomer(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </CardContent>
          </ResponsiveCard>

          {/* Cart Items */}
          <ResponsiveCard className="flex-1 overflow-hidden flex flex-col">
            <CardHeader className="flex-shrink-0 pb-3">
              <CardTitle className="responsive-text">Item Keranjang</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto">
              {cart.length === 0 ? (
                <div className="text-center py-8 text-gray-500 responsive-text">
                  Keranjang masih kosong
                </div>
              ) : (
                <div className="space-y-2">
                  {cart.map(item => (
                    <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 border rounded-lg gap-2">
                      <div className="flex-1">
                        <div className="responsive-text font-medium">{item.item.nama}</div>
                        <div className="responsive-text text-gray-500">
                          Rp{item.harga.toLocaleString('id-ID')} x {item.quantity}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2">
                        <div className="text-right">
                          <div className="responsive-text font-medium">
                            Rp{item.subtotal.toLocaleString('id-ID')}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="h-8 w-8 p-0"
                          >
                            -
                          </Button>
                          <span className="w-6 sm:w-8 text-center responsive-text">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="h-8 w-8 p-0"
                          >
                            +
                          </Button>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeFromCart(item.id)}
                          className="h-8 w-8 p-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </ResponsiveCard>
        </div>

        {/* Right side - Payment */}
        <div className="lg:flex-initial lg:w-1/3 xl:w-1/4 space-y-4">
          <ResponsiveCard>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 responsive-text">
                  <Calculator className="h-5 w-5" />
                  Pembayaran
                </CardTitle>
                <Badge className={getTransactionStatus().color}>
                  {getTransactionStatus().text}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="responsive-text">Subtotal:</span>
                  <span className="responsive-text font-medium">
                    Rp{subtotal.toLocaleString('id-ID')}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between font-bold">
                  <span className="responsive-text">Total:</span>
                  <span className="responsive-text">Rp{subtotal.toLocaleString('id-ID')}</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="responsive-text font-medium">Jumlah Pembayaran:</label>
                <Input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="0"
                  className="responsive-text"
                />
              </div>

              {payment > 0 && (
                <div className="space-y-2">
                  {isShortPayment && (
                    <div className="text-sm text-yellow-600">
                      Kurang bayar: Rp{(subtotal - payment).toLocaleString('id-ID')}
                    </div>
                  )}
                  {isPaid && (
                    <div className="text-sm text-green-600">
                      Kembalian: Rp{change.toLocaleString('id-ID')}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    // Generate transaction number for preview
                    if (!transactionNumber) {
                      setTransactionNumber(generateTransactionNumber());
                    }
                    setShowReceiptDialog(true);
                  }}
                  disabled={cart.length === 0}
                  className="responsive-button"
                >
                  <Receipt className="h-4 w-4 mr-2" />
                  <span className="responsive-text">Pratinjau</span>
                </Button>
                <Button
                  onClick={handlePayment}
                  disabled={cart.length === 0}
                  className="responsive-button"
                >
                  <CreditCard className="h-4 w-4 mr-2" />
                  <span className="responsive-text">Bayar</span>
                </Button>
              </div>
            </CardContent>
          </ResponsiveCard>
        </div>
      </div>

      {/* Receipt Preview Dialog */}
      <Modal open={showReceiptDialog} onOpenChange={(open) => {
        setShowReceiptDialog(open);
        if (!open) {
          clearReceiptData();
        }
      }}>
        <ModalContent size="md">
          <ModalHeader>
            <ModalTitle className="responsive-text">Pratinjau Struk</ModalTitle>
          </ModalHeader>
          <div className="space-y-4">
            <div className="text-center space-y-2">
              <h2 className="text-lg font-bold">{storeSettings.store_name}</h2>
              <p className="text-sm text-gray-600">{storeSettings.store_address}</p>
              {storeSettings.store_phone && (
                <p className="text-sm text-gray-600">Telp: {storeSettings.store_phone}</p>
              )}
            </div>
            
            <Separator />
            
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span>No: {receiptData?.transactionNumber || transactionNumber || generateTransactionNumber()}</span>
                <span>{new Date().toLocaleDateString('id-ID')}</span>
              </div>
              {(receiptData?.customer || selectedCustomer) && (
                <div className="text-sm">
                  <p>Pelanggan: {(receiptData?.customer || selectedCustomer)?.nama}</p>
                  {(receiptData?.customer || selectedCustomer)?.no_kendaraan && (
                    <p>Kendaraan: {(receiptData?.customer || selectedCustomer)?.no_kendaraan}</p>
                  )}
                </div>
              )}
            </div>
            
            <Separator />
            
            <div className="space-y-1">
              {(receiptData?.cart || cart).map(item => (
                <div key={item.id} className="flex justify-between text-sm">
                  <div>
                    <p>{item.item.nama}</p>
                    <p className="text-gray-600">{item.quantity} x Rp{item.harga.toLocaleString('id-ID')}</p>
                  </div>
                  <span>Rp{item.subtotal.toLocaleString('id-ID')}</span>
                </div>
              ))}
            </div>
            
            <Separator />
            
            <div className="space-y-1">
              <div className="flex justify-between font-bold">
                <span>Total:</span>
                <span>Rp{(receiptData?.subtotal || subtotal).toLocaleString('id-ID')}</span>
              </div>
              {(receiptData?.payment || payment) > 0 && (
                <>
                  <div className="flex justify-between">
                    <span>Dibayar:</span>
                    <span>Rp{(receiptData?.payment || payment).toLocaleString('id-ID')}</span>
                  </div>
                  {(receiptData?.payment || payment) >= (receiptData?.subtotal || subtotal) && (
                    <div className="flex justify-between">
                      <span>Kembalian:</span>
                      <span>Rp{((receiptData?.payment || payment) - (receiptData?.subtotal || subtotal)).toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  {(receiptData?.payment || payment) > 0 && (receiptData?.payment || payment) < (receiptData?.subtotal || subtotal) && (
                    <div className="flex justify-between text-yellow-600">
                      <span>Kurang Bayar:</span>
                      <span>Rp{((receiptData?.subtotal || subtotal) - (receiptData?.payment || payment)).toLocaleString('id-ID')}</span>
                    </div>
                  )}
                </>
              )}
              <div className="text-center text-sm font-medium">
                Status: {(receiptData?.payment || payment) === 0 ? 'Belum dibayar' :
                         (receiptData?.payment || payment) < (receiptData?.subtotal || subtotal) ? 'Kurang bayar' : 'Lunas'}
              </div>
            </div>
            
            <Separator />
            
            <div className="text-center space-y-1">
              <p className="text-sm">{storeSettings.struk_header}</p>
              <p className="text-sm text-gray-600">{storeSettings.struk_footer}</p>
            </div>
          </div>
        </ModalContent>
      </Modal>
      
      {/* Barcode Scanner Dialog */}
      <BarcodeScannerDialog
        open={showBarcodeDialog}
        onOpenChange={setShowBarcodeDialog}
        onProductFound={handleBarcodeProductFound}
      />
      
      {/* Search Results Popup */}
      <SearchResultsPopup
        isOpen={showSearchResults}
        onClose={() => setShowSearchResults(false)}
        searchQuery={searchQuery}
        products={products}
        services={services}
        customers={customers}
        onAddProduct={handleAddProductFromSearch}
        onAddService={handleAddServiceFromSearch}
        onSelectCustomer={handleSelectCustomerFromSearch}
        selectedCustomer={selectedCustomer}
      />
    </div>
  </ResponsiveLayout>
);
}

function Title({ children }: { children: React.ReactNode }) {
  return <ModalTitle>{children}</ModalTitle>;
}