import { Product } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, Package } from 'lucide-react';
import { ImagePreviewDialog } from '@/components/image/image-preview-dialog';
import { useState } from 'react';

interface ProductListViewProps {
  products: Product[];
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: string, name: string) => void;
  getStockBadge: (stok: number, stokMinimum?: number | null, stokKritis?: number | null) => React.ReactElement;
}

export function ProductListView({
  products,
  onEditProduct,
  onDeleteProduct,
  getStockBadge
}: ProductListViewProps) {
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Gambar</TableHead>
            <TableHead>Nama Produk</TableHead>
            <TableHead>Barcode</TableHead>
            <TableHead>Supplier</TableHead>
            <TableHead>Harga Beli</TableHead>
            <TableHead>Harga Jual</TableHead>
            <TableHead>Stok</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                Tidak ada produk yang sesuai dengan filter
              </TableCell>
            </TableRow>
          ) : (
            products.map((product) => (
              <TableRow key={product.id}>
                <TableCell>
                  {product.gambar_url ? (
                    <img
                      src={product.gambar_url}
                      alt={product.nama}
                      className="w-12 h-12 object-cover rounded-md cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => setPreviewImage({ url: product.gambar_url!, name: product.nama })}
                    />
                  ) : (
                    <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center">
                      <Package className="h-6 w-6 text-gray-400" />
                    </div>
                  )}
                </TableCell>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    {product.nama}
                  </div>
                </TableCell>
                <TableCell>{product.barcode || '-'}</TableCell>
                <TableCell>{product.supplier || '-'}</TableCell>
                <TableCell>Rp {product.harga_beli.toLocaleString('id-ID')}</TableCell>
                <TableCell>Rp {product.harga_jual.toLocaleString('id-ID')}</TableCell>
                <TableCell>{product.stok}</TableCell>
                <TableCell>{getStockBadge(product.stok, product.stok_minimum, product.stok_kritis)}</TableCell>
                <TableCell className="text-right p-1 sm:p-2">
                  <div className="flex justify-end gap-1 sm:gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onEditProduct(product)}
                      className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0"
                    >
                      <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeleteProduct(product.id, product.nama)}
                      className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0"
                    >
                      <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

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