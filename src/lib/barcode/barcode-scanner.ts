'use client';

import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Product } from '@/types';
import { syncDb } from '@/lib/db/sync-wrapper';

// Barcode scanner interface
export interface BarcodeScanner {
  start: (onDetected?: (code: string) => void) => Promise<void>;
  stop: () => void;
  scan: () => Promise<string | null>;
  isSupported: () => boolean;
}

// Camera-based barcode scanner
export class CameraBarcodeScanner implements BarcodeScanner {
  private videoRef: React.RefObject<HTMLVideoElement> | null = null;
  private reader: BrowserMultiFormatReader | null = null;
  private controls: IScannerControls | null = null;
  private scanning = false;
  private lastDetected: string | null = null;
  private onDetected: ((code: string) => void) | null = null;
  private pendingResolvers: Array<(value: string | null) => void> = [];

  constructor(videoRef: React.RefObject<HTMLVideoElement>) {
    this.videoRef = videoRef;
  }

  private createReader(): BrowserMultiFormatReader {
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.CODE_93,
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.QR_CODE,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.ITF,
      BarcodeFormat.DATA_MATRIX,
    ]);

    return new BrowserMultiFormatReader(hints);
  }

  async start(onDetected?: (code: string) => void): Promise<void> {
    if (!this.videoRef?.current) {
      throw new Error('Elemen video belum siap untuk pemindaian');
    }

    if (!this.isSupported()) {
      throw new Error('Perangkat ini tidak mendukung akses kamera untuk pemindaian barcode');
    }

    if (this.scanning) {
      this.onDetected = onDetected ?? this.onDetected;
      return;
    }

    this.reader = this.createReader();
    this.scanning = true;
    this.lastDetected = null;
    this.onDetected = onDetected ?? null;

    try {
      this.controls = await this.reader.decodeFromVideoDevice(
        undefined,
        this.videoRef.current,
        (result, error) => {
          if (result) {
            const text = result.getText();
            this.lastDetected = text;

            // Resolve any pending promises waiting for a result
            this.pendingResolvers.forEach(resolve => resolve(text));
            this.pendingResolvers = [];

            if (this.onDetected) {
              this.onDetected(text);
            }

            this.cleanup(false);
          } else if (error && error.name !== 'NotFoundException') {
            console.error('Barcode scanning error:', error);
          }
        }
      );
    } catch (error) {
      this.cleanup(true);
      const message =
        error instanceof Error ? error.message : 'Tidak dapat mengakses kamera untuk pemindaian barcode';
      throw new Error(message);
    }
  }

  private cleanup(resolvePending: boolean) {
    if (this.controls) {
      this.controls.stop();
      this.controls = null;
    }

    if (this.reader) {
      // No reset() in @zxing/browser; stopping via controls and media tracks is sufficient.
      this.reader = null;
    }

    if (this.videoRef?.current) {
      const stream = this.videoRef.current.srcObject as MediaStream | null;
      stream?.getTracks().forEach(track => track.stop());
      this.videoRef.current.srcObject = null;
    }

    this.scanning = false;

    if (resolvePending) {
      this.pendingResolvers.forEach(resolve => resolve(null));
      this.pendingResolvers = [];
    }
  }

  stop(): void {
    this.cleanup(true);
    this.onDetected = null;
  }

  async scan(): Promise<string | null> {
    if (this.lastDetected) {
      const result = this.lastDetected;
      this.lastDetected = null;
      return result;
    }

    if (!this.scanning) {
      await this.start(this.onDetected ?? undefined);
    }

    return new Promise(resolve => {
      this.pendingResolvers.push(resolve);
    });
  }

  isSupported(): boolean {
    if (typeof navigator === 'undefined') {
      return false;
    }

    return !!navigator.mediaDevices?.getUserMedia;
  }
}

// Manual barcode entry
export class ManualBarcodeScanner implements BarcodeScanner {
  async start(): Promise<void> {
    // Tidak ada proses khusus untuk pemindaian manual
  }

  stop(): void {
    // Tidak ada sumber daya yang perlu dibersihkan
  }

  async scan(): Promise<string | null> {
    // Pemindaian manual dikendalikan oleh komponen pemanggil
    return null;
  }

  isSupported(): boolean {
    return true; // Pemindaian manual selalu tersedia
  }
}

// Hook for using barcode scanner
export function useBarcodeScanner(scannerType: 'camera' | 'manual' = 'camera') {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [barcode, setBarcode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanner, setScanner] = useState<BarcodeScanner | null>(null);

  useEffect(() => {
    setBarcode(null);
    setError(null);
    setIsScanning(false);

    if (scannerType === 'camera') {
      const cameraScanner = new CameraBarcodeScanner(videoRef as React.RefObject<HTMLVideoElement>);
      if (cameraScanner.isSupported()) {
        setScanner(cameraScanner);
      } else {
        setError('Camera tidak didukung pada perangkat ini. Gunakan mode manual.');
        setScanner(new ManualBarcodeScanner());
      }
    } else {
      setScanner(new ManualBarcodeScanner());
    }
  }, [scannerType]);

  const startScanning = async () => {
    if (!scanner) return;

    try {
      setError(null);
      setBarcode(null);
      setIsScanning(true);
      await scanner.start((value) => {
        setBarcode(value);
        setIsScanning(false);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai pemindaian barcode');
      setIsScanning(false);
    }
  };

  const stopScanning = () => {
    if (!scanner) return;

    scanner.stop();
    setIsScanning(false);
  };

  const scanBarcode = async () => {
    if (!scanner) return null;

    try {
      setError(null);
      const result = await scanner.scan();
      if (result) {
        setBarcode(result);
        setIsScanning(false);
      }
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memindai barcode');
      return null;
    }
  };

  return {
    videoRef,
    isScanning,
    barcode,
    error,
    startScanning,
    stopScanning,
    scanBarcode,
    isSupported: scanner ? scanner.isSupported() : false
  };
}

// Function to look up product by barcode
export async function lookupProductByBarcode(barcodeValue: string): Promise<Product | null> {
  if (!barcodeValue) {
    return null;
  }

  try {
    const normalized = barcodeValue.trim();
    if (!normalized) {
      return null;
    }

    const product = await syncDb.products
      .where('barcode')
      .equals(normalized)
      .and((item: Product) => item.is_deleted === false)
      .first();

    return product ?? null;
  } catch (error) {
    console.error('Error looking up product by barcode:', error);
    return null;
  }
}
