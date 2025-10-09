import { Service } from '@/types';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, Wrench } from 'lucide-react';

interface ServiceGridViewProps {
  services: Service[];
  onEditService: (service: Service) => void;
  onDeleteService: (id: string, name: string) => void;
}

export function ServiceGridView({
  services,
  onEditService,
  onDeleteService
}: ServiceGridViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {services.map((service) => {
        const profit = service.harga_jual - service.harga_beli;
        const profitPercentage = (profit / service.harga_beli) * 100;
        
        return (
          <Card key={service.id} className="overflow-hidden hover:shadow-md transition-shadow">
            <CardContent className="p-0">
              <div className="relative h-32 bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
                <Wrench className="h-12 w-12 text-blue-500" />
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-lg truncate" title={service.nama}>
                  {service.nama}
                </h3>
                <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                  {service.keterangan || 'Tidak ada keterangan'}
                </p>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-muted-foreground">Harga Jual:</span>
                  <span className="font-medium">Rp {service.harga_jual.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Keuntungan:</span>
                  <span className="font-medium text-green-600">
                    Rp {profit.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground text-right">
                  {profitPercentage.toFixed(1)}%
                </div>
              </div>
            </CardContent>
            <CardFooter className="p-3 pt-0 flex justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEditService(service)}
                className="gap-1"
              >
                <Edit className="h-3 w-3" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDeleteService(service.id, service.nama)}
                className="gap-1 text-destructive hover:text-destructive"
              >
                <Trash2 className="h-3 w-3" />
                Hapus
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}