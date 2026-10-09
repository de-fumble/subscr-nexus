import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import SuspendedAccount from "./pages/SuspendedAccount";
import SuperAdminAppeals from "./pages/SuperAdminAppeals";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import UserDashboard from "./pages/UserDashboard";
import CreatePlan from "./pages/CreatePlan";
import Plans from "./pages/Plans";
import Subscribe from "./pages/Subscribe";
import SubscriptionCallback from "./pages/SubscriptionCallback";
import OneTimePayments from "./pages/OneTimePayments";
import CreateOneTimePayment from "./pages/CreateOneTimePayment";
import Pay from "./pages/Pay";
import PaymentCallback from "./pages/PaymentCallback";
import ProtectedRoute from "./components/ProtectedRoute";
import NotFound from "./pages/NotFound";
import DashboardProfile from "./pages/DashboardProfile";
import DashboardSettings from "./pages/DashboardSettings";
import DashboardAnalytics from "./pages/DashboardAnalytics";
import DashboardSubscribers from "./pages/DashboardSubscribers";
import DashboardLogs from "./pages/DashboardLogs";
import DashboardStaff from "./pages/DashboardStaff";
import DashboardVerify from "./pages/DashboardVerify";
import DashboardFailedPayments from "./pages/DashboardFailedPayments";
import DashboardRetryQueue from "./pages/DashboardRetryQueue";
import DashboardInvoices from "./pages/DashboardInvoices";
import { InvoicingTool } from "@/invoicing";
import DashboardBillingProfiles from "./pages/DashboardBillingProfiles";
import BillingProfileDetail from "./pages/BillingProfileDetail";
import DashboardAllTransactions from "./pages/DashboardAllTransactions";
import DashboardRefunds from "./pages/DashboardRefunds";
import SuperAdminDashboard from "./pages/SuperAdminDashboard";
import SuperAdminProfile from "./pages/SuperAdminProfile";
import SuperAdminOrganization from "./pages/SuperAdminOrganization";
import SuperAdminOrganizations from "./pages/SuperAdminOrganizations";
import SuperAdminApiKeys from "./pages/SuperAdminApiKeys";
import SuperAdminPayouts from "./pages/SuperAdminPayouts";
import SuperAdminDeletions from "./pages/SuperAdminDeletions";
import SuperAdminDefaulters from "./pages/SuperAdminDefaulters";
import SuperAdminLogs from "./pages/SuperAdminLogs";
import SuperAdminNameChanges from "./pages/SuperAdminNameChanges";
import SuperAdminLicenses from "./pages/SuperAdminLicenses";
import SuperAdminKYC from "./pages/SuperAdminKYC";
import SuperAdminEmailHistory from "./pages/SuperAdminEmailHistory";
import SuperAdminOnboarding from "./pages/SuperAdminOnboarding";
import SuperAdminTeam from "./pages/SuperAdminTeam";
import { SuperAdminLayout } from "./components/SuperAdminLayout";
import { SuperAdminRouteGuard } from "./components/SuperAdminRouteGuard";
import { DashboardLayout } from "./components/DashboardLayout";
// Footer Pages
import About from "./pages/About";
import Careers from "./pages/Careers";
import Press from "./pages/Press";
import Contact from "./pages/Contact";
import Blog from "./pages/Blog";
import HelpCenter from "./pages/HelpCenter";
import Community from "./pages/Community";
import Status from "./pages/Status";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import CookiePolicy from "./pages/CookiePolicy";
import GDPR from "./pages/GDPR";
import VerifyEmail from "./pages/VerifyEmail";
import VerifyOTP from "./pages/VerifyOTP";
import PlansHub from "./pages/PlansHub";
import FindOrganizations from "./pages/FindOrganizations";
import UserVerifyTransaction from "./pages/UserVerifyTransaction";
import UserSettings from "./pages/UserSettings";

import DashboardSetup from "./pages/DashboardSetup";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { SignOutLoading } from "./components/SignOutLoading";
import { RouteTransition } from "./components/RouteTransition";

