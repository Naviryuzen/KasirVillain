'use client';

import { useState, useEffect } from 'react';
import { diagnoseSupabaseIssues, checkDatabaseSchema, createTestTenant } from '@/lib/debug/supabase-test';
import { testSupabaseConnection } from '@/lib/db/supabase';
import { syncManager } from '@/lib/sync/sync-manager';

export default function DebugPage() {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<string[]>([]);

  const addResult = (message: string) => {
    setResults(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
  };

  const runDiagnosis = async () => {
    setIsRunning(true);
    setResults([]);
    
    try {
      addResult('Starting Supabase diagnosis...');
      
      // Test basic connection
      addResult('Testing basic connection...');
      const connectionTest = await testSupabaseConnection();
      addResult(`Connection test: ${connectionTest ? 'Success' : 'Failed'}`);
      
      // Run full diagnosis
      addResult('Running full diagnosis...');
      await diagnoseSupabaseIssues();
      
      // Check database schema
      addResult('Checking database schema...');
      const schemaCheck = await checkDatabaseSchema();
      addResult(`Schema check: ${schemaCheck ? 'OK' : 'Issues found'}`);
      
      // Test sync manager
      addResult('Testing sync manager...');
      const syncStatus = syncManager().getSyncStatus();
      addResult(`Sync status: Online=${syncStatus.isOnline}, Authenticated=${syncStatus.isAuthenticated}, In Progress=${syncStatus.syncInProgress}`);
      
      const pendingChanges = await syncManager().getPendingChangesCount();
      addResult(`Pending changes: ${pendingChanges}`);
      
      addResult('Diagnosis complete');
    } catch (error) {
      addResult(`Error during diagnosis: ${error}`);
    } finally {
      setIsRunning(false);
    }
  };

  const runSyncTest = async () => {
    setIsRunning(true);
    setResults([]);
    
    try {
      addResult('Starting sync test...');
      
      const syncResult = await syncManager().attemptSync();
      addResult(`Sync result: ${syncResult ? 'Success' : 'Failed'}`);
      
      addResult('Sync test complete');
    } catch (error) {
      addResult(`Error during sync test: ${error}`);
    } finally {
      setIsRunning(false);
    }
  };

  const createTenant = async () => {
    setIsRunning(true);
    setResults([]);
    
    try {
      addResult('Creating test tenant...');
      
      const tenant = await createTestTenant();
      addResult(`Tenant creation: ${tenant ? 'Success' : 'Failed'}`);
      
      if (tenant) {
        addResult(`Tenant ID: ${(tenant as any).id}`);
      }
      
      addResult('Tenant creation complete');
    } catch (error) {
      addResult(`Error creating tenant: ${error}`);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Supabase Debug Page</h1>
      
      <div className="space-y-4 mb-6">
        <button
          onClick={runDiagnosis}
          disabled={isRunning}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-400"
        >
          {isRunning ? 'Running...' : 'Run Diagnosis'}
        </button>
        
        <button
          onClick={runSyncTest}
          disabled={isRunning}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-400 ml-2"
        >
          {isRunning ? 'Running...' : 'Test Sync'}
        </button>
        
        <button
          onClick={createTenant}
          disabled={isRunning}
          className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:bg-gray-400 ml-2"
        >
          {isRunning ? 'Running...' : 'Create Test Tenant'}
        </button>
      </div>
      
      <div className="bg-gray-100 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-2">Results:</h2>
        <div className="bg-white p-3 rounded border border-gray-300 h-96 overflow-y-auto">
          {results.length === 0 ? (
            <p className="text-gray-500">No results yet. Click a button to start.</p>
          ) : (
            <pre className="text-sm whitespace-pre-wrap">{results.join('\n')}</pre>
          )}
        </div>
      </div>
      
      <div className="mt-6 bg-yellow-100 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-2">Common Issues:</h2>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>Database schema not applied - Run the SQL file in your Supabase project</li>
          <li>Environment variables not set - Check your .env.local file</li>
          <li>Network connectivity issues - Check your internet connection</li>
          <li>Authentication issues - Make sure you're logged in</li>
          <li>RLS policies blocking access - Check your Row Level Security policies</li>
        </ul>
      </div>
    </div>
  );
}