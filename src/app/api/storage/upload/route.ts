import { supabaseAdmin } from '@/lib/db/supabase';
import { generateUniqueFileName } from '@/lib/storage/supabase-storage';

// Storage bucket name for product images
const PRODUCT_IMAGES_BUCKET = 'product-images';

export async function POST(request: Request) {
  try {
    // Get the form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const productId = formData.get('productId') as string;

    if (!file || !productId) {
      return Response.json(
        { error: 'Missing file or productId' },
        { status: 400 }
      );
    }

    // Check if it's an image
    if (!file.type.startsWith('image/')) {
      return Response.json(
        { error: 'File must be an image' },
        { status: 400 }
      );
    }

    // Check file size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      return Response.json(
        { error: 'File size must be less than 5MB' },
        { status: 400 }
      );
    }

    // Ensure the bucket exists using admin client
    if (!supabaseAdmin) {
      return Response.json(
        { error: 'Supabase admin client not available' },
        { status: 500 }
      );
    }

    // Check if bucket exists
    const { data: buckets } = await supabaseAdmin.storage.listBuckets();
    const bucketExists = buckets?.some(bucket => bucket.name === PRODUCT_IMAGES_BUCKET);
    
    if (!bucketExists) {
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
          { error: `Failed to create storage bucket: ${createError.message}` },
          { status: 500 }
        );
      }

      console.log(`Created bucket: ${PRODUCT_IMAGES_BUCKET}`);
    }

    // Generate a unique filename
    const fileName = generateUniqueFileName(file);
    const filePath = `${productId}/${fileName}`;

    // Upload the file to Supabase Storage using admin client
    const { data, error } = await supabaseAdmin.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
      });

    if (error) {
      console.error('Error uploading image to Supabase:', error);
      return Response.json(
        { error: `Upload failed: ${error.message}` },
        { status: 500 }
      );
    }

    // Get the public URL
    const { data: publicUrlData } = supabaseAdmin.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    return Response.json({
      success: true,
      url: publicUrlData.publicUrl,
      path: filePath
    });

  } catch (error) {
    console.error('Error in upload API:', error);
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}