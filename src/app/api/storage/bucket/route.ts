import { supabaseAdmin } from '@/lib/db/supabase';

// Storage bucket name for product images
const PRODUCT_IMAGES_BUCKET = 'product-images';

export async function POST() {
  try {
    // Check if admin client is available
    if (!supabaseAdmin) {
      return Response.json(
        { error: 'Supabase admin client not available' },
        { status: 500 }
      );
    }

    // Check if bucket exists
    const { data: buckets, error } = await supabaseAdmin.storage.listBuckets();
    
    if (error) {
      console.error('Error checking buckets:', error);
      return Response.json(
        { error: `Failed to check buckets: ${error.message}` },
        { status: 500 }
      );
    }

    const bucketExists = buckets?.some(bucket => bucket.name === PRODUCT_IMAGES_BUCKET);
    
    if (!bucketExists) {
      console.log(`Bucket ${PRODUCT_IMAGES_BUCKET} does not exist, creating it...`);
      
      // Create the bucket if it doesn't exist
      const { error: createError } = await supabaseAdmin.storage.createBucket(
        PRODUCT_IMAGES_BUCKET,
        {
          public: true, // Allow public access to images
          fileSizeLimit: 5 * 1024 * 1024, // 5MB limit
          allowedMimeTypes: ['image/*'],
        }
      );

      if (createError) {
        console.error('Error creating bucket:', createError);
        return Response.json(
          { error: `Failed to create bucket: ${createError.message}` },
          { status: 500 }
        );
      }

      console.log(`Successfully created bucket: ${PRODUCT_IMAGES_BUCKET}`);
      return Response.json({
        success: true,
        message: `Bucket ${PRODUCT_IMAGES_BUCKET} created successfully`,
        created: true
      });
    } else {
      console.log(`Bucket ${PRODUCT_IMAGES_BUCKET} already exists`);
      return Response.json({
        success: true,
        message: `Bucket ${PRODUCT_IMAGES_BUCKET} already exists`,
        created: false
      });
    }
  } catch (error) {
    console.error('Error in bucket API:', error);
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}