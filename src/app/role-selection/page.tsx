'use client';

import { useState } from 'react';
import { Shield, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useRoleSelection } from '@/lib/auth/clerk';
import { useRouter } from 'next/navigation';

export default function RoleSelectionPage() {
  const [selectedRole, setSelectedRole] = useState<'owner' | 'karyawan' | null>(null);
  const [pin, setPin] = useState('');
  const { selectRole, isLoading, error } = useRoleSelection();
  const router = useRouter();

  const handleRoleSelect = (role: 'owner' | 'karyawan') => {
    setSelectedRole(role);
    setPin('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedRole || !pin) return;
    
    const success = await selectRole(selectedRole, pin);
    
    if (success) {
      router.push('/kasir');
    }
  };

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only allow numbers and limit to 6 digits
    const value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    setPin(value);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            Pilih Peran Anda
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Silakan pilih peran dan masukkan PIN 6 digit untuk melanjutkan
          </p>
        </div>

        <div className="space-y-6">
          {/* Role Selection */}
          <div className="grid grid-cols-2 gap-4">
            <Card
              className={`cursor-pointer transition-all ${
                selectedRole === 'owner'
                  ? 'ring-2 ring-blue-500 bg-blue-50'
                  : 'hover:bg-gray-50'
              }`}
              onClick={() => handleRoleSelect('owner')}
            >
              <CardContent className="pt-6 pb-6 text-center">
                <div className="flex items-center justify-center mb-3">
                  <Shield className="h-8 w-8 text-blue-600" />
                </div>
                <CardTitle className="text-lg mb-1">Pemilik</CardTitle>
                <CardDescription className="text-xs">
                  Akses penuh ke semua fitur
                </CardDescription>
              </CardContent>
            </Card>

            <Card
              className={`cursor-pointer transition-all ${
                selectedRole === 'karyawan'
                  ? 'ring-2 ring-blue-500 bg-blue-50'
                  : 'hover:bg-gray-50'
              }`}
              onClick={() => handleRoleSelect('karyawan')}
            >
              <CardContent className="pt-6 pb-6 text-center">
                <div className="flex items-center justify-center mb-3">
                  <User className="h-8 w-8 text-green-600" />
                </div>
                <CardTitle className="text-lg mb-1">Karyawan</CardTitle>
                <CardDescription className="text-xs">
                  Akses terbatas ke fitur kasir
                </CardDescription>
              </CardContent>
            </Card>
          </div>

          {/* PIN Input Form */}
          {selectedRole && (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center mb-4">
                  <CardTitle className="text-lg">
                    Masukkan PIN {selectedRole === 'owner' ? 'Pemilik' : 'Karyawan'}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    PIN default: {selectedRole === 'owner' ? '123456' : '654321'}
                  </CardDescription>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="pin">PIN 6 Digit</Label>
                    <Input
                      id="pin"
                      type="password"
                      value={pin}
                      onChange={handlePinChange}
                      placeholder="Masukkan 6 digit PIN"
                      className="text-center text-lg tracking-widest"
                      maxLength={6}
                      autoFocus
                    />
                  </div>

                  {error && (
                    <div className="text-sm text-red-600 text-center bg-red-50 p-2 rounded">
                      {error}
                    </div>
                  )}

                  <div className="flex space-x-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setSelectedRole(null)}
                      disabled={isLoading}
                    >
                      Kembali
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={isLoading || pin.length !== 6}
                    >
                      {isLoading ? 'Memverifikasi...' : 'Masuk'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Demo Note */}
          <div className="text-center text-xs text-gray-500 bg-yellow-50 p-3 rounded">
            <p>
              <strong>Mode Demo:</strong> Gunakan PIN default untuk masuk.
              PIN dapat diubah di menu Pengaturan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}