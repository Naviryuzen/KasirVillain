'use client';

import { useState, useEffect } from 'react';
import { useTenantSettings } from '@/hooks/useTenantData';

// Example Settings Page with Account Separation
export default function SettingsPage() {
  const [darkMode, setDarkMode] = useState(false);
  const [currency, setCurrency] = useState('IDR');
  const [taxRate, setTaxRate] = useState(0);
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  
  // Use tenant-scoped hook for settings
  const {
    settings,
    loading,
    error,
    tenantId,
    saveSettings
  } = useTenantSettings();

  // Initialize form with settings
  useEffect(() => {
    if (settings) {
      setDarkMode(settings.darkMode || false);
      setCurrency(settings.currency || 'IDR');
      setTaxRate(settings.taxRate || 0);
      setBusinessName(settings.businessName || '');
      setBusinessAddress(settings.businessAddress || '');
    }
  }, [settings]);

  // Apply dark mode to document
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    
    // Save to localStorage as fallback
    localStorage.setItem(`dark-mode-${tenantId}`, JSON.stringify(darkMode));
  }, [darkMode, tenantId]);

  const handleSave = async () => {
    try {
      const newSettings = {
        darkMode,
        currency,
        taxRate,
        businessName,
        businessAddress
      };
      
      await saveSettings(newSettings);
      alert('Settings saved successfully!');
    } catch (err) {
      console.error('Error saving settings:', err);
      alert('Failed to save settings');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-lg">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      {/* Header with tenant info */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Settings</h1>
        <div className="text-xs text-gray-500">
          Account: {tenantId?.substring(0, 8)}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Settings Form */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">General Settings</h2>
        
        {/* Business Information */}
        <div className="mb-6">
          <h3 className="text-md font-medium mb-3">Business Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Business Name</label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full border rounded px-3 py-2"
                placeholder="Your business name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full border rounded px-3 py-2"
              >
                <option value="IDR">Indonesian Rupiah (IDR)</option>
                <option value="USD">US Dollar (USD)</option>
                <option value="EUR">Euro (EUR)</option>
              </select>
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-sm font-medium mb-2">Business Address</label>
            <textarea
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              className="w-full border rounded px-3 py-2"
              rows={3}
              placeholder="Your business address"
            />
          </div>
        </div>
        
        {/* Tax Settings */}
        <div className="mb-6">
          <h3 className="text-md font-medium mb-3">Tax Settings</h3>
          <div>
            <label className="block text-sm font-medium mb-2">
              Tax Rate (%)
            </label>
            <input
              type="number"
              value={taxRate}
              onChange={(e) => setTaxRate(Number(e.target.value))}
              className="w-full md:w-64 border rounded px-3 py-2"
              min="0"
              max="100"
              step="0.1"
            />
          </div>
        </div>
        
        {/* Appearance */}
        <div className="mb-6">
          <h3 className="text-md font-medium mb-3">Appearance</h3>
          <div className="flex items-center">
            <input
              type="checkbox"
              id="darkMode"
              checked={darkMode}
              onChange={(e) => setDarkMode(e.target.checked)}
              className="mr-2 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="darkMode" className="text-sm">
              Enable Dark Mode
            </label>
          </div>
        </div>
        
        {/* Save Button */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600"
          >
            Save Settings
          </button>
        </div>
      </div>
      
      {/* Account Information */}
      <div className="bg-white rounded-lg shadow p-6 mt-6">
        <h2 className="text-lg font-semibold mb-4">Account Information</h2>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-sm font-medium">Account ID:</span>
            <span className="text-sm text-gray-500">{tenantId}</span>
          </div>
          <div className="text-xs text-gray-500 mt-2">
            This account is completely isolated from other accounts. 
            Your data is only accessible to users of this account.
          </div>
        </div>
      </div>
    </div>
  );
}