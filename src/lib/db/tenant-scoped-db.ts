import { db } from './dexie';
import { syncManager } from '@/lib/sync/sync-manager';

/**
 * Tenant-scoped database wrapper that enforces tenant isolation
 * for all database operations
 */
export class TenantScopedDB {
  private getTenantId(): string {
    const tenantId = syncManager().getTenantId();
    if (!tenantId) {
      throw new Error('User not authenticated or tenant not available');
    }
    return tenantId;
  }

  // Products table with tenant scoping
  products = {
    add: async (product: any) => {
      const tenantId = this.getTenantId();
      const productWithTenant = { ...product, tenant_id: tenantId };
      return db.products.add(productWithTenant);
    },
    update: async (id: string | number, changes: any) => {
      const tenantId = this.getTenantId();
      // First verify the record belongs to the current tenant
      const record = await db.products.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Product not found or access denied');
      }
      return db.products.update(id, changes);
    },
    delete: async (id: string | number) => {
      const tenantId = this.getTenantId();
      // First verify the record belongs to the current tenant
      const record = await db.products.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Product not found or access denied');
      }
      return db.products.delete(id);
    },
    get: async (id: string | number) => {
      const tenantId = this.getTenantId();
      const record = await db.products.get(id);
      if (record && record.tenant_id !== tenantId) {
        return null; // Don't return records from other tenants
      }
      return record;
    },
    where: (index: string) => {
      const tenantId = this.getTenantId();
      // If querying by tenant_id, ensure it matches current tenant
      if (index === 'tenant_id') {
        return db.products.where(index).equals(tenantId);
      }
      // For other indexes, we need to filter results
      return {
        equals: (value: any) => ({
          toArray: async () => {
            const results = await db.products.where(index).equals(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          },
          first: async () => {
            const results = await db.products.where(index).equals(value).toArray();
            return results.find(item => item.tenant_id === tenantId);
          }
        }),
        above: (value: any) => ({
          toArray: async () => {
            const results = await db.products.where(index).above(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        }),
        below: (value: any) => ({
          toArray: async () => {
            const results = await db.products.where(index).below(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        }),
        between: (lower: any, upper: any) => ({
          toArray: async () => {
            const results = await db.products.where(index).between(lower, upper).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        }),
        startsWith: (value: any) => ({
          toArray: async () => {
            const results = await db.products.where(index).startsWith(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        }),
        anyOf: (values: any[]) => ({
          toArray: async () => {
            const results = await db.products.where(index).anyOf(values).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        })
      };
    },
    toArray: async () => {
      const tenantId = this.getTenantId();
      const results = await db.products.toArray();
      return results.filter(item => item.tenant_id === tenantId);
    },
    count: async () => {
      const tenantId = this.getTenantId();
      const results = await db.products.toArray();
      return results.filter(item => item.tenant_id === tenantId).length;
    },
    filter: (filterFn: any) => ({
      toArray: async () => {
        const tenantId = this.getTenantId();
        const results = await db.products.filter(filterFn).toArray();
        return results.filter(item => item.tenant_id === tenantId);
      }
    }),
    orderBy: (index: string) => ({
      toArray: async () => {
        const tenantId = this.getTenantId();
        const results = await db.products.orderBy(index).toArray();
        return results.filter(item => item.tenant_id === tenantId);
      }
    }),
    limit: (count: number) => ({
      toArray: async () => {
        const tenantId = this.getTenantId();
        const results = await db.products.limit(count).toArray();
        return results.filter(item => item.tenant_id === tenantId);
      }
    })
  };

  // Services table with tenant scoping
  services = {
    add: async (service: any) => {
      const tenantId = this.getTenantId();
      const serviceWithTenant = { ...service, tenant_id: tenantId };
      return db.services.add(serviceWithTenant);
    },
    update: async (id: string | number, changes: any) => {
      const tenantId = this.getTenantId();
      const record = await db.services.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Service not found or access denied');
      }
      return db.services.update(id, changes);
    },
    delete: async (id: string | number) => {
      const tenantId = this.getTenantId();
      const record = await db.services.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Service not found or access denied');
      }
      return db.services.delete(id);
    },
    get: async (id: string | number) => {
      const tenantId = this.getTenantId();
      const record = await db.services.get(id);
      if (record && record.tenant_id !== tenantId) {
        return null;
      }
      return record;
    },
    where: (index: string) => {
      const tenantId = this.getTenantId();
      if (index === 'tenant_id') {
        return db.services.where(index).equals(tenantId);
      }
      return {
        equals: (value: any) => ({
          toArray: async () => {
            const results = await db.services.where(index).equals(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        })
      };
    },
    toArray: async () => {
      const tenantId = this.getTenantId();
      const results = await db.services.toArray();
      return results.filter(item => item.tenant_id === tenantId);
    },
    count: async () => {
      const tenantId = this.getTenantId();
      const results = await db.services.toArray();
      return results.filter(item => item.tenant_id === tenantId).length;
    }
  };

  // Customers table with tenant scoping
  customers = {
    add: async (customer: any) => {
      const tenantId = this.getTenantId();
      const customerWithTenant = { ...customer, tenant_id: tenantId };
      return db.customers.add(customerWithTenant);
    },
    update: async (id: string | number, changes: any) => {
      const tenantId = this.getTenantId();
      const record = await db.customers.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Customer not found or access denied');
      }
      return db.customers.update(id, changes);
    },
    delete: async (id: string | number) => {
      const tenantId = this.getTenantId();
      const record = await db.customers.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Customer not found or access denied');
      }
      return db.customers.delete(id);
    },
    get: async (id: string | number) => {
      const tenantId = this.getTenantId();
      const record = await db.customers.get(id);
      if (record && record.tenant_id !== tenantId) {
        return null;
      }
      return record;
    },
    where: (index: string) => {
      const tenantId = this.getTenantId();
      if (index === 'tenant_id') {
        return db.customers.where(index).equals(tenantId);
      }
      return {
        equals: (value: any) => ({
          toArray: async () => {
            const results = await db.customers.where(index).equals(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        })
      };
    },
    toArray: async () => {
      const tenantId = this.getTenantId();
      const results = await db.customers.toArray();
      return results.filter(item => item.tenant_id === tenantId);
    },
    count: async () => {
      const tenantId = this.getTenantId();
      const results = await db.customers.toArray();
      return results.filter(item => item.tenant_id === tenantId).length;
    }
  };

  // Transactions table with tenant scoping
  transactions = {
    add: async (transaction: any) => {
      const tenantId = this.getTenantId();
      const transactionWithTenant = { ...transaction, tenant_id: tenantId };
      return db.transactions.add(transactionWithTenant);
    },
    update: async (id: string | number, changes: any) => {
      const tenantId = this.getTenantId();
      const record = await db.transactions.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Transaction not found or access denied');
      }
      return db.transactions.update(id, changes);
    },
    delete: async (id: string | number) => {
      const tenantId = this.getTenantId();
      const record = await db.transactions.get(id);
      if (!record || record.tenant_id !== tenantId) {
        throw new Error('Transaction not found or access denied');
      }
      return db.transactions.delete(id);
    },
    get: async (id: string | number) => {
      const tenantId = this.getTenantId();
      const record = await db.transactions.get(id);
      if (record && record.tenant_id !== tenantId) {
        return null;
      }
      return record;
    },
    where: (index: string) => {
      const tenantId = this.getTenantId();
      if (index === 'tenant_id') {
        return db.transactions.where(index).equals(tenantId);
      }
      return {
        equals: (value: any) => ({
          toArray: async () => {
            const results = await db.transactions.where(index).equals(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        })
      };
    },
    toArray: async () => {
      const tenantId = this.getTenantId();
      const results = await db.transactions.toArray();
      return results.filter(item => item.tenant_id === tenantId);
    },
    count: async () => {
      const tenantId = this.getTenantId();
      const results = await db.transactions.toArray();
      return results.filter(item => item.tenant_id === tenantId).length;
    }
  };

  // AppSettings table with tenant scoping
  appSettings = {
    add: async (settings: any) => {
      const tenantId = this.getTenantId();
      const settingsWithTenant = { ...settings, tenant_id: tenantId };
      return db.appSettings.add(settingsWithTenant);
    },
    update: async (id: string | number, changes: any) => {
      const tenantId = this.getTenantId();
      // For app_settings, the ID is the tenant_id
      if (id !== tenantId) {
        throw new Error('Access denied: cannot update settings for another tenant');
      }
      return db.appSettings.update(id, changes);
    },
    get: async (id: string | number) => {
      const tenantId = this.getTenantId();
      // For app_settings, the ID is the tenant_id
      if (id !== tenantId) {
        return null;
      }
      return db.appSettings.get(id);
    },
    where: (index: string) => {
      const tenantId = this.getTenantId();
      if (index === 'tenant_id') {
        return db.appSettings.where(index).equals(tenantId);
      }
      return {
        equals: (value: any) => ({
          toArray: async () => {
            const results = await db.appSettings.where(index).equals(value).toArray();
            return results.filter(item => item.tenant_id === tenantId);
          }
        })
      };
    },
    toArray: async () => {
      const tenantId = this.getTenantId();
      const results = await db.appSettings.toArray();
      return results.filter(item => item.tenant_id === tenantId);
    },
    count: async () => {
      const tenantId = this.getTenantId();
      const results = await db.appSettings.toArray();
      return results.filter(item => item.tenant_id === tenantId).length;
    }
  };

  // Pass through other tables without wrapping for now
  transactionItems = db.transactionItems;
  payments = db.payments;
  stockMovements = db.stockMovements;
  devices = db.devices;
  appliedChanges = db.appliedChanges;
  outbox = db.outbox;

  // Pass through other methods
  hasAnyData = async () => {
    const tenantId = this.getTenantId();
    const productCount = await this.products.count();
    const serviceCount = await this.services.count();
    const customerCount = await this.customers.count();
    const transactionCount = await this.transactions.count();
    
    return productCount > 0 || serviceCount > 0 || customerCount > 0 || transactionCount > 0;
  };

  getCurrentDevice = () => db.getCurrentDevice();
  updateDevice = (id: string, updates: any) => db.updateDevice(id, updates);
  getLastServerSeq = () => db.getLastServerSeq();
  updateLastServerSeq = (seq: number) => db.updateLastServerSeq(seq);
  cleanupDeletedRecords = () => db.cleanupDeletedRecords();
}

// Create and export tenant-scoped database instance
export const tenantScopedDb = new TenantScopedDB();