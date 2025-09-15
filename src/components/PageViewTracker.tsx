import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const PageViewTracker: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    // Track page views - in a real application, send to analytics service
    console.log('Page view tracked:', location.pathname);
  }, [location.pathname]);

  return null;
};

export default PageViewTracker;
