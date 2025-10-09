// --- Minimal Web Bluetooth type shims for SSR/Node builds -------------------
// These shims satisfy TypeScript when DOM/Web Bluetooth libs are unavailable.
// If @types/web-bluetooth is installed, these will harmlessly merge.
declare global {
  type BluetoothServiceUUID = number | string;

  interface BluetoothRequestDeviceOptions {
    filters?: Array<{
      services?: BluetoothServiceUUID[];
      name?: string;
      namePrefix?: string;
    }>;
    optionalServices?: BluetoothServiceUUID[];
    acceptAllDevices?: boolean;
  }

  interface BluetoothRemoteGATTServer {
    connected: boolean;
    connect(): Promise<BluetoothRemoteGATTServer>;
    disconnect(): void;
  }

  interface BluetoothDevice {
    id: string;
    name?: string;
    gatt?: BluetoothRemoteGATTServer | null;
  }
}
// ---------------------------------------------------------------------------

'use client';

import { Capacitor } from '@capacitor/core';
import { useState } from 'react';

// Printer interface
export interface BluetoothPrinter {
  id: string;
  name: string;
  address: string;
  connected: boolean;
}

// Print options
export interface PrintOptions {
  fontSize?: 'small' | 'medium' | 'large';
  alignment?: 'left' | 'center' | 'right';
  bold?: boolean;
  underline?: boolean;
  lineBreak?: number;
}

// Receipt item
export interface ReceiptItem {
  name: string;
  quantity: number;
  price: number;
  subtotal?: number;
}

// Receipt data
export interface ReceiptData {
  header?: {
    storeName: string;
    address: string;
    phone: string;
    email?: string;
  };
  transaction: {
    no: string;
    date: Date;
    customer?: string;
    items: ReceiptItem[];
    subtotal: number;
    tax?: number;
    total: number;
    payment?: {
      method: string;
      amount: number;
    };
    change?: number;
  };
  footer?: {
    message: string;
    thankYou: string;
  };
}

type NativePrinterSummary = {
  id: string;
  name: string;
  address?: string;
};

type NativeBluetoothPrinterPlugin = {
  listPrinters: () => Promise<{ printers: NativePrinterSummary[] }>;
  connect: (options: { id: string }) => Promise<void>;
  disconnect: () => Promise<void>;
  print: (options: { content: string; encoding?: 'text' | 'base64' }) => Promise<void>;
};

const getNativeBluetoothPlugin = (): NativeBluetoothPrinterPlugin | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!Capacitor.isNativePlatform()) {
    return null;
  }
  const plugin = (window as any).Capacitor?.Plugins?.BluetoothPrinter;
  return plugin ?? null;
};

type WebBluetoothNavigator = Navigator & {
  bluetooth?: {
    requestDevice: (options: BluetoothRequestDeviceOptions) => Promise<BluetoothDevice>;
  };
};

interface BluetoothRequestDeviceOptions {
  acceptAllDevices?: boolean;
  optionalServices?: string[];
}

// Bluetooth printer service
export class BluetoothPrinterService {
  private printers: BluetoothPrinter[] = [];
  private currentPrinter: BluetoothPrinter | null = null;

  /**
   * Request Bluetooth permission and scan for printers
   * @returns A Promise that resolves to an array of available printers
   */
  async scanForPrinters(): Promise<BluetoothPrinter[]> {
    try {
      const nativePlugin = getNativeBluetoothPlugin();

      if (nativePlugin) {
        const { printers } = await nativePlugin.listPrinters();
        this.printers = printers.map((printer) => ({
          id: printer.id,
          name: printer.name || 'Unknown Printer',
          address: printer.address || printer.id,
          connected: false,
        }));
        return this.printers;
      }

      if (typeof window === 'undefined') {
        throw new Error('Fitur Bluetooth hanya tersedia di sisi klien');
      }

      if (!window.isSecureContext) {
        throw new Error('Web Bluetooth memerlukan HTTPS atau http://localhost. Jalankan aplikasi di origin yang aman atau gunakan aplikasi Android.');
      }

      const navigatorWithBluetooth = navigator as WebBluetoothNavigator;

      if (!navigatorWithBluetooth.bluetooth) {
        throw new Error('Browser ini tidak mendukung Web Bluetooth. Coba gunakan Chrome / Edge berbasis Chromium atau paketkan aplikasi dengan Capacitor.');
      }

      let device: BluetoothDevice;
      try {
        device = await navigatorWithBluetooth.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: ['generic_access', 'device_information'],
        });
      } catch (error) {
        if (error instanceof DOMException) {
          if (error.message?.includes('Bluetooth API globally disabled')) {
            throw new Error('Web Bluetooth dinonaktifkan di browser ini. Aktifkan kembali fitur tersebut atau gunakan aplikasi Android dengan plugin native.');
          }
          if (error.name === 'NotFoundError') {
            throw new Error('Tidak ada perangkat yang dipilih. Pastikan printer dalam mode pairing.');
          }
          if (error.name === 'NotAllowedError') {
            throw new Error('Izin Bluetooth ditolak. Berikan izin akses agar aplikasi dapat menemukan printer.');
          }
        }
        throw error instanceof Error ? error : new Error('Tidak dapat mengakses Web Bluetooth.');
      }

