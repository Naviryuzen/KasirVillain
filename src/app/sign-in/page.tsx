'use client';

import { SignIn } from '@clerk/nextjs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Masuk ke Kasir POS</CardTitle>
          <CardDescription>
            Masuk dengan akun Anda untuk mengakses aplikasi
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignIn
            routing="hash"
            signUpUrl="/sign-up"
            redirectUrl="/role-selection"
          />
        </CardContent>
      </Card>
    </div>
  );
}