import { Service } from '@/types';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, Wrench, TrendingUp } from 'lucide-react';

interface ServiceCardViewProps {
  services: Service[];
  onEditService: (service: Service) => void;
  onDeleteService: (id: string, name: string) => void;
}

export function ServiceCardView({
  services,
  onEditService,
  onDeleteService
}: ServiceCardViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6 flex-container">
      {services.map((service) => {
        const profit = service.harga_jual - service.harga_beli;
        const profitPercentage = (profit / service.harga_beli) * 100;
        
        return (
          <Card key={service.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardContent className="p-3 sm:p-4">
              {/* Service Header */}
              <div className="flex items-center gap-2 sm:gap-3 mb-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-md flex items-center justify-center flex-shrink-0">
                  <Wrench className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm sm:text-lg truncate" title={service.nama}>
                    {service.nama}
                  </h3>
                  <div className="flex items-center gap-1 text-xs sm:text-sm text-green-600">
                    <TrendingUp className="h-3 w-3" />
                    <span>{profitPercentage.toFixed(1)}%</span>
                  </div>
                </div>
              </div>

              {/* Service Details */}
              <div className="space-y-3">
                {service.keterangan && (
                  <div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Keterangan:</p>
                    <p className="text-xs sm:text-sm line-clamp-2">{service.keterangan}</p>
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  <div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Harga Beli:</p>
                    <p className="font-medium text-xs sm:text-sm">Rp {service.harga_beli.toLocaleString('id-ID')}</p>
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Harga Jual:</p>
                    <p className="font-medium text-xs sm:text-sm">Rp {service.harga_jual.toLocaleString('id-ID')}</p>
                  </div>
                </div>
                
                <div className="bg-green-50 p-2 sm:p-3 rounded-md">
                  <div className="flex justify-between items-center">
                    <span className="text-xs sm:text-sm text-green-700 font-medium">Keuntungan:</span>
                    <span className="font-bold text-xs sm:text-sm text-green-700">
                      Rp {profit.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="mt-1 w-full bg-green-200 rounded-full h-1.5 sm:h-2">
                    <div
                      className="bg-green-500 h-1.5 sm:h-2 rounded-full"
                      style={{ width: `${Math.min(profitPercentage, 100)}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-between gap-2 mt-4 pt-3 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEditService(service)}
                  className="gap-1 flex-1 text-xs sm:text-sm h-8 sm:h-9"
                >
                  <Edit className="h-3 w-3" />
                  <span className="hidden sm:inline">Edit</span>
                  <span className="sm:hidden">Ubah</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDeleteService(service.id, service.nama)}
                  className="gap-1 text-destructive hover:text-destructive flex-1 text-xs sm:text-sm h-8 sm:h-9"
                >
                  <Trash2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Hapus</span>
                  <span className="sm:hidden">Hps</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}