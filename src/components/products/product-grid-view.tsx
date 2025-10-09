import { Product } from '@/types';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, Package } from 'lucide-react';
import { ImagePreviewDialog } from '@/components/image/image-preview-dialog';
import { useState } from 'react';

interface ProductGridViewProps {
  products: Product[];
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: string, name: string) => void;
  getStockBadge: (stok: number, stokMinimum?: number | null, stokKritis?: number | null) => React.ReactElement;
}

export function ProductGridView({
  products,
  onEditProduct,
  onDeleteProduct,
  getStockBadge
}: ProductGridViewProps) {
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 flex-container">
        {products.map((product) => (
          <Card key={product.id} className="overflow-hidden hover:shadow-md transition-shadow">
            <CardContent className="p-0">
              {/* Product Image */}
              <div className="relative h-32 sm:h-40 lg:h-48 bg-gray-100">
                {product.gambar_url ? (
                  <img
                    src={product.gambar_url}
                    alt={product.nama}
                    className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => setPreviewImage({ url: product.gambar_url!, name: product.nama })}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400" />
                  </div>
                )}
                <div className="absolute top-2 right-2">
                  {getStockBadge(product.stok, product.stok_minimum, product.stok_kritis)}
                </div>
              </div>
              
              {/* Product Details */}
              <div className="p-3 sm:p-4">
                <h3 className="font-semibold text-sm sm:text-lg truncate" title={product.nama}>
                  {product.nama}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground mb-2">
                  {product.barcode || 'No barcode'}
                </p>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs sm:text-sm text-muted-foreground">Stok:</span>
                  <span className="font-medium text-xs sm:text-sm">{product.stok}</span>
                </div>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Beli:</p>
                    <p className="font-medium text-xs sm:text-sm">Rp {product.harga_beli.toLocaleString('id-ID')}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs sm:text-sm text-muted-foreground">Jual:</p>
                    <p className="font-medium text-xs sm:text-sm">Rp {product.harga_jual.toLocaleString('id-ID')}</p>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="p-2 sm:p-3 pt-0 flex justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEditProduct(product)}
                className="gap-1 flex-1 mr-1 text-xs sm:text-sm h-7 sm:h-8"
              >
                <Edit className="h-3 w-3" />
                <span className="hidden sm:inline">Edit</span>
                <span className="sm:hidden">Ubah</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDeleteProduct(product.id, product.nama)}
                className="gap-1 text-destructive hover:text-destructive flex-1 ml-1 text-xs sm:text-sm h-7 sm:h-8"
              >
                <Trash2 className="h-3 w-3" />
                <span className="hidden sm:inline">Hapus</span>
                <span className="sm:hidden">Hps</span>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* Image Preview Dialog */}
      {previewImage && (
        <ImagePreviewDialog
          isOpen={!!previewImage}
          onClose={() => setPreviewImage(null)}
          imageUrl={previewImage.url}
          imageName={previewImage.name}
        />
      )}
    </>
  );
}