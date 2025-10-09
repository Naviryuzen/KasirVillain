'use client';

import { useState, useRef } from 'react';
import { uploadProductImage, generateUniqueFileName } from '@/lib/storage/supabase-storage';

// Image compression options
export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0-1
  format?: 'jpeg' | 'png' | 'webp';
}

// Default compression options
const DEFAULT_OPTIONS: CompressionOptions = {
  maxWidth: 1024,
  maxHeight: 1024,
  quality: 0.8,
  format: 'jpeg'
};

/**
 * Compress an image file
 * @param file - The image file to compress
 * @param options - Compression options
 * @returns A Promise that resolves to the compressed image file
 */
export function compressImage(file: File, options: CompressionOptions = {}): Promise<File> {
  return new Promise((resolve, reject) => {
    // Merge options with defaults
    const opts = { ...DEFAULT_OPTIONS, ...options };

    // Create a FileReader to read the file
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        // Calculate new dimensions
        let { width, height } = img;
        const { maxWidth = width, maxHeight = height } = opts;

        if (width > maxWidth) {
          height = (maxWidth / width) * height;
          width = maxWidth;
        }

        if (height > maxHeight) {
          width = (maxHeight / height) * width;
          height = maxHeight;
        }

        // Create a canvas for the new image
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }

        // Draw the image on the canvas
        ctx.drawImage(img, 0, 0, width, height);

        // Convert the canvas to a blob
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to create blob'));
              return;
            }

            // Create a new File with the compressed image
            const compressedFile = new File(
              [blob],
              file.name,
              { type: `image/${opts.format}`, lastModified: Date.now() }
            );

            resolve(compressedFile);
          },
          `image/${opts.format}`,
          opts.quality
        );
      };
      img.onerror = () => reject(new Error('Failed to load image'));
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
  });
}

/**
 * Convert a file to a data URL
 * @param file - The file to convert
 * @returns A Promise that resolves to the data URL
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      resolve(event.target?.result as string);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
  });
}

/**
 * Upload an image to a server
 * @param file - The image file to upload
 * @param url - The upload URL
 * @param headers - Optional headers to include in the request
 * @returns A Promise that resolves to the upload response
 */
export async function uploadImage(
  file: File,
  url: string,
  headers: Record<string, string> = {}
): Promise<any> {
  const formData = new FormData();
  formData.append('image', file);

  try {
    const response = await fetch(url, {
      method: 'POST',
      body: formData,
      headers
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    throw new Error(`Upload error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Hook for image upload with compression and Supabase Storage
 * @param options - Compression options
 * @param productId - Product ID for organizing images in Supabase Storage
 * @returns An object with upload state and functions
 */
export function useImageUpload(options: CompressionOptions = {}, productId?: string) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Handle file selection
   * @param files - The selected files
   * @returns A Promise that resolves to the public URL of the uploaded image
   */
  const handleFileSelect = async (files: FileList | null): Promise<string | null> => {
    if (!files || files.length === 0) return null;

    const file = files[0];

    // Check if it's an image
    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar');
      return null;
    }

    try {
      setUploading(true);
      setError(null);
      setProgress(10);

      // Compress the image
      const compressedFile = await compressImage(file, options);
      setProgress(30);

      // Create preview
      const dataUrl = await fileToDataUrl(compressedFile);
      setPreview(dataUrl);
      setProgress(50);

      // If productId is provided, upload to Supabase Storage
      if (productId) {
        setProgress(60);
        
        const fileName = generateUniqueFileName(compressedFile);
        const { url, error: uploadError } = await uploadProductImage(
          compressedFile,
          productId,
          fileName
        );

        if (uploadError) {
          console.warn('Failed to upload to Supabase Storage, falling back to data URL:', uploadError);
          // Fall back to data URL if Supabase upload fails
          setProgress(100);
          return dataUrl;
        }

        setPublicUrl(url);
        setProgress(100);
        return url;
      } else {
        // If no productId, just return the data URL
        setProgress(100);
        return dataUrl;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar');
      return null;
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  /**
   * Open the file selection dialog
   */
  const openFileDialog = () => {
    fileInputRef.current?.click();
  };

  /**
   * Reset the upload state
   */
  const reset = () => {
    setPreview(null);
    setPublicUrl(null);
    setError(null);
    setProgress(0);
    setUploading(false);
  };

  return {
    uploading,
    progress,
    error,
    preview,
    publicUrl,
    fileInputRef,
    handleFileSelect,
    openFileDialog,
    reset
  };
}

/**
 * Generate a unique filename for an uploaded image
 * @param file - The original file
 * @returns A unique filename
 */
export function generateUniqueFilename(file: File): string {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2);
  const extension = file.name.split('.').pop() || 'jpg';
  return `${timestamp}_${randomString}.${extension}`;
}

/**
 * Calculate the size reduction percentage
 * @param originalSize - The original file size in bytes
 * @param compressedSize - The compressed file size in bytes
 * @returns The size reduction percentage
 */
export function calculateSizeReduction(originalSize: number, compressedSize: number): number {
  if (originalSize === 0) return 0;
  return Math.round(((originalSize - compressedSize) / originalSize) * 100);
}

/**
 * Format file size in a human-readable way
 * @param bytes - The file size in bytes
 * @returns A formatted file size string
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}