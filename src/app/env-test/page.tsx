'use client';

import { useState, useEffect } from 'react';

export default function EnvTestPage() {
  const [envVars, setEnvVars] = useState<Record<string, string>>({});

  useEffect(() => {
    setEnvVars({
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || 'Not set',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'Set (length: ' + process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.length + ')' : 'Not set',
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ? 'Set (length: ' + process.env.SUPABASE_SERVICE_ROLE_KEY.length + ')' : 'Not set',
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? 'Set (length: ' + process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.length + ')' : 'Not set',
      CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY ? 'Set (length: ' + process.env.CLERK_SECRET_KEY.length + ')' : 'Not set',
      NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME || 'Not set',
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || 'Not set',
    });
  }, []);

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Environment Variables Test</h1>
      
      <div className="bg-yellow-100 p-4 rounded-lg mb-6">
        <h2 className="text-lg font-semibold mb-2">Important:</h2>
        <p className="text-sm">
          This page shows your environment variables. If any are showing as "Not set", 
          you need to add them to your .env.local file and restart your development server.
        </p>
      </div>
      
      <div className="bg-gray-100 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-2">Environment Variables:</h2>
        <div className="bg-white p-3 rounded border border-gray-300">
          {Object.entries(envVars).map(([key, value]) => (
            <div key={key} className="mb-2">
              <span className="font-mono text-sm font-semibold">{key}:</span>
              <span className="ml-2 text-sm">{value}</span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="mt-6 bg-blue-100 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-2">Troubleshooting:</h2>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>Make sure you have a .env.local file in the root of your project</li>
          <li>Restart your development server after changing environment variables</li>
          <li>Check that your .env.local file is in .gitignore to avoid committing secrets</li>
          <li>Verify the values match your Supabase project settings</li>
          <li>Ensure all required variables are set</li>
        </ul>
      </div>
      
      <div className="mt-6 bg-gray-100 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-2">Example .env.local:</h2>
        <pre className="bg-gray-800 text-white p-3 rounded text-sm overflow-x-auto">
{`# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# App Configuration
NEXT_PUBLIC_APP_NAME="Kasir POS"
NEXT_PUBLIC_APP_URL="http://localhost:3000"`}
        </pre>
      </div>
    </div>
  );
}