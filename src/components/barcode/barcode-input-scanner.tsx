'use client';

import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Camera, Keyboard, Search, X, Check } from 'lucide-react';
import { useBarcodeScanner } from '@/lib/barcode/barcode-scanner';

interface BarcodeInputScannerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBarcodeScanned: (barcode: string) => void;
}

export function BarcodeInputScanner({ open, onOpenChange, onBarcodeScanned }: BarcodeInputScannerProps) {
  const [scannerType, setScannerType] = useState<'camera' | 'manual'>('camera');
  const [manualBarcode, setManualBarcode] = useState('');
  const [scannedBarcode, setScannedBarcode] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const {
    videoRef,
    isScanning: isCameraScanning,
    barcode: cameraBarcode,
    error: cameraError,
    startScanning,
    stopScanning,
    scanBarcode,
    isSupported
  } = useBarcodeScanner(scannerType);

  // Handle barcode scan result
  useEffect(() => {
    if (cameraBarcode) {
      setScannedBarcode(cameraBarcode);
      setIsScanning(false);
      stopScanning();
      setError(null);
    }
  }, [cameraBarcode]);

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setScannedBarcode(null);
      setManualBarcode('');
      setError(null);
      setIsScanning(false);
    }
  }, [open]);

  const handleScanBarcode = async () => {
    if (scannerType === 'manual') {
      if (manualBarcode.trim()) {
        setScannedBarcode(manualBarcode.trim());
        setError(null);
      }
    } else {
      setIsScanning(true);
      setError(null);
      const scannedCode = await scanBarcode();
      if (scannedCode) {
        setScannedBarcode(scannedCode);
        setIsScanning(false);
      } else {
        setError('Gagal memindai barcode. Coba lagi.');
        setIsScanning(false);
      }
    }
  };

  const handleConfirmBarcode = () => {
    if (scannedBarcode) {
      onBarcodeScanned(scannedBarcode);
      handleClose();
    }
  };

  const handleClose = () => {
    stopScanning();
    setScannedBarcode(null);
    setManualBarcode('');
    setError(null);
    setIsScanning(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Pindai Barcode</DialogTitle>
          <DialogDescription>
            Gunakan kamera atau masukkan barcode secara manual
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
              {cameraError && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3">
                  <p className="text-sm text-red-600">{cameraError}</p>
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
                   
                  {isCameraScanning && (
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
                {!isCameraScanning ? (
                  <Button 
                    onClick={() => {
                      startScanning();
                      setIsScanning(true);
                    }} 
                    className="flex-1"
                    disabled={!isSupported}
                  >
                    <Search className="mr-2 h-4 w-4" />
                    Mulai Pindai
                  </Button>
                ) : (
                  <Button 
                    onClick={() => {
                      stopScanning();
                      setIsScanning(false);
                    }} 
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
                  placeholder="Masukkan barcode"
                  onKeyPress={(e) => e.key === 'Enter' && handleScanBarcode()}
                />
              </div>
              
              <Button 
                onClick={handleScanBarcode} 
                className="w-full"
                disabled={!manualBarcode.trim()}
              >
                <Search className="mr-2 h-4 w-4" />
                Gunakan Barcode
              </Button>
            </div>
          )}
          
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}
          
          {scannedBarcode && (
            <div className="border rounded-md p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Check className="h-5 w-5 text-green-600" />
                <h3 className="font-medium">Barcode Dipindai</h3>
              </div>
              <div className="bg-gray-50 p-3 rounded-md">
                <p className="font-mono text-sm">{scannedBarcode}</p>
              </div>
              <div className="flex gap-2">
                <Button onClick={handleConfirmBarcode} className="flex-1">
                  Gunakan Barcode Ini
                </Button>
                <Button onClick={() => setScannedBarcode(null)} variant="outline">
                  Pindai Ulang
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}