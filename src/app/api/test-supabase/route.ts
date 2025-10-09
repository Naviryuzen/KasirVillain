import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin, isValidSupabaseConfig } from '@/lib/db/supabase';

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 Testing Supabase connection...');
    
    // Check environment variables
    const envVars = {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ? 'Set' : 'Not set',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'Set' : 'Not set',
      SUPABASE_SERVICE_ROLE_KEY: typeof window === 'undefined' && process.env.SUPABASE_SERVICE_ROLE_KEY ? 'Set' : 'Not set',
    };
    
    console.log('Environment variables:', envVars);
    
    // Check if configuration is valid
    const isValid = isValidSupabaseConfig();
    console.log('Configuration valid:', isValid);
    
    if (!isValid) {
      return NextResponse.json({
        success: false,
        error: 'Invalid Supabase configuration',
        envVars,
        isValid
      }, { status: 500 });
    }
    
    // Check if admin client is available
    if (!supabaseAdmin) {
      return NextResponse.json({
        success: false,
        error: 'Supabase admin client not available',
        envVars,
        isValid
      }, { status: 500 });
    }
    
    // Try to connect to the database
    try {
      console.log('🔄 Attempting to connect to Supabase...');
      const { data, error } = await supabaseAdmin
        .from('tenants')
        .select('id')
        .limit(1);
      
      if (error) {
        console.error('❌ Supabase connection error:', error);
        return NextResponse.json({
          success: false,
          error: 'Failed to connect to Supabase',
          details: error.message,
          envVars,
          isValid
        }, { status: 500 });
      }
      
      console.log('✅ Supabase connection successful');
      
      // Try to check if role_pins table exists
      try {
        console.log('🔄 Checking if role_pins table exists...');
        const { data: tableData, error: tableError } = await supabaseAdmin
          .from('role_pins')
          .select('*')
          .limit(1);
        
        if (tableError) {
          console.error('❌ role_pins table error:', tableError);
          return NextResponse.json({
            success: true,
            message: 'Supabase connection successful, but role_pins table may not exist',
            details: tableError.message,
            envVars,
            isValid
          });
        }
        
        console.log('✅ role_pins table exists and is accessible');
        
        return NextResponse.json({
          success: true,
          message: 'Supabase connection and role_pins table are working correctly',
          envVars,
          isValid,
          tableData: tableData || []
        });
      } catch (tableError) {
        console.error('❌ Error checking role_pins table:', tableError);
        return NextResponse.json({
          success: true,
          message: 'Supabase connection successful, but error checking role_pins table',
          details: tableError instanceof Error ? tableError.message : 'Unknown error',
          envVars,
          isValid
        });
      }
    } catch (connectionError) {
      console.error('❌ Unexpected error during Supabase connection:', connectionError);
      return NextResponse.json({
        success: false,
        error: 'Unexpected error during Supabase connection',
        details: connectionError instanceof Error ? connectionError.message : 'Unknown error',
        envVars,
        isValid
      }, { status: 500 });
    }
  } catch (error) {
    console.error('❌ Error in test-supabase endpoint:', error);
    return NextResponse.json({
      success: false,
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}