import { Service } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, Wrench } from 'lucide-react';

interface ServiceListViewProps {
  services: Service[];
  onEditService: (service: Service) => void;
  onDeleteService: (id: string, name: string) => void;
}

export function ServiceListView({
  services,
  onEditService,
  onDeleteService
}: ServiceListViewProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nama Layanan</TableHead>
          <TableHead>Keterangan</TableHead>
          <TableHead>Harga Beli</TableHead>
          <TableHead>Harga Jual</TableHead>
          <TableHead>Keuntungan</TableHead>
          <TableHead className="text-right">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {services.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
              Tidak ada layanan yang sesuai dengan pencarian
            </TableCell>
          </TableRow>
        ) : (
          services.map((service) => {
            const profit = service.harga_jual - service.harga_beli;
            const profitPercentage = (profit / service.harga_beli) * 100;
            
            return (
              <TableRow key={service.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-muted-foreground" />
                    {service.nama}
                  </div>
                </TableCell>
                <TableCell>{service.keterangan || '-'}</TableCell>
                <TableCell>Rp {service.harga_beli.toLocaleString('id-ID')}</TableCell>
                <TableCell>Rp {service.harga_jual.toLocaleString('id-ID')}</TableCell>
                <TableCell>
                  <div>
                    <div>Rp {profit.toLocaleString('id-ID')}</div>
                    <div className="text-xs text-muted-foreground">
                      {profitPercentage.toFixed(1)}%
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-right p-1 sm:p-2">
                  <div className="flex justify-end gap-1 sm:gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onEditService(service)}
                      className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0"
                    >
                      <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeleteService(service.id, service.nama)}
                      className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0"
                    >
                      <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
}