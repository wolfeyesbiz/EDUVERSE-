import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { api, auth, logOut } from './lib/firebase.ts';
import type { EduverseUser, StudentAssignment, StudentEnrollment } from './types/eduverse.ts';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { AuthLanding } from './components/AuthLanding.tsx';
import { WorkspaceShell } from './components/WorkspaceShell.tsx';
import { OnboardingView } from './components/OnboardingView.tsx';
import { StudentOverview } from './components/StudentOverview.tsx';
import { StudentPathView } from './components/StudentPathView.tsx';
import { AssessmentRunner } from './components/AssessmentRunner.tsx';
import { LearningTwinGraph } from './components/LearningTwinGraph.tsx';
import { RemediationStudio } from './components/RemediationStudio.tsx';
import { ProgressAnalytics } from './components/ProgressAnalytics.tsx';
import { CareerIntelligenceView } from './components/CareerIntelligenceView.tsx';
import { StudyMaterialsView } from './components/StudyMaterialsView.tsx';
import { AdvancedAssessmentsView } from './components/AdvancedAssessmentsView.tsx';
import { LearningRoadmapView } from './components/LearningRoadmapView.tsx';
import { TeacherDashboard } from './components/TeacherDashboard.tsx';
import { PitchDeckView } from './components/PitchDeckView.tsx';

function AppInner() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<EduverseUser | null>(null);
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [assignments, setAssignments] = useState<StudentAssignment[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const { data } = await api.get<{
        user: EduverseUser;
        enrollments: StudentEnrollment[];
        assignments: StudentAssignment[];
      }>('/me');
      setProfile(data.user);
      setEnrollments(data.enrollments);
      setAssignments(data.assignments);
    } catch (err) {
      console.error('Failed to load profile:', err);
      setProfileError('Unable to reach EDUVERSE server. Please refresh and try again.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        fetchProfile();
      } else {
        setProfile(null);
        setEnrollments([]);
        setAssignments([]);
      }
    });
    return unsub;
  }, [fetchProfile]);

  const handleSignOut = async () => {
    await logOut();
    setProfile(null);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="liquid-glass rounded-3xl px-6 py-4 text-sm font-semibold text-slate-700 dark:text-slate-200 animate-win-popup">
          Loading EDUVERSE...
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="/pitch" element={<PitchDeckView />} />
          <Route path="*" element={<AuthLanding />} />
        </Routes>
      </BrowserRouter>
    );
  }

  if (profileLoading && !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="liquid-glass rounded-3xl px-6 py-4 text-sm font-semibold text-slate-700 dark:text-slate-200 animate-win-popup">
          Syncing your VTU Learning Twin...
        </div>
      </div>
    );
  }

  if (profileError || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full liquid-glass rounded-3xl p-6 text-center space-y-4 animate-win-popup">
          <p className="text-sm text-red-700 dark:text-red-300 font-medium">
            {profileError ?? 'Profile could not be loaded.'}
          </p>
          <button
            type="button"
            onClick={fetchProfile}
            className="tactile-btn px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_6px_18px_rgba(37,99,235,0.35)] cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const defaultRoute = !profile.onboarded
    ? '/onboarding'
    : profile.role === 'teacher'
      ? '/teacher'
      : '/overview';

  return (
    <BrowserRouter>
      <WorkspaceShell user={profile} onSignOut={handleSignOut}>
        <Routes>
          <Route
            path="/onboarding"
            element={
              <OnboardingView
                user={profile}
                onProfileUpdated={(updated) => setProfile(updated)}
              />
            }
          />
          <Route path="/overview" element={<StudentOverview user={profile} />} />
          <Route
            path="/path"
            element={
              <StudentPathView
                user={profile}
                enrollments={enrollments}
                assignments={assignments}
                onClassJoined={fetchProfile}
              />
            }
          />
          <Route path="/assessment/:subjectId" element={<AssessmentRunner />} />
          <Route path="/learning-twin" element={<LearningTwinGraph />} />
          <Route path="/study-materials" element={<StudyMaterialsView />} />
          <Route path="/career" element={<CareerIntelligenceView />} />
          <Route path="/assessments" element={<AdvancedAssessmentsView />} />
          <Route path="/roadmap" element={<LearningRoadmapView />} />
          <Route path="/remediation" element={<RemediationStudio />} />
          <Route path="/progress" element={<ProgressAnalytics />} />
          <Route path="/teacher" element={<TeacherDashboard />} />
          <Route path="/pitch" element={<PitchDeckView />} />
          <Route path="*" element={<Navigate to={defaultRoute} replace />} />
        </Routes>
      </WorkspaceShell>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}
