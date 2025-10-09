# PIN Authentication Synchronization with Supabase

This document explains how to implement and test the PIN authentication system that synchronizes across multiple devices using Supabase.

## Overview

The PIN authentication system has been enhanced to synchronize PINs across multiple devices through a central Supabase database. This ensures that when a PIN is changed on one device, it will be immediately available on all other devices for the same tenant.

## Architecture

1. **PIN Storage**: PINs are stored in the `role_pins` table in Supabase, with columns:
   - `id`: Unique identifier
   - `tenant_id`: Links PINs to a specific tenant
   - `role`: Either 'owner' or 'karyawan'
   - `pin_hash`: The PIN value (stored as plain text in this demo, but should be hashed in production)
   - `created_at` and `updated_at`: Timestamps

2. **API Endpoints**: Three main endpoints in `src/app/api/pins/route.ts`:
   - `GET /api/pins`: Retrieve all PINs for a tenant
   - `POST /api/pins`: Create or update a PIN for a role
   - `PUT /api/pins`: Verify a PIN for a role

3. **Frontend Integration**: The PIN verification and change process has been updated to:
   - Check Supabase first for PIN verification
   - Fall back to local database if Supabase is unavailable
   - Sync PIN changes to both Supabase and local database

## Implementation Steps

### 1. Database Setup

1. Execute the SQL script `setup-supabase-functions.sql` in your Supabase SQL editor:
   - Open your Supabase project
   - Go to the SQL Editor
   - Copy and paste the contents of `setup-supabase-functions.sql`
   - Click "Run" to execute the script
   
   This will create:
   - The `role_pins` table (if it doesn't exist)
   - Three functions for PIN management:
     - `get_role_pins(p_tenant_id)`: Retrieves role pins for a tenant
     - `upsert_role_pin(p_tenant_id, p_role, p_pin_hash)`: Creates or updates a role pin
     - `verify_role_pin(p_tenant_id, p_role, p_pin)`: Verifies a role pin

2. Alternatively, you can execute the functions in `pin-management-functions.sql` if you prefer the original format.

### 2. Environment Configuration

Make sure your environment variables are correctly set:
```
NEXT_PUBLIC_SUPABASE_URL=your-project-url.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### 3. Frontend Integration

The PIN authentication system is already integrated into:
- `src/lib/auth/clerk.tsx`: PIN verification logic
- `src/app/setting/page.tsx`: PIN management UI
- `src/app/role-selection/page.tsx`: PIN entry during role selection

## Testing the System

### Manual Testing

1. **Test PIN Verification**:
   - Sign in with Clerk
   - Select a role (owner/karyawan)
   - Enter the default PIN (123456 for owner, 654321 for karyawan)
   - The system should verify the PIN against Supabase first

2. **Test PIN Changes**:
   - Go to Settings > Keamanan > PIN Keamanan
   - Change the PIN for either owner or karyawan
   - The system should update the PIN in both Supabase and local database

3. **Test Cross-Device Synchronization**:
   - Change a PIN on one device
   - Try to log in with the new PIN on a different device
   - The system should recognize the new PIN

### Automated Testing

Use the provided test script `test-pin-sync.js` to automate testing:

1. Update the configuration variables at the top of the script:
   ```javascript
   const SUPABASE_URL = 'https://your-project-id.supabase.co';
   const SUPABASE_ANON_KEY = 'your-anon-key';
   const TENANT_ID = 'your-tenant-id';
   ```

2. Run the test script:
   ```bash
   npm install node-fetch
   node test-pin-sync.js
   ```

The test script will:
- Verify default PINs work
- Update PINs from "Device 1"
- Verify the new PINs work from "Device 2"
- Update PINs from "Device 2"
- Verify the final PINs work from "Device 1"

## Security Considerations

1. **PIN Hashing**: In this implementation, PINs are stored as plain text for simplicity. In a production environment, you should hash PINs using a secure hashing algorithm like bcrypt.

2. **Rate Limiting**: Implement rate limiting on the PIN verification endpoint to prevent brute force attacks.

3. **Authentication**: Ensure the API endpoints are properly protected with authentication and authorization.

## Troubleshooting

### Common Issues

1. **"Supabase client not available" Error**:
   - Check that your environment variables are correctly set
   - Verify your Supabase project is active
   - Use the test endpoint at `/api/test-supabase` to diagnose issues

2. **"RPC function does not exist" Error**:
   - Make sure you've executed the SQL script `setup-supabase-functions.sql`
   - Check that the functions were created with the correct names
   - The system will fall back to direct queries if RPC functions are not available

3. **"invalid input syntax for type uuid" Error**:
   - This occurs when the tenant ID format doesn't match the UUID type in the database
   - The API endpoints handle this automatically by trying string casting
   - This is expected when using Clerk user IDs as tenant IDs

4. **PIN Verification Fails**:
   - Check the browser console for error messages
   - Verify the tenant ID is being passed correctly
   - Check the network tab to see if API calls are being made
   - The system will fall back to local database verification if Supabase is unavailable

### Debug Mode

To enable debug mode, add the following to your browser console:
```javascript
localStorage.setItem('debug_pin_sync', 'true');
```

This will add additional logging to the PIN verification and sync process.

## Future Enhancements

1. **PIN Expiration**: Add support for PIN expiration and forced changes
2. **PIN History**: Track PIN history to prevent reuse of recent PINs
3. **Multi-Factor Authentication**: Add OTP or other factors for additional security
4. **Biometric Authentication**: Integrate fingerprint or face recognition for mobile devices