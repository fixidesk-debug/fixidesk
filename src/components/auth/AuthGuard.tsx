import { ReactNode, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Loader2 } from 'lucide-react';

interface AuthGuardProps {
  children: ReactNode;
  requireAuth?: boolean;
}

export const AuthGuard = ({ children, requireAuth = true }: AuthGuardProps) => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading) {
      if (requireAuth && !user) {
        // Redirect to login with return URL
        navigate('/login', { 
          state: { from: location.pathname },
          replace: true 
        });
      } else if (!requireAuth && user) {
        // Redirect authenticated users away from auth pages
        const from = location.state?.from || '/dashboard';
        navigate(from, { replace: true });
      }
    }
  }, [user, loading, requireAuth, navigate, location]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Show children if auth requirements are met
  if (requireAuth && user) {
    return <>{children}</>;
  }

  if (!requireAuth && !user) {
    return <>{children}</>;
  }

  // Return null while redirecting
  return null;
};

