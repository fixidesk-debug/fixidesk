import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/providers/AuthProvider';
import { I18nProvider } from '@/lib/i18n';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Loader2 } from 'lucide-react';
import ErrorBoundary from '@/components/ErrorBoundary';
import PageViewTracker from '@/components/PageViewTracker';

// Loading spinner component
const LoadingSpinner = () => (
  <div className="flex items-center justify-center min-h-screen bg-background">
    <div className="flex flex-col items-center space-y-4">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  </div>
);

// Analytics tracking function
const trackPageView = (path: string) => {
  // Add your analytics tracking logic here
  console.log('Page view:', path);
};

// AI Orchestrator hook
const useAIOrchestrator = () => {
  useEffect(() => {
    // Initialize AI orchestrator
    console.log('AI Orchestrator initialized');
  }, []);
};

// Lazy load components for better performance - mapped to existing files
const LandingPage = React.lazy(() => import('@/pages/Index'));
const AboutPage = React.lazy(() => import('@/pages/About'));
const IntegrationsPage = React.lazy(() => import('@/pages/Integrations'));
const BlogPage = React.lazy(() => import('@/pages/Blog'));
const CareersPage = React.lazy(() => import('@/pages/Careers'));
const SecurityPage = React.lazy(() => import('@/pages/Security'));
const StatusPage = React.lazy(() => import('@/pages/Status'));
const SupportPage = React.lazy(() => import('@/pages/Support'));
const HelpPage = React.lazy(() => import('@/pages/Support')); // Use Support as fallback
const TermsPage = React.lazy(() => import('@/pages/legal/TermsOfService'));
const PrivacyPage = React.lazy(() => import('@/pages/legal/PrivacyPolicy'));
const LoginPage = React.lazy(() => import('@/pages/Login'));
const SignupPage = React.lazy(() => import('@/pages/Register'));
const ForgotPasswordPage = React.lazy(() => import('@/pages/ForgotPassword'));
const ResetPasswordPage = React.lazy(() => import('@/pages/ResetPassword'));
const AcceptInvitationPage = React.lazy(() => import('@/pages/AcceptInvitation'));
const EmailVerificationPage = React.lazy(() => import('@/pages/EmailVerification'));
const BillingPage = React.lazy(() => import('@/pages/Billing'));
const Dashboard = React.lazy(() => import('@/pages/dashboard/Dashboard'));
const NotFoundPage = React.lazy(() => import('@/pages/NotFound'));
const UnifiedFixiDesk = React.lazy(() => import('@/pages/dashboard/UnifiedFixiDesk'));
const TicketsPage = React.lazy(() => import('@/pages/dashboard/Tickets'));
const AIChats = React.lazy(() => import('@/pages/dashboard/AIChats'));
const VoicePage = React.lazy(() => import('@/pages/dashboard/VoiceCalls'));
const SettingsPage = React.lazy(() => import('@/pages/dashboard/Settings'));
const UsersPage = React.lazy(() => import('@/pages/dashboard/UserManagement'));
const CRMPage = React.lazy(() => import('@/pages/dashboard/CRM'));
const MarketingPage = React.lazy(() => import('@/pages/dashboard/Marketing'));
const CampaignsPage = React.lazy(() => import('@/pages/dashboard/Campaigns'));
const AutomationsPage = React.lazy(() => import('@/pages/dashboard/Automations'));
const KnowledgePage = React.lazy(() => import('@/pages/dashboard/KnowledgeBase'));
const AnalyticsPage = React.lazy(() => import('@/pages/dashboard/Analytics'));
const AccountPage = React.lazy(() => import('@/pages/dashboard/AccountSettings'));
const DiagnosticsPage = React.lazy(() => import('@/pages/dashboard/Diagnostics'));
const PlatformTestingPage = React.lazy(() => import('./pages/dashboard/PlatformTesting'));
const AIAssistantPage = React.lazy(() => import('./pages/AIAssistantPage'));
const CallCenter = React.lazy(() => import('./components/ai-dashboard/CallCenter'));
const IntegratedDashboard = React.lazy(() => import('./components/dashboard/IntegratedDashboard'));
const ServiceManagementDashboard = React.lazy(() => import('./components/unified/ServiceManagementDashboard'));
const EnhancedChatwootDashboard = React.lazy(() => import('./components/chat/EnhancedChatwootDashboard'));
const EnhancedEspoCRMDashboard = React.lazy(() => import('./components/crm/EnhancedEspoCRMDashboard'));
const EnhancedMauticDashboard = React.lazy(() => import('./components/marketing/EnhancedMauticDashboard'));
const AIAutomationDashboard = React.lazy(() => import('./components/ai/AIAutomationDashboard'));
const AIControlCenter = React.lazy(() => import('./components/ai/AIControlCenter'));

