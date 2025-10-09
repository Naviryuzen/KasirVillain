import Dexie, { Table } from 'dexie';
import { v4 as uuidv4 } from 'uuid';
import {
  Product,
  Service,
  Customer,
  Transaction,
  TransactionItem,
  Payment,
  StockMovement,
  Device,
  AppliedChange,
  AppSettings
} from '@/types';

// Outbox item interface
export interface OutboxItem {
  id: string;
  operation: 'create' | 'update' | 'delete';
  table_name: string;
  record_id: string;
  payload: any;
  client_timestamp: string;
  user_id: string;
  idempotency_key: string;
  retry_count: number;
  last_retry_at?: string;
  status: 'pending' | 'processing' | 'failed' | 'completed';
  error_message?: string;
}

export class POSDatabase extends Dexie {
  // Tables
  products!: Table<Product>;
  services!: Table<Service>;
  customers!: Table<Customer>;
  transactions!: Table<Transaction>;
  transactionItems!: Table<TransactionItem>;
  payments!: Table<Payment>;
  stockMovements!: Table<StockMovement>;
  devices!: Table<Device>;
  appliedChanges!: Table<AppliedChange>;
  appSettings!: Table<AppSettings>;
  outbox!: Table<OutboxItem>;

  constructor() {
    super('POSDatabase');

    // Define schema
    this.version(1).stores({
      products: '++id, tenant_id, nama, barcode, tags, stok, gambar_url, deskripsi, server_seq, updated_at, is_deleted',
      services: '++id, tenant_id, nama, server_seq, updated_at, is_deleted',
      customers: '++id, tenant_id, nama, no_kendaraan, no_hp, server_seq, updated_at, is_deleted',
      transactions: '++id, tenant_id, nomor_transaksi, customer_id, status, tanggal, server_seq, updated_at, is_deleted',
      transactionItems: '++id, tenant_id, transaction_id, type, item_id, server_seq, updated_at, is_deleted',
      payments: '++id, tenant_id, transaction_id, amount, tanggal, server_seq, updated_at, is_deleted',
      stockMovements: '++id, tenant_id, product_id, jenis, quantity, tanggal, server_seq, updated_at, is_deleted',
      devices: '++id, tenant_id, device_id, name, last_sync, server_seq, updated_at, is_deleted',
      appliedChanges: '++id, device_id, client_row_id, client_rev, operation, table_name, server_seq, applied_at',
      appSettings: '++tenant_id, struk_header, struk_footer, paper_width, owner_pin_hash, karyawan_pin_hash, bluetooth_printer, store_name, store_phone, store_email, store_website, store_address, tax_rate, currency, auto_sync, sync_interval, sync_url, sync_key, dark_mode, compact_mode, notifications, updated_at'
    });

    // Add outbox table in version 2
    this.version(2).stores({
      outbox: '++id, operation, table_name, record_id, payload, client_timestamp, user_id, idempotency_key, retry_count, last_retry_at, status, error_message'
    });

    // Handle database upgrades
    this.version(2).upgrade(async (trans) => {
      console.log('🔄 Upgrading database to version 2 (adding outbox table)');
      // No need to manually create the table, Dexie handles it
    });
  }

  // Get current device info
  async getCurrentDevice(): Promise<Device> {
    let device = await this.devices.where('device_id').equals(this.getDeviceId()).first();
    
    if (!device) {
      device = {
        id: uuidv4(),
        tenant_id: '', // Will be set after authentication
        device_id: this.getDeviceId(),
        name: this.getDeviceName(),
        last_sync: new Date().toISOString(),
        server_seq: 0,
        updated_at: new Date().toISOString(),
        is_deleted: false
      };
      await this.devices.add(device);
    }
    
    return device;
  }

  // Update device info
  async updateDevice(deviceId: string, updates: Partial<Device>): Promise<void> {
    await this.devices.where('device_id').equals(deviceId).modify(updates);
  }

  // Get last server sequence for sync
  async getLastServerSeq(): Promise<number> {
    const device = await this.getCurrentDevice();
    return device.server_seq || 0;
  }

  // Update last server sequence after sync
  async updateLastServerSeq(serverSeq: number): Promise<void> {
    await this.updateDevice(this.getDeviceId(), {
      server_seq: serverSeq,
      last_sync: new Date().toISOString()
    });
  }

