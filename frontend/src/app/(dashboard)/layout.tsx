import Header from '@/components/layout/Header';
import Sidebar from '@/components/layout/Sidebar';
import Footer from '@/components/layout/Footer';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { SocketProvider } from '@/components/layout/SocketProvider';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <SocketProvider>
        <div className="min-h-screen bg-bg-base">
          <Sidebar />
          <div className="ml-64 flex flex-col min-h-screen">
            <Header />
            <main className="flex-1 mt-16 p-6">{children}</main>
            <Footer />
          </div>
        </div>
      </SocketProvider>
    </AuthGuard>
  );
}
