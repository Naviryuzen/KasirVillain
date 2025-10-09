import { Product } from '@/types';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, Package, BarChart3 } from 'lucide-react';
import { ImagePreviewDialog } from '@/components/image/image-preview-dialog';
import { useState } from 'react';

interface ProductCardViewProps {
  products: Product[];
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: string, name: string) => void;
  getStockBadge: (stok: number, stokMinimum?: number | null, stokKritis?: number | null) => React.ReactElement;
}

export function ProductCardView({
  products,
  onEditProduct,
  onDeleteProduct,
  getStockBadge
}: ProductCardViewProps) {
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-6 flex-container">
        {products.map((product) => (
          <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardContent className="p-4">
              {/* Product Header with Title and Badge */}
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1 min-w-0 pr-2">
                  <h3 className="font-semibold text-lg truncate" title={product.nama}>
                    {product.nama}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {product.barcode || 'No barcode'}
                  </p>
                </div>
                <div className="flex-shrink-0">
                  {getStockBadge(product.stok, product.stok_minimum, product.stok_kritis)}
                </div>
              </div>

              {/* Product Image */}
              <div className="relative h-40 bg-gray-100 rounded-md mb-4">
                {product.gambar_url ? (
                  <img
                    src={product.gambar_url}
                    alt={product.nama}
                    className="w-full h-full object-cover rounded-md cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => setPreviewImage({ url: product.gambar_url!, name: product.nama })}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center rounded-md">
                    <Package className="h-12 w-12 text-gray-400" />
                  </div>
                )}
              </div>
              
              {/* Product Details */}
              <div className="space-y-2 mb-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Stok:</span>
                  <span className="font-medium">{product.stok}</span>
                </div>
                
                {product.supplier && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Supplier:</span>
                    <span className="font-medium text-sm truncate max-w-[150px]" title={product.supplier}>
                      {product.supplier}
                    </span>
                  </div>
                )}
                
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Harga Beli:</span>
                  <span className="font-medium">Rp {product.harga_beli.toLocaleString('id-ID')}</span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Harga Jual:</span>
                  <span className="font-medium">Rp {product.harga_jual.toLocaleString('id-ID')}</span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Margin:</span>
                  <span className="font-medium text-green-600">
                    Rp {((product.harga_jual - product.harga_beli).toLocaleString('id-ID'))}
                  </span>
                </div>
              </div>
              
              {/* Product Tags */}
              {product.tags && product.tags.length > 0 && (
                <div className="mb-3">
                  <div className="flex flex-wrap gap-1">
                    {product.tags.map((tag, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-between pt-2 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEditProduct(product)}
                  className="gap-1 flex-1 mr-2"
                >
                  <Edit className="h-3 w-3" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDeleteProduct(product.id, product.nama)}
                  className="gap-1 text-destructive hover:text-destructive flex-1"
                >
                  <Trash2 className="h-3 w-3" />
                  Hapus
                </Button>
              </div>
            </CardContent>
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