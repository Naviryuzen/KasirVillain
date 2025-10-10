import { useState, useEffect, useCallback } from 'react';
import { syncDb } from '@/lib/db/sync-wrapper';
import { syncManager } from '@/lib/sync/sync-manager';

/**
 * Hook for accessing tenant-scoped data with automatic account separation
 * This hook ensures that all data operations are properly scoped to the current tenant
 */
export function useTenantData<T>(
  tableName: keyof Pick<typeof syncDb, 'products' | 'services' | 'customers' | 'transactions'>,
  options?: {
    filter?: (item: T) => boolean;
    orderBy?: string;
    limit?: number;
  }
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);

  // Get current tenant ID
  useEffect(() => {
    const currentTenantId = syncManager().getTenantId();
    setTenantId(currentTenantId);
    
    if (!currentTenantId) {
      setError('User not authenticated');
      setLoading(false);
    }
  }, []);

  // Load data
  const loadData = useCallback(async () => {
    if (!tenantId) return;
    
    try {
      setLoading(true);
      setError(null);
      
      let query = syncDb[tableName] as any;
      
      // Apply filter if provided
      if (options?.filter) {
        query = query.filter(options.filter);
      }
      
      // Apply ordering if provided
      if (options?.orderBy) {
        query = query.orderBy(options.orderBy);
      }
      
      // Apply limit if provided
      if (options?.limit) {
        query = query.limit(options.limit);
      }
      
      const result = await query.toArray();
      setData(result);
    } catch (err) {
      console.error(`Error loading ${tableName}:`, err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [tableName, tenantId, options]);

  // Initial load and reload when dependencies change
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Add item
  const addItem = useCallback(async (item: Partial<T>) => {
    if (!tenantId) throw new Error('User not authenticated');
    
    try {
      // Ensure tenant_id is included
      const itemWithTenant = {
        ...item,
        tenant_id: tenantId
      };
      
      const id = await (syncDb[tableName] as any).add(itemWithTenant);
      
      // Reload data
      await loadData();
      
      return id;
    } catch (err) {
      console.error(`Error adding to ${tableName}:`, err);
      throw err;
    }
  }, [tableName, tenantId, loadData]);

  // Update item
  const updateItem = useCallback(async (id: string, changes: Partial<T>) => {
    if (!tenantId) throw new Error('User not authenticated');
    
    try {
      await (syncDb[tableName] as any).update(id, changes);
      
      // Reload data
      await loadData();
      
      return true;
    } catch (err) {
      console.error(`Error updating ${tableName}:`, err);
      throw err;
    }
  }, [tableName, tenantId, loadData]);

  // Delete item
  const deleteItem = useCallback(async (id: string) => {
    if (!tenantId) throw new Error('User not authenticated');
    
    try {
      await (syncDb[tableName] as any).delete(id);
      
      // Reload data
      await loadData();
      
      return true;
    } catch (err) {
      console.error(`Error deleting from ${tableName}:`, err);
      throw err;
    }
  }, [tableName, tenantId, loadData]);

  return {
    data,
    loading,
    error,
    tenantId,
    addItem,
    updateItem,
    deleteItem,
    refresh: loadData
  };
}

/**
 * Hook for accessing tenant-scoped app settings
 */
export function useTenantSettings() {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);

  // Get current tenant ID
  useEffect(() => {
    const currentTenantId = syncManager().getTenantId();
    setTenantId(currentTenantId);
    
    if (!currentTenantId) {
      setError('User not authenticated');
      setLoading(false);
    }
  }, []);

  // Load settings
  const loadSettings = useCallback(async () => {
    if (!tenantId) return;
    
    try {
      setLoading(true);
      setError(null);
      
      const result = await syncDb.getAppSettings();
      setSettings(result);
    } catch (err) {
      console.error('Error loading settings:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  // Initial load and reload when dependencies change
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Save settings
  const saveSettings = useCallback(async (newSettings: any) => {
    if (!tenantId) throw new Error('User not authenticated');
    
    try {
      const result = await syncDb.saveAppSettings(newSettings);
      setSettings(result);
      return result;
    } catch (err) {
      console.error('Error saving settings:', err);
      throw err;
    }
  }, [tenantId]);

  return {
    settings,
    loading,
    error,
    tenantId,
    saveSettings,
    refresh: loadSettings
  };
}

/**
 * Hook for generating tenant-scoped reports
 */
export function useTenantReports() {
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);

  // Get current tenant ID
  useEffect(() => {
    const currentTenantId = syncManager().getTenantId();
    setTenantId(currentTenantId);
    
    if (!currentTenantId) {
      setError('User not authenticated');
      setLoading(false);
    }
  }, []);

  // Generate report
  const generateReport = useCallback(async (reportType: string, dateRange?: { start: string; end: string }) => {
    if (!tenantId) throw new Error('User not authenticated');
    
    try {
      setLoading(true);
      setError(null);
      
      // Get tenant-scoped data
      const transactions = await syncDb.transactions.toArray();
      const products = await syncDb.products.toArray();
      const services = await syncDb.services.toArray();
      const customers = await syncDb.customers.toArray();
      
      // Filter by date range if provided
      let filteredTransactions = transactions;
      if (dateRange) {
        const startDate = new Date(dateRange.start);
        const endDate = new Date(dateRange.end);
        filteredTransactions = transactions.filter(t => {
          const transactionDate = new Date(t.tanggal);
          return transactionDate >= startDate && transactionDate <= endDate;
        });
      }
      
      // Generate report based on type
      let result;
      switch (reportType) {
        case 'sales':
          result = generateSalesReport(filteredTransactions, products, services);
          break;
        case 'inventory':
          result = generateInventoryReport(products, services);
          break;
        case 'customers':
          result = generateCustomerReport(filteredTransactions, customers);
          break;
        default:
          throw new Error(`Unknown report type: ${reportType}`);
      }
      
      setReportData(result);
      return result;
    } catch (err) {
      console.error('Error generating report:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  return {
    reportData,
    loading,
    error,
    tenantId,
    generateReport
  };
}

// Helper functions for report generation
function generateSalesReport(transactions: any[], products: any[], services: any[]) {
  // Calculate total sales
  const totalSales = transactions.reduce((sum, t) => sum + (t.total_harga || 0), 0);
  
  // Calculate sales by product
  const productSales = transactions
    .filter(t => t.items && Array.isArray(t.items))
    .flatMap(t => t.items)
    .filter(item => item.type === 'product')
    .reduce((acc, item) => {
      const product = products.find(p => p.id === item.item_id);
      if (!product) return acc;
      
      const existing = acc.find((p: any) => p.id === item.item_id);
      if (existing) {
        existing.quantity += item.quantity || 0;
        existing.total += (item.harga || 0) * (item.quantity || 0);
      } else {
        acc.push({
          id: item.item_id,
          name: product.nama,
          quantity: item.quantity || 0,
          total: (item.harga || 0) * (item.quantity || 0)
        });
      }
      
      return acc;
    }, [])
    .sort((a: any, b: any) => b.total - a.total);
  
  // Calculate sales by service
  const serviceSales = transactions
    .filter(t => t.items && Array.isArray(t.items))
    .flatMap(t => t.items)
    .filter(item => item.type === 'service')
    .reduce((acc, item) => {
      const service = services.find(s => s.id === item.item_id);
      if (!service) return acc;
      
      const existing = acc.find((s: any) => s.id === item.item_id);
      if (existing) {
        existing.quantity += item.quantity || 0;
        existing.total += (item.harga || 0) * (item.quantity || 0);
      } else {
        acc.push({
          id: item.item_id,
          name: service.nama,
          quantity: item.quantity || 0,
          total: (item.harga || 0) * (item.quantity || 0)
        });
      }
      
      return acc;
    }, [])
    .sort((a: any, b: any) => b.total - a.total);
  
  return {
    totalSales,
    transactionCount: transactions.length,
    productSales,
    serviceSales,
    generatedAt: new Date().toISOString()
  };
}

function generateInventoryReport(products: any[], services: any[]) {
  return {
    products: products.map(p => ({
      id: p.id,
      name: p.nama,
      stock: p.stok || 0,
      buyPrice: p.harga_beli || 0,
      sellPrice: p.harga_jual || 0,
      value: (p.stok || 0) * (p.harga_beli || 0)
    })),
    services: services.map(s => ({
      id: s.id,
      name: s.nama,
      price: s.harga || 0
    })),
    generatedAt: new Date().toISOString()
  };
}

function generateCustomerReport(transactions: any[], customers: any[]) {
  // Calculate total spent by each customer
  const customerSpending = customers.map(c => {
    const customerTransactions = transactions.filter(t => t.customer_id === c.id);
    const totalSpent = customerTransactions.reduce((sum, t) => sum + (t.total_harga || 0), 0);
    
    return {
      id: c.id,
      name: c.nama,
      phone: c.no_hp,
      transactionCount: customerTransactions.length,
      totalSpent,
      avgTransactionValue: customerTransactions.length > 0 ? totalSpent / customerTransactions.length : 0
    };
  }).sort((a, b) => b.totalSpent - a.totalSpent);
  
  return {
    customers: customerSpending,
    totalCustomers: customers.length,
    generatedAt: new Date().toISOString()
  };
}