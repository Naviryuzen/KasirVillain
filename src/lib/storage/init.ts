/**
 * Initialize Supabase Storage buckets via API route
 * This should be called during app initialization
 */
export async function initializeStorage(): Promise<void> {
  try {
    console.log('Initializing Supabase Storage...');

    // Call the API route to ensure the bucket exists
    const response = await fetch('/api/storage/bucket', {
      method: 'POST',
    });

    if (response.ok) {
      const data = await response.json();
      if (data.success) {
        console.log(`Supabase Storage initialization succeeded: ${data.message}`);
      } else {
        console.warn('Failed to initialize Supabase Storage buckets');
      }
    } else {
      const errorData = await response.json();
      console.error('Error initializing storage:', errorData.error);
    }
  } catch (error) {
    console.error('Error initializing Supabase Storage:', error);
  }
}

/**
 * Initialize storage on the client side
 * Call this from a useEffect in your app root component
 */
export function initializeClientStorage(): void {
  // Only initialize on the client side
  if (typeof window !== 'undefined') {
    initializeStorage().catch(console.error);
  }
}
