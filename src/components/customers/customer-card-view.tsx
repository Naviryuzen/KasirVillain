import { Customer } from '@/types';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, User, Phone, Car, MapPin, Calendar } from 'lucide-react';

interface CustomerCardViewProps {
  customers: Customer[];
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string, name: string) => void;
}

export function CustomerCardView({
  customers,
  onEditCustomer,
  onDeleteCustomer
}: CustomerCardViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 md:gap-6 flex-container">
      {customers.map((customer) => (
        <Card key={customer.id} className="overflow-hidden hover:shadow-lg transition-shadow">
          <CardContent className="p-3 sm:p-4">
            {/* Customer Header */}
            <div className="flex items-center gap-2 sm:gap-3 mb-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-purple-50 to-pink-100 rounded-md flex items-center justify-center flex-shrink-0">
                <User className="h-5 w-5 sm:h-6 sm:w-6 text-purple-500" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm sm:text-lg truncate" title={customer.nama}>
                  {customer.nama}
                </h3>
                <div className="text-xs sm:text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    <span>Pelanggan</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Customer Details */}
            <div className="space-y-2 sm:space-y-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <Phone className={`h-3 w-3 sm:h-4 sm:w-4 ${customer.no_hp ? 'text-muted-foreground' : 'text-gray-300'} flex-shrink-0`} />
                <span className={`${customer.no_hp ? '' : 'text-muted-foreground'} truncate`}>
                  {customer.no_hp || 'Tidak ada nomor HP'}
                </span>
              </div>
              
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <Car className={`h-3 w-3 sm:h-4 sm:w-4 ${customer.no_kendaraan ? 'text-muted-foreground' : 'text-gray-300'} flex-shrink-0`} />
                <span className={`${customer.no_kendaraan ? '' : 'text-muted-foreground'} truncate`}>
                  {customer.no_kendaraan || 'Tidak ada nomor kendaraan'}
                </span>
              </div>
              
              <div className="flex items-start gap-2 text-xs sm:text-sm">
                <MapPin className={`h-3 w-3 sm:h-4 sm:w-4 ${customer.alamat ? 'text-muted-foreground' : 'text-gray-300'} flex-shrink-0 mt-0.5`} />
                <span className={`${customer.alamat ? '' : 'text-muted-foreground'} break-words line-clamp-2`}>
                  {customer.alamat || 'Tidak ada alamat'}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-between gap-2 mt-4 pt-3 border-t">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEditCustomer(customer)}
                className="gap-1 flex-1 text-xs sm:text-sm h-8 sm:h-9"
              >
                <Edit className="h-3 w-3" />
                <span className="hidden sm:inline">Edit</span>
                <span className="sm:hidden">Ubah</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDeleteCustomer(customer.id, customer.nama)}
                className="gap-1 text-destructive hover:text-destructive flex-1 text-xs sm:text-sm h-8 sm:h-9"
              >
                <Trash2 className="h-3 w-3" />
                <span className="hidden sm:inline">Hapus</span>
                <span className="sm:hidden">Hps</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}