  // Add change to outbox for sync
  async addChangeToOutbox(
    table: string,
    operation: 'upsert' | 'delete',
    data: any,
    clientRowId: string
  ): Promise<void> {
    const device = await this.getCurrentDevice();
    
    // Get current revision for this row
    const existingChange = await this.appliedChanges
      .where('[device_id+client_row_id]')
      .equals([device.device_id, clientRowId])
      .first();
    
    const clientRev = (existingChange?.client_rev || 0) + 1;
    
    const change: AppliedChange = {
      id: uuidv4(),
      device_id: device.device_id,
      client_row_id: clientRowId,
      client_rev: clientRev,
      operation,
      table_name: table,
      payload: operation === 'delete' ? { id: data.id } : data,
      server_seq: undefined,
      applied_at: undefined
    };
    
    await this.appliedChanges.add(change);
  }

  // Get pending changes for sync
  async getPendingChanges(): Promise<AppliedChange[]> {
    return await this.appliedChanges
      .filter(change => change.server_seq === undefined)
      .toArray();
  }

  // Mark changes as applied
  async markChangesAsApplied(changeIds: string[], serverSeqs: number[]): Promise<void> {
    await this.transaction('rw', this.appliedChanges, async () => {
      for (let i = 0; i < changeIds.length; i++) {
        await this.appliedChanges.update(changeIds[i], {
          server_seq: serverSeqs[i],
          applied_at: new Date().toISOString()
        });
      }
    });
  }

  // Utility methods
  private getDeviceId(): string {
    // Try to get device ID from localStorage or generate a new one
    if (typeof window !== 'undefined') {
      let deviceId = localStorage.getItem('pos_device_id');
      if (!deviceId) {
        deviceId = uuidv4();
        if (deviceId) localStorage.setItem('pos_device_id', deviceId);
      }
      return deviceId || '';
    }
    return uuidv4();
  }

  private getDeviceName(): string {
    if (typeof window !== 'undefined') {
      return `${navigator.platform} - ${navigator.userAgent.split(' ').pop()}`;
    }
    return 'Unknown Device';
  }

  // Check if database has any data
  async hasAnyData(): Promise<boolean> {
    const productCount = await this.products.count();
    const serviceCount = await this.services.count();
    const customerCount = await this.customers.count();
    const transactionCount = await this.transactions.count();
    
    return productCount > 0 || serviceCount > 0 || customerCount > 0 || transactionCount > 0;
  }

  // Add a change to the outbox
  async addToOutbox(
    operation: 'create' | 'update' | 'delete',
    tableName: string,
    recordId: string,
    payload: any,
    userId: string
  ): Promise<void> {
    const outboxItem: OutboxItem = {
      id: uuidv4(),
      operation,
      table_name: tableName,
      record_id: recordId,
      payload,
      client_timestamp: new Date().toISOString(),
      user_id: userId,
      idempotency_key: uuidv4(),
      retry_count: 0,
      status: 'pending'
    };
    
    await this.outbox.add(outboxItem);
  }

  // Get pending outbox items for a user
  async getPendingOutboxItems(userId: string): Promise<OutboxItem[]> {
    return await this.outbox
      .filter(item => item.user_id === userId && item.status === 'pending')
      .sortBy('client_timestamp');
  }

  // Update outbox item status
  async updateOutboxItemStatus(
    id: string,
    status: OutboxItem['status'],
    errorMessage?: string
  ): Promise<void> {
    const updateData: Partial<OutboxItem> = {
      status,
      last_retry_at: new Date().toISOString()
    };
    
    if (errorMessage) {
      updateData.error_message = errorMessage;
    }
    
    await this.outbox.update(id, updateData);
  }

  // Increment retry count for an outbox item
  async incrementOutboxItemRetry(id: string): Promise<void> {
    const item = await this.outbox.get(id);
    if (item) {
      await this.outbox.update(id, {
        retry_count: item.retry_count + 1,
        last_retry_at: new Date().toISOString()
      });
    }
  }

  // Clean up deleted records older than 30 days
  async cleanupDeletedRecords(): Promise<void> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const isoDate = thirtyDaysAgo.toISOString();
    
    await this.transaction('rw', this.products, this.services, this.customers, 
      async () => {
        await this.products.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
        
        await this.services.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
        
        await this.customers.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
        
        await this.transactions.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
        
        await this.transactionItems.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
        
        await this.payments.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
        
        await this.stockMovements.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
        
        await this.devices.filter(item =>
          item.is_deleted === true && item.deleted_at !== undefined && item.deleted_at < isoDate
        ).delete();
      });
  }
}

// Create and export database instance
export const db = new POSDatabase();