import { db } from './dexie';
import { outboxManager } from '@/lib/sync/outbox-manager';
import { syncManager } from '@/lib/sync/sync-manager';

// Get the current user ID from the sync manager
async function getCurrentUserId(): Promise<string | null> {
  const tenantId = syncManager().getTenantId();
  // In a real app, you'd get the actual user ID from Clerk
  // For now, we'll use the tenant ID as a proxy
  return tenantId;
}

// Wrapper for products table
export const productsTable = {
  async add(product: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Add to local database
      let id;
      try {
        id = await db.products.add(product);
      } catch (addError) {
        // Check if it's a "key already exists" error
        if (addError instanceof Error && addError.message.includes('Key already exists')) {
          console.log(`⚠️ Product already exists, updating instead`);
          id = product.id;
          await db.products.update(id, product);
        } else {
          throw addError;
        }
      }
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('create', 'products', id.toString(), product);
      
      return id;
    } catch (error) {
      console.error('Error adding product:', error);
      throw error;
    }
  },

  async update(id: string | number, changes: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Update local database
      await db.products.update(id, changes);
      
      // Get the updated record
      const updatedRecord = await db.products.get(id);
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('update', 'products', id.toString(), updatedRecord);
    } catch (error) {
      console.error('Error updating product:', error);
      throw error;
    }
  },

  async delete(id: string | number) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Get the record before deletion
      const record = await db.products.get(id);
      
      // Soft delete from local database (mark as deleted)
      await db.products.update(id, {
        is_deleted: true,
        deleted_at: new Date().toISOString()
      });
      
      // Get the updated record
      const updatedRecord = await db.products.get(id);
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('delete', 'products', id.toString(), updatedRecord);
    } catch (error) {
      console.error('Error deleting product:', error);
      throw error;
    }
  },

  // Pass through other methods to the original table
  where: (index: string) => db.products.where(index),
  get: (id: string | number) => db.products.get(id),
  toArray: () => db.products.toArray(),
  count: () => db.products.count(),
  filter: (filterFn: any) => db.products.filter(filterFn),
  orderBy: (index: string) => db.products.orderBy(index),
  limit: (count: number) => db.products.limit(count),
  offset: (count: number) => db.products.offset(count)
};

// Wrapper for services table
export const servicesTable = {
  async add(service: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get current tenant ID from sync manager
    const syncMgr = syncManager();
    const tenantId = syncMgr.getTenantId();
    
    // Add tenant_id to service if not present
    if (tenantId && !service.tenant_id) {
      service.tenant_id = tenantId;
    }

    try {
      // Add to local database
      let id;
      try {
        id = await db.services.add(service);
      } catch (addError) {
        // Check if it's a "key already exists" error
        if (addError instanceof Error && addError.message.includes('Key already exists')) {
          console.log(`⚠️ Service already exists, updating instead`);
          id = service.id;
          await db.services.update(id, service);
        } else {
          throw addError;
        }
      }
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('create', 'services', id.toString(), service);
      
      return id;
    } catch (error) {
      console.error('Error adding service:', error);
      throw error;
    }
  },

  async update(id: string | number, changes: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Update local database
      await db.services.update(id, changes);
      
      // Get the updated record
      const updatedRecord = await db.services.get(id);
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('update', 'services', id.toString(), updatedRecord);
    } catch (error) {
      console.error('Error updating service:', error);
      throw error;
    }
  },

  async delete(id: string | number) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Get the record before deletion
      const record = await db.services.get(id);
      
      // Soft delete from local database (mark as deleted)
      await db.services.update(id, {
        is_deleted: true,
        deleted_at: new Date().toISOString()
      });
      
      // Get the updated record
      const updatedRecord = await db.services.get(id);
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('delete', 'services', id.toString(), updatedRecord);
    } catch (error) {
      console.error('Error deleting service:', error);
      throw error;
    }
  },

  // Pass through other methods to the original table
  where: (index: string) => db.services.where(index),
  get: (id: string | number) => db.services.get(id),
  toArray: () => db.services.toArray(),
  count: () => db.services.count(),
  filter: (filterFn: any) => db.services.filter(filterFn),
  orderBy: (index: string) => db.services.orderBy(index),
  limit: (count: number) => db.services.limit(count),
  offset: (count: number) => db.services.offset(count)
};

