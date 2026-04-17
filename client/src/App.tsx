import { useEffect, ComponentType } from "react";
import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/use-theme";
import { useAuth } from "@/hooks/use-auth";
import { Navigation } from "@/components/Navigation";
import { OfflineBanner } from "@/components/OfflineBanner";
import { useOfflineQueue } from "@/hooks/use-offline-queue";
import { Loader2 } from "lucide-react";

import Dashboard from "@/pages/Dashboard";
import Onboarding from "@/pages/Onboarding";
import SeaTime from "@/pages/SeaTime";
import Certificates from "@/pages/Certificates";
import Social from "@/pages/Social";
import Billing from "@/pages/Billing";
import Profile from "@/pages/Profile";
import PublicProfile from "@/pages/PublicProfile";
import AuthPage from "@/pages/Auth";
import Pricing from "@/pages/Pricing";
import MCAProgress from "@/components/mca/MCAProgressDashboard";
import Flashcards from "@/pages/Flashcards";
import ImportSeaTime from "@/pages/ImportSeaTime";
import SeaServiceDocuments from "@/pages/SeaServiceDocuments";
import SeaServiceCreate from "@/pages/SeaServiceCreate";
import NotFound from "@/pages/not-found";
import { StudyHomePage } from "@/features/study/pages/StudyHomePage";
import { StudyTopicPage } from "@/features/study/pages/StudyTopicPage";
import { StudySessionPage } from "@/features/study/pages/StudySessionPage";
import { StudyReviewPage } from "@/features/study/pages/StudyReviewPage";
import { StudyProgressPage } from "@/features/study/pages/StudyProgressPage";
import { StudyMockExamPage } from "@/features/study/pages/StudyMockExamPage";
import { ColregsBookIndexPage } from "@/features/study/pages/ColregsBookIndexPage";
import { ColregsRuleDetailPage } from "@/features/study/pages/ColregsRuleDetailPage";
import { SyllabusMapPage } from "@/features/study/pages/SyllabusMapPage";
import { RealOralMockPage } from "@/features/study/pages/RealOralMockPage";
import { CustomTestPage } from "@/features/study/pages/CustomTestPage";
import { initializeStudyContent } from "@/features/study/services/studyContentService";

// Scroll to top on route change
function ScrollToTop() {
  const [location] = useLocation();
  
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);
  
  return null;
}

function OfflineBannerManager() {
  const { syncStatus, queueLength } = useOfflineQueue();
  return <OfflineBanner syncStatus={syncStatus} queueLength={queueLength} />;
}

// Guest-friendly route that allows browsing without auth
function GuestRoute({ component: Component }: { component: ComponentType }) {
  const { isLoading } = useAuth();
  const [location] = useLocation();
  const isStudyRoute = location.startsWith("/study");

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isStudyRoute) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "#020a18" }}>
        <ScrollToTop />
        <Navigation />
        <OfflineBannerManager />
        <main className="flex-1 pb-20 md:pb-8">
          <div className="w-full md:max-w-lg md:mx-auto">
            <Component />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <ScrollToTop />
      <Navigation />
      <OfflineBannerManager />
      <main className="flex-1 container mx-auto px-4 py-6 sm:py-8 pb-20 md:pb-8">
        <Component />
      </main>
    </div>
  );
}

// Protected route that requires authentication
function ProtectedRoute({ component: Component, bare }: { component: ComponentType; bare?: boolean }) {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !user) {
      setLocation("/auth");
    }
  }, [isLoading, user, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (bare) {
    return (
      <>
        <ScrollToTop />
        <Component />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <ScrollToTop />
      <Navigation />
      <OfflineBannerManager />
      <main className="flex-1 container mx-auto px-4 py-6 sm:py-8 pb-20 md:pb-8">
        <Component />
      </main>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/pricing" component={Pricing} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/onboarding" component={() => <ProtectedRoute component={Onboarding} bare />} />
      {/* Guest-friendly routes - users can browse without logging in */}
      <Route path="/" component={() => <GuestRoute component={Dashboard} />} />
      <Route path="/sea-time" component={() => <GuestRoute component={SeaTime} />} />
      <Route path="/certificates" component={() => <GuestRoute component={Certificates} />} />
      <Route path="/social" component={() => <GuestRoute component={Social} />} />
      <Route path="/mca-progress" component={() => <GuestRoute component={MCAProgress} />} />
      <Route path="/flashcards" component={() => <GuestRoute component={Flashcards} />} />
      <Route path="/study" component={() => <GuestRoute component={StudyHomePage} />} />
      <Route path="/study/review" component={() => <GuestRoute component={StudyReviewPage} />} />
      <Route path="/study/progress" component={() => <GuestRoute component={StudyProgressPage} />} />
      <Route path="/study/mock" component={() => <GuestRoute component={StudyMockExamPage} />} />
      <Route path="/study/topic/:topicId">{(params) => <GuestRoute component={() => <StudyTopicPage topicId={params.topicId} />} />}</Route>
      <Route path="/study/session/:sessionId">{(params) => <GuestRoute component={() => <StudySessionPage sessionId={params.sessionId} />} />}</Route>
      <Route path="/study/syllabus" component={() => <GuestRoute component={SyllabusMapPage} />} />
      <Route path="/study/colregs-book" component={() => <GuestRoute component={ColregsBookIndexPage} />} />
      <Route path="/study/colregs-book/:ruleId">{(params) => <GuestRoute component={() => <ColregsRuleDetailPage ruleId={params.ruleId} />} />}</Route>
      <Route path="/study/oral-mock" component={() => <GuestRoute component={RealOralMockPage} />} />
      <Route path="/study/custom" component={() => <GuestRoute component={CustomTestPage} />} />
      <Route path="/import" component={() => <ProtectedRoute component={ImportSeaTime} />} />
      <Route path="/sea-service-documents" component={() => <GuestRoute component={SeaServiceDocuments} />} />
      <Route path="/sea-service-documents/new" component={() => <GuestRoute component={SeaServiceCreate} />} />
      {/* Protected routes - require login */}
      <Route path="/billing" component={() => <ProtectedRoute component={Billing} />} />
      <Route path="/profile" component={() => <ProtectedRoute component={Profile} />} />
      <Route path="/profile/:userId" component={() => <ProtectedRoute component={PublicProfile} />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function StudyInitializer() {
  useEffect(() => {
    initializeStudyContent().catch(console.error);
  }, []);
  return null;
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <StudyInitializer />
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
