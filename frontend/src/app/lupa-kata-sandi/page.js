import AuthForm from '@/components/auth-form';

export const metadata = { title: 'Lupa Kata Sandi | VenueConnect Polinela' };

export default function ForgotPasswordPage() {
  return <AuthForm mode="forgot" />;
}