// Wrapper for customers table
export const customersTable = {
  async add(customer: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get current tenant ID from sync manager
    const syncMgr = syncManager();
    const tenantId = syncMgr.getTenantId();
    
    // Add tenant_id to customer if not present
    if (tenantId && !customer.tenant_id) {
      customer.tenant_id = tenantId;
    }

    // Add to local database
    const id = await db.customers.add(customer);
    
    // Enqueue change to outbox
    await outboxManager.enqueueChange('create', 'customers', id.toString(), customer);
    
    return id;
  },

  async update(id: string | number, changes: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Update local database
    await db.customers.update(id, changes);
    
    // Get the updated record
    const updatedRecord = await db.customers.get(id);
    
    // Enqueue change to outbox
    await outboxManager.enqueueChange('update', 'customers', id.toString(), updatedRecord);
  },

  async delete(id: string | number) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Get the record before deletion
      const record = await db.customers.get(id);
      
      // Soft delete from local database (mark as deleted)
      await db.customers.update(id, {
        is_deleted: true,
        deleted_at: new Date().toISOString()
      });
      
      // Get the updated record
      const updatedRecord = await db.customers.get(id);
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('delete', 'customers', id.toString(), updatedRecord);
    } catch (error) {
      console.error('Error deleting customer:', error);
      throw error;
    }
  },

  // Pass through other methods to the original table
  where: (index: string) => db.customers.where(index),
  get: (id: string | number) => db.customers.get(id),
  toArray: () => db.customers.toArray(),
  count: () => db.customers.count(),
  filter: (filterFn: any) => db.customers.filter(filterFn),
  orderBy: (index: string) => db.customers.orderBy(index),
  limit: (count: number) => db.customers.limit(count),
  offset: (count: number) => db.customers.offset(count)
};

// Wrapper for transactions table
export const transactionsTable = {
  async add(transaction: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get current tenant ID from sync manager
    const syncMgr = syncManager();
    const tenantId = syncMgr.getTenantId();
    
    // Add tenant_id to transaction if not present
    if (tenantId && !transaction.tenant_id) {
      transaction.tenant_id = tenantId;
    }

    // Add to local database
    const id = await db.transactions.add(transaction);
    
    // Enqueue change to outbox
    await outboxManager.enqueueChange('create', 'transactions', id.toString(), transaction);
    
    return id;
  },

  async update(id: string | number, changes: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Update local database
    await db.transactions.update(id, changes);
    
    // Get the updated record
    const updatedRecord = await db.transactions.get(id);
    
    // Enqueue change to outbox
    await outboxManager.enqueueChange('update', 'transactions', id.toString(), updatedRecord);
  },

  async delete(id: string | number) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Get the record before deletion
      const record = await db.transactions.get(id);
      
      // Soft delete from local database (mark as deleted)
      await db.transactions.update(id, {
        is_deleted: true,
        deleted_at: new Date().toISOString()
      });
      
      // Get the updated record
      const updatedRecord = await db.transactions.get(id);
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('delete', 'transactions', id.toString(), updatedRecord);
    } catch (error) {
      console.error('Error deleting transaction:', error);
      throw error;
    }
  },

  // Pass through other methods to the original table
  where: (index: string) => db.transactions.where(index),
  get: (id: string | number) => db.transactions.get(id),
  toArray: () => db.transactions.toArray(),
  count: () => db.transactions.count(),
  filter: (filterFn: any) => db.transactions.filter(filterFn),
  orderBy: (index: string) => db.transactions.orderBy(index),
  limit: (count: number) => db.transactions.limit(count),
  offset: (count: number) => db.transactions.offset(count)
};

