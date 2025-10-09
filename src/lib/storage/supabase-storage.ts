import { supabaseClient } from '@/lib/db/supabase';

// Storage bucket name for product images
const PRODUCT_IMAGES_BUCKET = 'product-images';

/**
 * Upload an image to Supabase Storage via API route
 * @param file - The image file to upload
 * @param productId - The product ID to use as a folder path
 * @param fileName - Optional custom filename (will be generated if not provided)
 * @returns The public URL of the uploaded image
 */
export async function uploadProductImage(
  file: File,
  productId: string,
  fileName?: string
): Promise<{ url: string; error?: string }> {
  try {
    // Create form data for the API request
    const formData = new FormData();
    formData.append('file', file);
    formData.append('productId', productId);

    // Call the API route
    const response = await fetch('/api/storage/upload', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Upload failed');
    }

    const data = await response.json();
    return { url: data.url };
  } catch (error) {
    console.error('Error in uploadProductImage:', error);
    return {
      url: '',
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}

/**
 * Delete an image from Supabase Storage
 * @param imageUrl - The public URL of the image to delete
 * @returns Success status and error message if any
 */
export async function deleteProductImage(
  imageUrl: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!supabaseClient) {
      throw new Error('Supabase client not available');
    }

    // Extract the file path from the URL
    const url = new URL(imageUrl);
    const pathParts = url.pathname.split('/');
    const bucketIndex = pathParts.findIndex(part => part === PRODUCT_IMAGES_BUCKET);
    
    if (bucketIndex === -1 || bucketIndex === pathParts.length - 1) {
      throw new Error('Invalid image URL');
    }

    const filePath = pathParts.slice(bucketIndex + 1).join('/');

    // Delete the file from Supabase Storage
    const { error } = await supabaseClient.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .remove([filePath]);

    if (error) {
      console.error('Error deleting image from Supabase:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error('Error in deleteProductImage:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error occurred' 
    };
  }
}

/**
 * Check if the product images bucket exists, create it if it doesn't
 * This should be called during app initialization
 */
export async function ensureProductImagesBucket(): Promise<boolean> {
  try {
    if (!supabaseClient) {
      console.error('Supabase client not available');
      return false;
    }

    // Check if bucket exists
    const { data: buckets, error } = await supabaseClient.storage.listBuckets();
    
    if (error) {
      console.error('Error checking buckets:', error);
      return false;
    }

    const bucketExists = buckets?.some(bucket => bucket.name === PRODUCT_IMAGES_BUCKET);
    
    if (!bucketExists) {
      console.log(`Bucket ${PRODUCT_IMAGES_BUCKET} does not exist, creating it...`);
      
      // Create the bucket if it doesn't exist
      const { error: createError } = await supabaseClient.storage.createBucket(
        PRODUCT_IMAGES_BUCKET,
        {
          public: true, // Allow public access to images
          fileSizeLimit: 5 * 1024 * 1024, // 5MB limit
          allowedMimeTypes: ['image/*'],
        }
      );

      if (createError) {
        console.error('Error creating bucket:', createError);
        return false;
      }

      console.log(`Successfully created bucket: ${PRODUCT_IMAGES_BUCKET}`);
    } else {
      console.log(`Bucket ${PRODUCT_IMAGES_BUCKET} already exists`);
    }

    return true;
  } catch (error) {
    console.error('Error in ensureProductImagesBucket:', error);
    return false;
  }
}

/**
 * Generate a unique filename for an image
 * @param file - The original file
 * @returns A unique filename with extension
 */
export function generateUniqueFileName(file: File): string {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2);
  const extension = file.name.split('.').pop() || 'jpg';
  return `${timestamp}-${randomString}.${extension}`;
}