const AuthWrapper = ({ children }: { children: React.ReactNode }) => {
  const { isSigningOut } = useAuth();
  return (
    <>
      {isSigningOut && <SignOutLoading />}
      {children}
    </>
  );
};

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrowserRouter>
        <AuthProvider>
          <AuthWrapper>
            <Toaster />
            <Sonner />
            <Analytics />
            <RouteTransition>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/verify-otp" element={<VerifyOTP />} />
              <Route path="/user-dashboard" element={<UserDashboard />} />
              <Route path="/find-organizations" element={<FindOrganizations />} />
              <Route path="/verify-transaction" element={<UserVerifyTransaction />} />
              <Route path="/user-settings" element={<UserSettings />} />
              <Route path="/suspended" element={<SuspendedAccount />} />
              <Route path="/subscribe/:planId" element={<Subscribe />} />
              <Route path="/subscription-callback" element={<SubscriptionCallback />} />
              <Route path="/pay/:paymentId" element={<Pay />} />
              <Route path="/payment/callback" element={<PaymentCallback />} />
              <Route path="/plans-hub/:orgId" element={<PlansHub />} />
              <Route path="/invoicing" element={<ProtectedRoute><InvoicingTool /></ProtectedRoute>} />
              {/* Dashboard routes — shared persistent sidebar */}
              <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/dashboard/setup" element={<DashboardSetup />} />
                <Route path="/plans" element={<Plans />} />
                <Route path="/plans/create" element={<CreatePlan />} />
                <Route path="/payments" element={<OneTimePayments />} />
                <Route path="/payments/create" element={<CreateOneTimePayment />} />
                <Route path="/dashboard/profile" element={<DashboardProfile />} />
                <Route path="/dashboard/settings" element={<DashboardSettings />} />
                <Route path="/dashboard/analytics" element={<DashboardAnalytics />} />
                <Route path="/dashboard/subscribers" element={<DashboardSubscribers />} />
                <Route path="/dashboard/logs" element={<DashboardLogs />} />
                <Route path="/dashboard/staff" element={<DashboardStaff />} />
                <Route path="/dashboard/verify" element={<DashboardVerify />} />
                <Route path="/dashboard/failed-payments" element={<DashboardFailedPayments />} />
                <Route path="/dashboard/retry-queue" element={<DashboardRetryQueue />} />
                <Route path="/dashboard/invoices" element={<DashboardInvoices />} />
                <Route path="/dashboard/billing-profiles" element={<DashboardBillingProfiles />} />
                <Route path="/dashboard/billing-profiles/:profileId" element={<BillingProfileDetail />} />
                <Route path="/dashboard/transactions" element={<DashboardAllTransactions />} />
                <Route path="/dashboard/refunds" element={<DashboardRefunds />} />
              </Route>
              <Route element={<SuperAdminLayout />}>
                <Route path="/superadmin" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminDashboard /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/profile" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminProfile /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/team" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminTeam /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/organization/:orgId" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminOrganization /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/organizations" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminOrganizations /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/api-keys" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminApiKeys /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/payouts" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminPayouts /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/deletions" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminDeletions /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/defaulters" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminDefaulters /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/appeals" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminAppeals /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/logs" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminLogs /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/name-changes" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminNameChanges /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/licenses" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminLicenses /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/kyc" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminKYC /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/email-history" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminEmailHistory /></SuperAdminRouteGuard></ProtectedRoute>} />
                <Route path="/superadmin/onboarding" element={<ProtectedRoute><SuperAdminRouteGuard><SuperAdminOnboarding /></SuperAdminRouteGuard></ProtectedRoute>} />
              </Route>
              {/* Footer Pages */}
              <Route path="/about" element={<About />} />
              <Route path="/careers" element={<Careers />} />
              <Route path="/press" element={<Press />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/help" element={<HelpCenter />} />
              <Route path="/community" element={<Community />} />
              <Route path="/status" element={<Status />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/cookies" element={<CookiePolicy />} />
              <Route path="/gdpr" element={<GDPR />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </RouteTransition>
            <MobileBottomNav />
          </AuthWrapper>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
