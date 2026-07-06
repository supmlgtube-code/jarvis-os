import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage        from './pages/LoginPage';
import JARVISCommand    from './pages/JARVISCommand';
import AnalyticsPage    from './pages/AnalyticsPage';
import ReviewsPage      from './pages/ReviewsPage';
import PublicReviewPage from './pages/PublicReviewPage';
import SettingsPage     from './pages/SettingsPage';
import VoiceTrainPage  from './pages/VoiceTrainPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isOwner, loading } = useAuth();
  if (loading) return null;
  if (!isOwner) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { isOwner, loading } = useAuth();
  if (loading) return null;

  return (
    <Routes>
      {/* Public */}
      <Route path="/review" element={<PublicReviewPage />} />
      <Route path="/login"  element={isOwner ? <Navigate to="/" replace /> : <LoginPage />} />

      {/* Owner-only */}
      <Route path="/"          element={<ProtectedRoute><JARVISCommand /></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
      <Route path="/reviews"   element={<ProtectedRoute><ReviewsPage /></ProtectedRoute>} />
      <Route path="/settings"      element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      <Route path="/voice-train"   element={<ProtectedRoute><VoiceTrainPage /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