      const fallbackPrinter: BluetoothPrinter = {
        id: device.id,
        name: device.name || 'Unknown Printer',
        address: this.getDeviceAddress(device),
        connected: false,
      };

      this.printers = [fallbackPrinter];
      return this.printers;
    } catch (error) {
      throw new Error(`Failed to scan for printers: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Connect to a Bluetooth printer
   * @param printer - The printer to connect to
   * @returns A Promise that resolves when connected
   */
  async connect(printer: BluetoothPrinter): Promise<void> {
    try {
      const nativePlugin = getNativeBluetoothPlugin();

      if (nativePlugin) {
        await nativePlugin.connect({ id: printer.id });
      } else {
        // In a real implementation, you would establish a connection
        // to the printer using the Web Bluetooth API
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      printer.connected = true;
      this.printers = this.printers.map((item) =>
        item.id === printer.id ? { ...item, connected: true } : { ...item, connected: false }
      );
      this.currentPrinter = { ...printer, connected: true };
    } catch (error) {
      throw new Error(`Failed to connect to printer: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Disconnect from the current printer
   * @returns A Promise that resolves when disconnected
   */
  async disconnect(): Promise<void> {
    if (!this.currentPrinter) return;

    try {
      const nativePlugin = getNativeBluetoothPlugin();

      if (nativePlugin) {
        await nativePlugin.disconnect();
      } else {
        // In a real implementation, you would close the connection
        // to the printer
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      this.printers = this.printers.map((item) => ({ ...item, connected: false }));
      this.currentPrinter = null;
    } catch (error) {
      throw new Error(`Failed to disconnect from printer: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Print a receipt
   * @param receipt - The receipt data to print
   * @param options - Print options
   * @returns A Promise that resolves when printed
   */
  async printReceipt(receipt: ReceiptData, options: PrintOptions = {}): Promise<void> {
    if (!this.currentPrinter || !this.currentPrinter.connected) {
      throw new Error('No printer connected');
    }

    try {
      const receiptText = this.buildReceiptText(receipt, options);
      const nativePlugin = getNativeBluetoothPlugin();

      if (nativePlugin) {
        await nativePlugin.print({ content: receiptText, encoding: 'text' });
      } else {
        // In a real implementation, you would send the text to the printer
        // using the Web Bluetooth API
        console.log('Printing receipt:', receiptText);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      return;
    } catch (error) {
      throw new Error(`Failed to print receipt: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get the current printer
   * @returns The current printer or null
   */
  getCurrentPrinter(): BluetoothPrinter | null {
    return this.currentPrinter;
  }

  /**
   * Get all available printers
   * @returns An array of available printers
   */
  getPrinters(): BluetoothPrinter[] {
    return this.printers;
  }

  /**
   * Build the receipt text
   * @param receipt - The receipt data
   * @param options - Print options
   * @returns The receipt text
   */
  private buildReceiptText(receipt: ReceiptData, options: PrintOptions): string {
    const {
      fontSize = 'medium',
      alignment = 'left',
      bold = false,
      underline = false,
      lineBreak = 1
    } = options;

    let text = '';

    // Header
    if (receipt.header) {
      text += this.centerText(receipt.header.storeName, bold) + '\n';
      text += this.centerText(receipt.header.address) + '\n';
      text += this.centerText(`Telp: ${receipt.header.phone}`) + '\n';
      if (receipt.header.email) {
        text += this.centerText(`Email: ${receipt.header.email}`) + '\n';
      }
      text += '\n';
    }

    // Transaction info
    text += `No: ${receipt.transaction.no}\n`;
    text += `Tanggal: ${receipt.transaction.date.toLocaleDateString('id-ID')}\n`;
    if (receipt.transaction.customer) {
      text += `Pelanggan: ${receipt.transaction.customer}\n`;
    }
    text += '\n';

    // Items
    text += '----------------------------\n';
    receipt.transaction.items.forEach(item => {
      const subtotal = item.subtotal || (item.quantity * item.price);
      text += `${item.name}\n`;
      text += `  ${item.quantity} x Rp${item.price.toLocaleString('id-ID')} = Rp${subtotal.toLocaleString('id-ID')}\n`;
    });
    text += '----------------------------\n';

    // Totals
    text += `Subtotal: Rp${receipt.transaction.subtotal.toLocaleString('id-ID')}\n`;
    if (receipt.transaction.tax) {
      text += `Pajak: Rp${receipt.transaction.tax.toLocaleString('id-ID')}\n`;
    }
    text += `Total: Rp${receipt.transaction.total.toLocaleString('id-ID')}\n`;

    // Payment
    if (receipt.transaction.payment) {
      text += `Pembayaran: ${receipt.transaction.payment.method}\n`;
      text += `Dibayar: Rp${receipt.transaction.payment.amount.toLocaleString('id-ID')}\n`;
      if (receipt.transaction.change) {
        text += `Kembalian: Rp${receipt.transaction.change.toLocaleString('id-ID')}\n`;
      }
    }

    // Footer
    if (receipt.footer) {
      text += '\n';
      text += this.centerText(receipt.footer.message) + '\n';
      text += this.centerText(receipt.footer.thankYou) + '\n';
    }

    // Add line breaks
    for (let i = 0; i < lineBreak; i++) {
      text += '\n';
    }

    return text;
  }

  /**
   * Center text
   * @param text - The text to center
   * @param bold - Whether the text should be bold
   * @returns The centered text
   */
  private centerText(text: string, bold = false): string {
    // In a real implementation, you would calculate the padding
    // based on the printer's character width
    return text;
  }

  /**
   * Get the device address from a Bluetooth device
   * @param device - The Bluetooth device
   * @returns The device address
   */
  private getDeviceAddress(device: any): string {
    // In a real implementation, you would get the actual device address
    // For this demo, we'll use the device ID
    return device.id;
  }
}

// Export a singleton instance
export const bluetoothPrinterService = new BluetoothPrinterService();

/**
 * Hook for using the Bluetooth printer service
 */
export function useBluetoothPrinter() {
  const [printers, setPrinters] = useState<BluetoothPrinter[]>([]);
  const [currentPrinter, setCurrentPrinter] = useState<BluetoothPrinter | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Scan for printers
  const scanPrinters = async () => {
    setIsScanning(true);
    setError(null);

    try {
      const availablePrinters = await bluetoothPrinterService.scanForPrinters();
      setPrinters(availablePrinters);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to scan for printers');
    } finally {
      setIsScanning(false);
    }
  };

  // Connect to a printer
  const connectPrinter = async (printer: BluetoothPrinter) => {
    setIsConnecting(true);
    setError(null);

    try {
      await bluetoothPrinterService.connect(printer);
      setCurrentPrinter(printer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to printer');
    } finally {
      setIsConnecting(false);
    }
  };

  // Disconnect from printer
  const disconnectPrinter = async () => {
    if (!currentPrinter) return;

    try {
      await bluetoothPrinterService.disconnect();
      setCurrentPrinter(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect from printer');
    }
  };

  // Print a receipt
  const printReceipt = async (receipt: ReceiptData, options?: PrintOptions) => {
    if (!currentPrinter) {
      setError('No printer connected');
      return;
    }

    setIsPrinting(true);
    setError(null);

    try {
      await bluetoothPrinterService.printReceipt(receipt, options);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to print receipt');
    } finally {
      setIsPrinting(false);
    }
  };

  return {
    printers,
    currentPrinter,
    isScanning,
    isConnecting,
    isPrinting,
    error,
    scanPrinters,
    connectPrinter,
    disconnectPrinter,
    printReceipt
  };
}

export {};
