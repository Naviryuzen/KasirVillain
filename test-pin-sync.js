// Test script to verify PIN synchronization across multiple devices
// This script simulates two devices accessing the same tenant

const fetch = require('node-fetch');

// Configuration - replace with your actual values
const SUPABASE_URL = 'https://your-project-id.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';
const TENANT_ID = 'your-tenant-id';

// Test data
const TEST_OWNER_PIN = '111111';
const TEST_KARYAWAN_PIN = '222222';

// Helper function to make API calls
async function apiCall(endpoint, method, body, headers = {}) {
  const url = `${SUPABASE_URL}/rest/v1/${endpoint}`;
  const options = {
    method,
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      ...headers
    }
  };
  
  if (body) {
    options.body = JSON.stringify(body);
  }
  
  const response = await fetch(url, options);
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(`API call failed: ${response.status} ${response.statusText}`);
  }
  
  return data;
}

// Test 1: Verify default PINs work
async function testDefaultPins() {
  console.log('\n=== Test 1: Verifying default PINs ===');
  
  try {
    // Test default owner PIN
    const ownerResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'owner',
        pin: '123456'
      })
    });
    
    const ownerResult = await ownerResponse.json();
    console.log('Default Owner PIN (123456):', ownerResult[0]);
    
    // Test default karyawan PIN
    const karyawanResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'karyawan',
        pin: '654321'
      })
    });
    
    const karyawanResult = await karyawanResponse.json();
    console.log('Default Karyawan PIN (654321):', karyawanResult[0]);
    
    return ownerResult[0].valid && karyawanResult[0].valid;
  } catch (error) {
    console.error('Error in testDefaultPins:', error);
    return false;
  }
}

// Test 2: Update PINs from Device 1
async function testUpdatePinsDevice1() {
  console.log('\n=== Test 2: Updating PINs from Device 1 ===');
  
  try {
    // Update owner PIN
    const ownerResponse = await fetch(`${SUPABASE_URL}/functions/v1/upsert_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'owner',
        pin_hash: TEST_OWNER_PIN
      })
    });
    
    const ownerResult = await ownerResponse.json();
    console.log('Updated Owner PIN:', ownerResult[0]);
    
    // Update karyawan PIN
    const karyawanResponse = await fetch(`${SUPABASE_URL}/functions/v1/upsert_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'karyawan',
        pin_hash: TEST_KARYAWAN_PIN
      })
    });
    
    const karyawanResult = await karyawanResponse.json();
    console.log('Updated Karyawan PIN:', karyawanResult[0]);
    
    return ownerResult[0] && karyawanResult[0];
  } catch (error) {
    console.error('Error in testUpdatePinsDevice1:', error);
    return false;
  }
}

// Test 3: Verify updated PINs from Device 2
async function testVerifyPinsDevice2() {
  console.log('\n=== Test 3: Verifying updated PINs from Device 2 ===');
  
  try {
    // Verify updated owner PIN
    const ownerResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'owner',
        pin: TEST_OWNER_PIN
      })
    });
    
    const ownerResult = await ownerResponse.json();
    console.log(`Device 2 - Owner PIN (${TEST_OWNER_PIN}):`, ownerResult[0]);
    
    // Verify updated karyawan PIN
    const karyawanResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'karyawan',
        pin: TEST_KARYAWAN_PIN
      })
    });
    
    const karyawanResult = await karyawanResponse.json();
    console.log(`Device 2 - Karyawan PIN (${TEST_KARYAWAN_PIN}):`, karyawanResult[0]);
    
    // Verify old default PINs no longer work
    const oldOwnerResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'owner',
        pin: '123456'
      })
    });
    
    const oldOwnerResult = await oldOwnerResponse.json();
    console.log('Device 2 - Old Owner PIN (123456):', oldOwnerResult[0]);
    
    const oldKaryawanResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'karyawan',
        pin: '654321'
      })
    });
    
    const oldKaryawanResult = await oldKaryawanResponse.json();
    console.log('Device 2 - Old Karyawan PIN (654321):', oldKaryawanResult[0]);
    
    return (
      ownerResult[0].valid && 
      karyawanResult[0].valid && 
      !oldOwnerResult[0].valid && 
      !oldKaryawanResult[0].valid
    );
  } catch (error) {
    console.error('Error in testVerifyPinsDevice2:', error);
    return false;
  }
}

