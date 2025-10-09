import { Customer } from '@/types';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, User, Phone, Car, MapPin } from 'lucide-react';

interface CustomerGridViewProps {
  customers: Customer[];
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string, name: string) => void;
}

export function CustomerGridView({
  customers,
  onEditCustomer,
  onDeleteCustomer
}: CustomerGridViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {customers.map((customer) => (
        <Card key={customer.id} className="overflow-hidden hover:shadow-md transition-shadow">
          <CardContent className="p-0">
            <div className="relative h-32 bg-gradient-to-br from-purple-50 to-pink-100 flex items-center justify-center">
              <User className="h-12 w-12 text-purple-500" />
            </div>
            <div className="p-4">
              <h3 className="font-semibold text-lg truncate" title={customer.nama}>
                {customer.nama}
              </h3>
              <div className="space-y-2 mt-2">
                {customer.no_hp && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-3 w-3 text-muted-foreground" />
                    <span className="truncate">{customer.no_hp}</span>
                  </div>
                )}
                {customer.no_kendaraan && (
                  <div className="flex items-center gap-2 text-sm">
                    <Car className="h-3 w-3 text-muted-foreground" />
                    <span className="truncate">{customer.no_kendaraan}</span>
                  </div>
                )}
                {customer.alamat && (
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    <span className="truncate">{customer.alamat}</span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
          <CardFooter className="p-3 pt-0 flex justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEditCustomer(customer)}
              className="gap-1"
            >
              <Edit className="h-3 w-3" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDeleteCustomer(customer.id, customer.nama)}
              className="gap-1 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
              Hapus
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}