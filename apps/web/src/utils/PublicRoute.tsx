import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import SkeletonLoader from '../components/SkeletonLoader';

interface PublicRouteProps {
  children: React.ReactNode;
}


export const PublicRoute = ({ children }: PublicRouteProps) => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-container">
        <SkeletonLoader type="detail-page" />
      </div>
    );
  }

  if (currentUser) {
    return <Navigate to="/library" replace />;
  }

  return <>{children}</>;
};