// Test 4: Update PINs from Device 2
async function testUpdatePinsDevice2() {
  console.log('\n=== Test 4: Updating PINs from Device 2 ===');
  
  const NEW_OWNER_PIN = '333333';
  const NEW_KARYAWAN_PIN = '444444';
  
  try {
    // Update owner PIN from Device 2
    const ownerResponse = await fetch(`${SUPABASE_URL}/functions/v1/upsert_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'owner',
        pin_hash: NEW_OWNER_PIN
      })
    });
    
    const ownerResult = await ownerResponse.json();
    console.log('Device 2 - Updated Owner PIN:', ownerResult[0]);
    
    // Update karyawan PIN from Device 2
    const karyawanResponse = await fetch(`${SUPABASE_URL}/functions/v1/upsert_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'karyawan',
        pin_hash: NEW_KARYAWAN_PIN
      })
    });
    
    const karyawanResult = await karyawanResponse.json();
    console.log('Device 2 - Updated Karyawan PIN:', karyawanResult[0]);
    
    return ownerResult[0] && karyawanResult[0];
  } catch (error) {
    console.error('Error in testUpdatePinsDevice2:', error);
    return false;
  }
}

// Test 5: Verify final PIN updates from Device 1
async function testVerifyFinalPinsDevice1() {
  console.log('\n=== Test 5: Verifying final PIN updates from Device 1 ===');
  
  try {
    // Get all role pins for this tenant
    const pinsResponse = await fetch(`${SUPABASE_URL}/functions/v1/get_role_pins`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID
      })
    });
    
    const pinsResult = await pinsResponse.json();
    console.log('Final PINs in database:', pinsResult);
    
    // Verify the new owner PIN
    const ownerResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'owner',
        pin: '333333'
      })
    });
    
    const ownerResult = await ownerResponse.json();
    console.log('Device 1 - Final Owner PIN (333333):', ownerResult[0]);
    
    // Verify the new karyawan PIN
    const karyawanResponse = await fetch(`${SUPABASE_URL}/functions/v1/verify_role_pin`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        tenant_id: TENANT_ID,
        role: 'karyawan',
        pin: '444444'
      })
    });
    
    const karyawanResult = await karyawanResponse.json();
    console.log('Device 1 - Final Karyawan PIN (444444):', karyawanResult[0]);
    
    return ownerResult[0].valid && karyawanResult[0].valid;
  } catch (error) {
    console.error('Error in testVerifyFinalPinsDevice1:', error);
    return false;
  }
}

// Run all tests
async function runAllTests() {
  console.log('🧪 Starting PIN synchronization tests...');
  console.log(`🔧 Using tenant ID: ${TENANT_ID}`);
  
  const results = [];
  
  results.push(await testDefaultPins());
  results.push(await testUpdatePinsDevice1());
  results.push(await testVerifyPinsDevice2());
  results.push(await testUpdatePinsDevice2());
  results.push(await testVerifyFinalPinsDevice1());
  
  console.log('\n=== Test Results ===');
  results.forEach((result, index) => {
    console.log(`Test ${index + 1}: ${result ? '✅ PASSED' : '❌ FAILED'}`);
  });
  
  const allPassed = results.every(result => result);
  console.log(`\nOverall: ${allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);
  
  if (allPassed) {
    console.log('\n🎉 PIN synchronization is working correctly across multiple devices!');
  } else {
    console.log('\n⚠️ There are issues with PIN synchronization. Please check the logs above.');
  }
}

// Execute tests
runAllTests().catch(error => {
  console.error('Error running tests:', error);
});