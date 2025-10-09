import { Customer } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, User, Phone, Car, MapPin } from 'lucide-react';

interface CustomerListViewProps {
  customers: Customer[];
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string, name: string) => void;
}

export function CustomerListView({
  customers,
  onEditCustomer,
  onDeleteCustomer
}: CustomerListViewProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nama</TableHead>
          <TableHead>Nomor HP</TableHead>
          <TableHead>Nomor Kendaraan</TableHead>
          <TableHead>Alamat</TableHead>
          <TableHead className="text-right">Aksi</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {customers.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
              Tidak ada pelanggan yang sesuai dengan pencarian
            </TableCell>
          </TableRow>
        ) : (
          customers.map((customer) => (
            <TableRow key={customer.id}>
              <TableCell className="font-medium">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  {customer.nama}
                </div>
              </TableCell>
              <TableCell>
                {customer.no_hp ? (
                  <div className="flex items-center gap-1">
                    <Phone className="h-3 w-3 text-muted-foreground" />
                    {customer.no_hp}
                  </div>
                ) : (
                  '-'
                )}
              </TableCell>
              <TableCell>
                {customer.no_kendaraan ? (
                  <div className="flex items-center gap-1">
                    <Car className="h-3 w-3 text-muted-foreground" />
                    {customer.no_kendaraan}
                  </div>
                ) : (
                  '-'
                )}
              </TableCell>
              <TableCell>
                {customer.alamat ? (
                  <div className="flex items-center gap-1 max-w-xs truncate">
                    <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    <span className="truncate">{customer.alamat}</span>
                  </div>
                ) : (
                  '-'
                )}
              </TableCell>
              <TableCell className="text-right p-1 sm:p-2">
                <div className="flex justify-end gap-1 sm:gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onEditCustomer(customer)}
                    className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0"
                  >
                    <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onDeleteCustomer(customer.id, customer.nama)}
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
  );
}