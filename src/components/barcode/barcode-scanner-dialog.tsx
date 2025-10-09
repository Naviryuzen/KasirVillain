'use client';

import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Camera, Keyboard, Search, X } from 'lucide-react';
import { useBarcodeScanner, lookupProductByBarcode } from '@/lib/barcode/barcode-scanner';
import { Product } from '@/types';


interface BarcodeScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onProductFound: (product: Product) => void;
}

export function BarcodeScannerDialog({ open, onOpenChange, onProductFound }: BarcodeScannerDialogProps) {
  const [scannerType, setScannerType] = useState<'camera' | 'manual'>('camera');
  const [manualBarcode, setManualBarcode] = useState('');
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  
  const {
    videoRef,
    isScanning,
    barcode,
    error,
    startScanning,
    stopScanning,
    scanBarcode,
    isSupported
  } = useBarcodeScanner(scannerType);

  // Handle barcode scan result
  useEffect(() => {
    if (barcode) {
      handleBarcodeLookup(barcode);
    }
  }, [barcode]);

  const handleBarcodeLookup = async (code: string) => {
    setIsSearching(true);
    setSearchError(null);
    
    try {
      const product = await lookupProductByBarcode(code);
      
      if (product) {
        setScannedProduct(product);
      } else {
        setSearchError('Produk tidak ditemukan untuk barcode ini');
        setScannedProduct(null);
      }
    } catch (err) {
      setSearchError('Gagal mencari produk');
      setScannedProduct(null);
    } finally {
      setIsSearching(false);
    }
  };

  const handleScanBarcode = async () => {
    if (scannerType === 'manual') {
      if (manualBarcode.trim()) {
        await handleBarcodeLookup(manualBarcode.trim());
      }
    } else {
      const scannedCode = await scanBarcode();
      if (scannedCode) {
        await handleBarcodeLookup(scannedCode);
      }
    }
  };

  const handleAddToCart = () => {
    if (scannedProduct) {
      onProductFound(scannedProduct);
      handleClose();
    }
  };

  const handleClose = () => {
    stopScanning();
    setScannedProduct(null);
    setManualBarcode('');
    setSearchError(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Pindai Barcode Produk</DialogTitle>
          <DialogDescription>
            Gunakan kamera atau masukkan barcode secara manual untuk mencari produk
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Tab Navigation */}
          <div className="flex space-x-1 rounded-lg bg-muted p-1 text-muted-foreground mb-4">
            <button
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
                scannerType === 'camera' ? 'bg-background text-foreground shadow-sm' : ''
              }`}
              onClick={() => setScannerType('camera')}
              disabled={!isSupported}
            >
              <Camera className="mr-2 h-4 w-4" />
              Kamera
            </button>
            <button
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ${
                scannerType === 'manual' ? 'bg-background text-foreground shadow-sm' : ''
              }`}
              onClick={() => setScannerType('manual')}
            >
              <Keyboard className="mr-2 h-4 w-4" />
              Manual
            </button>
          </div>
          
          {/* Camera Scanner */}
          {scannerType === 'camera' && (
            <div className="space-y-4">
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3">
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}
              
              {!isSupported && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                  <p className="text-sm text-yellow-600">
                    Kamera tidak didukung pada perangkat ini. Gunakan mode manual.
                  </p>
                </div>
              )}
              
              {isSupported && (
                <div className="relative">
                  <video
                    ref={videoRef}
                    className="w-full h-64 bg-black rounded-md object-cover"
                    autoPlay
                    playsInline
                  />
                  
                  {isScanning && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-48 h-48 border-2 border-white rounded-lg relative">
                        <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-white"></div>
                        <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-white"></div>
                        <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-white"></div>
                        <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-white"></div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              
              <div className="flex gap-2">
                {!isScanning ? (
                  <Button 
                    onClick={startScanning} 
                    className="flex-1"
                    disabled={!isSupported}
                  >
                    <Search className="mr-2 h-4 w-4" />
                    Mulai Pindai
                  </Button>
                ) : (
                  <Button 
                    onClick={stopScanning} 
                    className="flex-1"
                    variant="outline"
                  >
                    <X className="mr-2 h-4 w-4" />
                    Berhenti
                  </Button>
                )}
              </div>
            </div>
          )}
          
          {/* Manual Scanner */}
          {scannerType === 'manual' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="manual-barcode">Barcode</Label>
                <Input
                  id="manual-barcode"
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                  placeholder="Masukkan barcode produk"
                  onKeyPress={(e) => e.key === 'Enter' && handleScanBarcode()}
                />
              </div>
              
              <Button 
                onClick={handleScanBarcode} 
                className="w-full"
                disabled={!manualBarcode.trim() || isSearching}
              >
                <Search className="mr-2 h-4 w-4" />
                Cari Produk
              </Button>
            </div>
          )}
          
          {isSearching && (
            <div className="flex items-center justify-center p-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              <span className="ml-2 text-sm">Mencari produk...</span>
            </div>
          )}
          
          {searchError && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <p className="text-sm text-red-600">{searchError}</p>
            </div>
          )}
          
          {scannedProduct && (
            <div className="border rounded-md p-4 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-medium">{scannedProduct.nama}</h3>
                  <p className="text-sm text-muted-foreground">Barcode: {scannedProduct.barcode}</p>
                </div>
                <Badge variant={scannedProduct.stok <= (scannedProduct.stok_kritis || 0) ? "destructive" : "default"}>
                  Stok: {scannedProduct.stok}
                </Badge>
              </div>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Harga Jual:</span>
                  <p className="font-medium">Rp {scannedProduct.harga_jual.toLocaleString('id-ID')}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Supplier:</span>
                  <p className="font-medium">{scannedProduct.supplier}</p>
                </div>
              </div>
              
              <Button onClick={handleAddToCart} className="w-full">
                Tambah ke Keranjang
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}