// Wrapper for appSettings table
export const appSettingsTable = {
  async add(settings: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get current tenant ID from sync manager
    const syncMgr = syncManager();
    const tenantId = syncMgr.getTenantId();
    
    // Add tenant_id to settings if not present
    if (tenantId && !settings.tenant_id) {
      settings.tenant_id = tenantId;
    }

    try {
      // Add to local database
      let id;
      try {
        id = await db.appSettings.add(settings);
      } catch (addError) {
        // Check if it's a "key already exists" error
        if (addError instanceof Error && addError.message.includes('Key already exists')) {
          console.log(`⚠️ Settings already exist, updating instead`);
          id = settings.tenant_id;
          await db.appSettings.update(id, settings);
        } else {
          throw addError;
        }
      }
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('create', 'app_settings', id.toString(), settings);
      
      return id;
    } catch (error) {
      console.error('Error adding settings:', error);
      throw error;
    }
  },

  async update(id: string | number, changes: any) {
    const userId = await getCurrentUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    try {
      // Update local database
      await db.appSettings.update(id, changes);
      
      // Get the updated record
      const updatedRecord = await db.appSettings.get(id);
      
      // Ensure we have a valid payload for the outbox
      const payload = updatedRecord || { tenant_id: id, ...changes, updated_at: new Date().toISOString() };
      
      // Enqueue change to outbox
      await outboxManager.enqueueChange('update', 'app_settings', id.toString(), payload);
    } catch (error) {
      console.error('Error updating settings:', error);
      throw error;
    }
  },

  // Pass through other methods to the original table
  where: (index: string) => db.appSettings.where(index),
  get: (id: string | number) => db.appSettings.get(id),
  toArray: () => db.appSettings.toArray(),
  count: () => db.appSettings.count(),
  filter: (filterFn: any) => db.appSettings.filter(filterFn),
  orderBy: (index: string) => db.appSettings.orderBy(index),
  limit: (count: number) => db.appSettings.limit(count),
  offset: (count: number) => db.appSettings.offset(count),
  
  // Special method to get settings for the current tenant
  async getForCurrentTenant() {
    const tenantId = syncManager().getTenantId();
    if (!tenantId) {
      throw new Error('User not authenticated');
    }
    
    const settings = await db.appSettings.where('tenant_id').equals(tenantId).first();
    return settings || null;
  },
  
  // Special method to save settings for the current tenant
  async saveForCurrentTenant(settings: any) {
    const tenantId = syncManager().getTenantId();
    if (!tenantId) {
      throw new Error('User not authenticated');
    }
    
    // Ensure tenant_id is included
    const settingsWithTenant = {
      ...settings,
      tenant_id: tenantId,
      updated_at: new Date().toISOString()
    };
    
    // Check if settings already exist for this tenant
    const existingSettings = await db.appSettings.where('tenant_id').equals(tenantId).first();
    
    if (existingSettings) {
      // Update existing settings using tenant_id as primary key
      await db.appSettings.update(tenantId, settingsWithTenant);
      return { ...existingSettings, ...settingsWithTenant };
    } else {
      // Create new settings using tenant_id as primary key
      await db.appSettings.add({
        ...settingsWithTenant,
        created_at: new Date().toISOString()
      });
      return settingsWithTenant;
    }
  }
};

// Export a wrapper object that replaces the direct db access
export const syncDb = {
products: productsTable,
services: servicesTable,
customers: customersTable,
transactions: transactionsTable,

// Pass through other tables without wrapping for now
transactionItems: db.transactionItems,
payments: db.payments,
stockMovements: db.stockMovements,
devices: db.devices,
appliedChanges: db.appliedChanges,
appSettings: appSettingsTable,
outbox: db.outbox,

// Convenience methods for app settings
getAppSettings: () => appSettingsTable.getForCurrentTenant(),
saveAppSettings: (settings: any) => appSettingsTable.saveForCurrentTenant(settings),

// Pass through other methods
hasAnyData: () => db.hasAnyData(),
getCurrentDevice: () => db.getCurrentDevice(),
updateDevice: (id: string, updates: any) => db.updateDevice(id, updates),
getLastServerSeq: () => db.getLastServerSeq(),
updateLastServerSeq: (seq: number) => db.updateLastServerSeq(seq),
cleanupDeletedRecords: () => db.cleanupDeletedRecords()
};