// Create query client with optimized configuration
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (renamed from cacheTime)
    },
  },
});

function RouteTracker() {
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location]);
  return null;
}

function AppRoutes() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <Routes>
      {/* ============ PUBLIC ROUTES ============ */}
      {/* Landing & Marketing */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/integrations" element={<IntegrationsPage />} />
      <Route path="/blog" element={<BlogPage />} />
      <Route path="/careers" element={<CareersPage />} />
      <Route path="/security" element={<SecurityPage />} />
      <Route path="/status" element={<StatusPage />} />
      
      {/* Support & Help */}
      <Route path="/support" element={<SupportPage />} />
      <Route path="/help" element={<HelpPage />} />
      
      {/* Legal Pages */}
      <Route path="/legal/terms" element={<TermsPage />} />
      <Route path="/legal/privacy" element={<PrivacyPage />} />
      
      {/* ============ AUTHENTICATION ROUTES ============ */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      <Route path="/email-verification" element={<EmailVerificationPage />} />
      
      {/* ============ PROTECTED ROUTES ============ */}
      {/* Billing (Semi-Protected) */}
      <Route path="/billing" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <BillingPage />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Main Dashboard */}
      <Route path="/dashboard" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <IntegratedDashboard />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Unified Platform */}
      <Route path="/dashboard/unified" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <UnifiedFixiDesk />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Core Customer Service Modules */}
      <Route path="/dashboard/tickets" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <TicketsPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/tickets/:id" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <TicketsPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/ai-chats" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <AIChats />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/voice" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <VoicePage />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* CRM & Sales */}
      <Route path="/dashboard/crm" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <CRMPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/crm/enhanced" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <EnhancedEspoCRMDashboard />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Marketing & Campaigns */}
      <Route path="/dashboard/marketing" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <MarketingPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/marketing/enhanced" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <EnhancedMauticDashboard />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Chat & Communication */}
      <Route path="/dashboard/chat/enhanced" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <EnhancedChatwootDashboard />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Service Management */}
      <Route path="/dashboard/services" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <ServiceManagementDashboard />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/campaigns" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <CampaignsPage />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Automation & AI */}
      <Route path="/dashboard/ai-assistant" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <AIAssistantPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/ai-automation" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <AIAutomationDashboard />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/ai-control" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <AIControlCenter tenantId="default" />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Knowledge & Analytics */}
      <Route path="/dashboard/knowledge" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <KnowledgePage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/analytics" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <AnalyticsPage />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Administration */}
      <Route path="/dashboard/users" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <UsersPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/settings" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <SettingsPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/account" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <AccountPage />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* Development & Testing */}
      <Route path="/dashboard/diagnostics" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <DiagnosticsPage />
          </Suspense>
        </AuthGuard>
      } />
      <Route path="/dashboard/platform-testing" element={
        <AuthGuard>
          <Suspense fallback={<LoadingSpinner />}>
            <PlatformTestingPage />
          </Suspense>
        </AuthGuard>
      } />
      
      {/* ============ 404 FALLBACK ============ */}
      <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

const App: React.FC = () => {
  // Start AI processing - commented out to avoid import conflict
  // useAIOrchestrator();
  
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="system" storageKey="fixidesk-theme">
        <I18nProvider>
          <AuthProvider>
            <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <PageViewTracker />
              <AppRoutes />
            </Router>
            <Toaster />
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
