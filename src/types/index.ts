// User and Authentication Types
export interface User {
  id: string;
  email: string;
  name?: string;
}

export interface Role {
  id: string;
  name: 'owner' | 'karyawan';
  pin_hash: string;
  tenant_id: string;
}

export interface Tenant {
  id: string;
  name: string;
}

// Product Types
export interface Product {
  id: string;
  tenant_id: string;
  nama: string;
  barcode?: string;
  harga_beli: number;
  harga_jual: number;
  supplier?: string;
  tags: string[];
  gambar_url?: string;
  deskripsi?: string;
  stok: number;
  stok_minimum?: number | null;
  stok_kritis?: number | null;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

// Service Types
export interface Service {
  id: string;
  tenant_id: string;
  nama: string;
  harga_beli: number;
  harga_jual: number;
  keterangan?: string;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

// Customer Types
export interface Customer {
  id: string;
  tenant_id: string;
  nama: string;
  no_kendaraan?: string;
  no_hp?: string;
  alamat?: string;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

// Transaction Types
export interface Transaction {
  id: string;
  tenant_id: string;
  nomor_transaksi: string;
  customer_id?: string;
  total_harga: number;
  total_dibayar: number;
  status: 'belum_dibayar' | 'kurang_bayar' | 'lunas';
  tanggal: string;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

export interface TransactionItem {
  id: string;
  tenant_id: string;
  transaction_id: string;
  type: 'product' | 'service';
  item_id: string;
  nama: string;
  harga: number;
  quantity: number;
  subtotal: number;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

export interface Payment {
  id: string;
  tenant_id: string;
  transaction_id: string;
  amount: number;
  tanggal: string;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

// Stock Types
export interface StockMovement {
  id: string;
  tenant_id: string;
  product_id: string;
  jenis: 'MASUK' | 'JUAL';
  quantity: number;
  tanggal: string;
  keterangan?: string;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

// Sync Types
export interface Device {
  id: string;
  tenant_id: string;
  device_id: string;
  name: string;
  last_sync?: string;
  server_seq?: number;
  updated_at?: string;
  is_deleted?: boolean;
  deleted_at?: string;
}

export interface AppliedChange {
  id: string;
  device_id: string;
  client_row_id: string;
  client_rev: number;
  operation: 'upsert' | 'delete';
  table_name: string;
  payload: any;
  server_seq?: number;
  applied_at?: string;
}

// Cart Types
export interface CartItem {
  id: string;
  type: 'product' | 'service';
  item: Product | Service;
  quantity: number;
  harga: number;
  subtotal: number;
}

// Receipt Types
export interface Receipt {
  header: string;
  nomor_transaksi: string;
  tanggal: string;
  nama_pelanggan?: string;
  no_kendaraan?: string;
  items: ReceiptItem[];
  total_harga: number;
  total_dibayar: number;
  kembalian?: number;
  kurang_bayar?: number;
  status: string;
  footer: string;
}

export interface ReceiptItem {
  nama: string;
  quantity: number;
  harga: number;
  subtotal: number;
}

// Settings Types
export interface AppSettings {
  tenant_id: string;
  struk_header: string;
  struk_footer: string;
  paper_width: 58 | 80;
  owner_pin_hash: string;
  karyawan_pin_hash: string;
  bluetooth_printer?: string;
  
  // Store information
  store_name?: string;
  store_phone?: string;
  store_email?: string;
  store_website?: string;
  store_address?: string;
  
  // Transaction settings
  tax_rate?: number;
  currency?: string;
  
  // Sync settings
  auto_sync?: boolean;
  sync_interval?: number;
  sync_url?: string;
  sync_key?: string;
  
  // UI preferences
  dark_mode?: boolean;
  compact_mode?: boolean;
  notifications?: boolean;
  
  // Metadata
  updated_at?: string;
}

// Filter and Search Types
export interface DateFilter {
  start_date: string;
  end_date: string;
}

export interface TransactionFilter {
  status?: 'semua' | 'belum_dibayar' | 'kurang_bayar' | 'lunas';
  customer_id?: string;
  date_filter?: DateFilter;
}

// Chart Data Types
export interface SalesChartData {
  date: string;
  total: number;
}

export interface TopItemData {
  id: string;
  nama: string;
  total_quantity: number;
  total_revenue: number;
}

// API Response Types
export interface ApiResponse<T> {
  data: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  has_more: boolean;
  cursor?: string;
}