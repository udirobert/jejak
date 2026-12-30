import { Toaster } from "@/components/ui/toaster"
import { Toaster as Sonner } from "sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import { AppProvider } from '@/lib/AppContext';
import React, { Suspense } from 'react';
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import AppLayout from '@/components/AppLayout';
import TabBar from '@/components/TabBar';
import { useApp } from '@/lib/AppContext';
const Flow = React.lazy(() => import('@/pages/Flow'));
const Embedded = React.lazy(() => import('@/pages/Embedded'));
const FieldBrief = React.lazy(() => import('@/pages/FieldBrief'));
const Market = React.lazy(() => import('@/pages/Market'));
const Impact = React.lazy(() => import('@/pages/Impact'));
const Explore = React.lazy(() => import('@/pages/Explore'));
const Landing = React.lazy(() => import('@/pages/Landing'));
const Shop = React.lazy(() => import('@/pages/Shop'));
const Verdict = React.lazy(() => import('@/pages/Verdict'));
const Journal = React.lazy(() => import('@/pages/Journal'));
const PublicTrace = React.lazy(() => import('@/pages/PublicTrace'));
const PublicPool = React.lazy(() => import('@/pages/PublicPool'));
const VerifyReceipt = React.lazy(() => import('@/pages/VerifyReceipt'));
const Escrow = React.lazy(() => import('@/pages/Escrow'));
const Room = React.lazy(() => import('@/pages/Room'));
const Login = React.lazy(() => import('@/pages/Login'));
const Register = React.lazy(() => import('@/pages/Register'));
const ForgotPassword = React.lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = React.lazy(() => import('@/pages/ResetPassword'));
const OAuthConsent = React.lazy(() => import('@/pages/OAuthConsent'));

// Standalone routes (shop/auth) live outside AppLayout's directional slide;
// this keeps one consistent entrance language everywhere (consumer-feel §3).
// Landing keeps its own staged reveals and is deliberately not wrapped.
const FadeRoute = ({ children }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
};

const PageFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#F3EDE2]">
    <span className="font-serif-display text-xl italic text-[#1E1B16]" style={{ fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' }}>Jejak</span>
  </div>
);
// Add page imports here


// Routes where the tab bar does not belong: the landing front door has its
// own entrance design, and the auth flows are a corridor, not a destination.
const NO_CHROME_PATHS = ["/", "/login", "/register", "/forgot-password", "/reset-password", "/oauth-consent", "/landing"];

function GlobalTabBar() {
  const { immersive } = useApp();
  const location = useLocation();
  const hidden = immersive || NO_CHROME_PATHS.includes(location.pathname);
  return <AnimatePresence>{!hidden && <TabBar key="tabbar" />}</AnimatePresence>;
}

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <AppProvider>
      <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* Add your page Route elements here */}
        <Route element={<AppLayout />}>
          <Route path="/trace" element={<Flow />} />
          <Route path="/atlas" element={<Explore />} />
          <Route path="/explore" element={<Navigate to="/atlas" replace />} />
          <Route path="/journal" element={<Journal />} />
          {/* A shared trace — what a link actually points at. */}
          <Route path="/t/:scanId" element={<PublicTrace />} />
    <Route path="/pool/:category" element={<PublicPool />} />
          <Route path="/demo" element={<Room />} />
          <Route path="/room" element={<Navigate to="/demo" replace />} />
          <Route path="/floor" element={<Navigate to="/demo" replace />} />
          <Route path="/impact" element={<Impact />} />
          <Route path="/embedded" element={<Embedded />} />
          <Route path="/field" element={<FieldBrief />} />
          <Route path="/market" element={<Market />} />
          <Route path="/verify" element={<VerifyReceipt />} />
          <Route path="/escrow" element={<Escrow />} />
        </Route>
        <Route path="/" element={<Landing />} />
        <Route path="/shop" element={<FadeRoute><Shop /></FadeRoute>} />
        <Route path="/verdict" element={<FadeRoute><Verdict /></FadeRoute>} />
        <Route path="/verdict/:slug" element={<FadeRoute><Verdict /></FadeRoute>} />
        <Route path="/landing" element={<Navigate to="/" replace />} />
        <Route path="/login" element={<FadeRoute><Login /></FadeRoute>} />
        <Route path="/register" element={<FadeRoute><Register /></FadeRoute>} />
        <Route path="/forgot-password" element={<FadeRoute><ForgotPassword /></FadeRoute>} />
        <Route path="/reset-password" element={<FadeRoute><ResetPassword /></FadeRoute>} />
        <Route path="/oauth-consent" element={<OAuthConsent />} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
      </Suspense>
      <GlobalTabBar />
    </AppProvider>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        {/* Every toast in the app comes from sonner, so it needs its own
            outlet — the shadcn Toaster above is a separate store. */}
        <Sonner
          position="bottom-center"
          closeButton
          toastOptions={{
            classNames: {
              toast:
                "!rounded-none !border !border-journal-rule !bg-journal-card !font-grotesk !text-journal-ink !shadow-[3px_3px_0_0_rgba(30,27,22,0.12)]",
              description: "!text-journal-ink-soft",
              actionButton: "!bg-journal-ink !text-journal-card !rounded-none",
              closeButton: "!text-journal-ink-soft",
            },
          }}
        />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App