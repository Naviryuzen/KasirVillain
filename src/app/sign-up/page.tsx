'use client';

import { SignUp } from '@clerk/nextjs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Daftar Akun Baru</CardTitle>
          <CardDescription>
            Buat akun baru untuk menggunakan Kasir POS
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignUp
            routing="hash"
            signInUrl="/sign-in"
            redirectUrl="/role-selection"
          />
        </CardContent>
      </Card>
    </div>
  );
}