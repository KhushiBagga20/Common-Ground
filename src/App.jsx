import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { AppDataProvider } from './context/AppDataContext';
import { SocialProvider } from './context/SocialContext';
import Navbar from './components/layout/Navbar';
import ScrollToTop from './components/layout/ScrollToTop';
import ChannelCurtain from './components/layout/ChannelCurtain';
import Toasts from './components/common/Toasts';
import Confetti from './components/common/Confetti';
import SignInDialog from './components/auth/SignInDialog';
import Landing from './pages/Landing';
import Ground from './pages/Ground';
import Explore from './pages/Explore';
import Events from './pages/Events';
import CreateEvent from './pages/CreateEvent';
import AdminLogin from './pages/AdminLogin';
import AdminEvents from './pages/AdminEvents';
import MyHostedEvents from './pages/MyHostedEvents';
import Community from './pages/Community';
import CreatePost from './pages/CreatePost';
import Profile from './pages/Profile';
import Person from './pages/Person';
import Discover from './pages/Discover';
import SignUp from './pages/SignUp';
import LogIn from './pages/LogIn';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    // reducedMotion="user": framer animations follow the OS "reduce motion" setting
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <AppDataProvider>
          <SocialProvider>
            <BrowserRouter>
              <ScrollToTop />
              <Navbar />
              <AnimatePresence mode="wait">
                <Routes>
                  <Route path="/" element={<Landing />} />
                  {/* Old onboarding URL — same swipe deck as Discover */}
                  <Route path="/onboarding" element={<Navigate to="/discover" replace />} />
                  <Route path="/discover" element={<Discover />} />
                  <Route path="/ground" element={<Ground />} />
                  <Route path="/explore" element={<Explore />} />
                  <Route path="/events" element={<Events />} />
                  <Route path="/events/create" element={<CreateEvent />} />
                  <Route path="/admin/login" element={<AdminLogin />} />
                  <Route path="/admin/events" element={<AdminEvents />} />
                  <Route path="/community/:id" element={<Community />} />
                  <Route path="/create" element={<CreatePost />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/profile/my-events" element={<MyHostedEvents />} />
                  <Route path="/people/:id" element={<Person />} />
                  <Route path="/signup" element={<SignUp />} />
                  <Route path="/login" element={<LogIn />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </AnimatePresence>
              <ChannelCurtain />
              <Confetti />
              <Toasts />
              <SignInDialog />
            </BrowserRouter>
          </SocialProvider>
        </AppDataProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
