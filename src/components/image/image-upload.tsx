'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Upload, X, Image, AlertCircle } from 'lucide-react';
import { useImageUpload, formatFileSize, calculateSizeReduction } from '@/lib/image/image-upload';

interface ImageUploadProps {
  value?: string | null;
  onChange?: (url: string | null) => void;
  placeholder?: string;
  className?: string;
  compressionOptions?: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    format?: 'jpeg' | 'png' | 'webp';
  };
  uploadUrl?: string;
  uploadHeaders?: Record<string, string>;
  productId?: string; // Product ID for Supabase Storage organization
}

export function ImageUpload({
  value,
  onChange,
  placeholder = 'Klik atau seret gambar ke area ini',
  className = '',
  compressionOptions,
  uploadUrl,
  uploadHeaders,
  productId
}: ImageUploadProps) {
  const [originalSize, setOriginalSize] = useState<number>(0);
  const [compressedSize, setCompressedSize] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  
  const {
    uploading,
    progress,
    error,
    preview,
    publicUrl,
    fileInputRef,
    handleFileSelect,
    openFileDialog,
    reset
  } = useImageUpload(compressionOptions, productId);

  // Handle file selection
  const handleSelectFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const file = files[0];
    setOriginalSize(file.size);

    const uploadedUrl = await handleFileSelect(files);
    
    if (!uploadedUrl) return;

    // If we have a compressed file, calculate its size
    // Note: We don't have direct access to the compressed file size when using Supabase
    // So we'll estimate it based on the original file size
    const estimatedCompressedSize = Math.round(file.size * 0.3); // Estimate 70% compression
    setCompressedSize(estimatedCompressedSize);

    // Use the uploaded URL (either from Supabase or data URL)
    onChange?.(uploadedUrl);
  };

  // Handle drag and drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleSelectFile(e.dataTransfer.files);
  };

  // Handle file input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleSelectFile(e.target.files);
  };

  // Remove image
  const handleRemove = () => {
    reset();
    onChange?.(null);
    setOriginalSize(0);
    setCompressedSize(0);
  };

  // Reset when value changes externally
  useEffect(() => {
    if (!value) {
      reset();
      setOriginalSize(0);
      setCompressedSize(0);
    }
  }, [value]);

  return (
    <div className={`space-y-2 ${className}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="hidden"
      />
      
      {value || preview || publicUrl ? (
        <Card className="relative">
          <CardContent className="p-0">
            <div className="relative">
              <img
                src={value || publicUrl || preview || ''}
                alt="Uploaded image"
                className="w-full h-auto max-h-64 object-contain rounded-md"
              />
              
              {!uploading && (
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-8 w-8"
                  onClick={handleRemove}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            
            {uploading && (
              <div className="p-4">
                <div className="flex justify-between text-sm mb-2">
                  <span>{productId ? 'Mengunggah ke Supabase...' : 'Memproses...'}</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </div>
            )}
            
            {!uploading && originalSize > 0 && compressedSize > 0 && (
              <div className="p-4 text-xs text-muted-foreground">
                <div className="flex justify-between">
                  <span>Ukuran asli:</span>
                  <span>{formatFileSize(originalSize)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Ukuran kompres:</span>
                  <span>{formatFileSize(compressedSize)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Reduksi:</span>
                  <span>{calculateSizeReduction(originalSize, compressedSize)}%</span>
                </div>
                {productId && (
                  <div className="flex justify-between mt-1">
                    <span>Penyimpanan:</span>
                    <span>
                      {(value || publicUrl)?.includes('supabase') ? 'Supabase Storage' : 'Database (Data URL)'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card
          className={`border-dashed cursor-pointer transition-colors ${
            isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
          }`}
          onClick={openFileDialog}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <CardContent className="flex flex-col items-center justify-center p-6 space-y-2">
            {uploading ? (
              <>
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <div className="text-sm text-muted-foreground">Memproses...</div>
                <div className="w-full max-w-xs bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                </div>
                <div className="text-sm text-muted-foreground">{placeholder}</div>
                <div className="text-xs text-muted-foreground">
                  PNG, JPG, WebP hingga 10MB
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
      
      {error && (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}