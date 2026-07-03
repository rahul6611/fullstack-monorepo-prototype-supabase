import { BrowserRouter, HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
// import { MdKeyboardArrowUp } from 'react-icons/md';
import { useAuth } from './contexts/AuthContext';
import SignIn from './components/SignIn';
import SignUp from './components/SignUp';
import Library from './components/Library';
import UsersTable from './components/UsersTable';
import Learning from './components/Learning';
import StudentLearning from './components/StudentLearning';
import StudentsNew from './components/StudentsNew';
import Community from './components/Community';
import Tools from './components/Tools';
import Profile from './components/Profile';
import ManageContent from './components/ManageContent';
import AddNotation from './components/AddNotation';
// import AddNotationNew from './components/AddNotationNew';
import AddNotationNewv2 from './components/AddNotationNewv2';
import AddRaag from './components/AddRaag';
import AddExerciseCollection from './components/AddExerciseCollection';
import AddTaal from './components/AddTaal';
import ExerciseDetail from './components/ExerciseDetail';
import ExerciseCollectionDetail from './components/ExerciseCollectionDetail';
import ModuleDetail from './components/ModuleDetail';
import ClassVideo from './components/ClassVideo';
import StudentProfile from './components/StudentProfile';
import BolsManager from './pages/BolsManager';
import AddArticle from './components/AddArticle';
import ArticleDetailPage from './components/ArticleDetailPage';
import { ProtectedRoute } from './utils/ProtectedRoute';
import { PublicRoute } from './utils/PublicRoute';
import { ROUTES } from './utils/routes';
import MainLayout from './components/MainLayout';
import SkeletonLoader from './components/SkeletonLoader';
import './App.css';
import Students from './components/Students';

// Commented out for now - scroll to top button
// function ScrollToTopButton() {
//   const location = useLocation();
//   const [isVisible, setIsVisible] = useState(false);

//   useEffect(() => {
//     let raf = 0;

//     const update = () => {
//       raf = 0;
//       const scrollTop =
//         window.scrollY ||
//         document.documentElement.scrollTop ||
//         document.body.scrollTop ||
//         0;
//       setIsVisible(scrollTop > 300);
//     };

//     const onScroll = () => {
//       if (raf) return;
//       raf = window.requestAnimationFrame(update);
//     };

//     update();
//     window.addEventListener('scroll', onScroll, { passive: true });
//     return () => {
//       window.removeEventListener('scroll', onScroll);
//       if (raf) window.cancelAnimationFrame(raf);
//     };
//   }, []);

//   // Hide on auth screens.
//   const isAuthRoute = location.pathname === ROUTES.SIGNIN || location.pathname === ROUTES.SIGNUP;
//   if (isAuthRoute) return null;

//   return (
//     <button
//       type="button"
//       className={`scroll-to-top ${isVisible ? 'visible' : ''}`}
//       aria-label="Scroll to top"
//       onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
//     >
//       <MdKeyboardArrowUp size={24} />
//     </button>
//   );
// }

function RaagDetailRedirect() {
  const location = useLocation();
  const pathname = location.pathname;
  return <Navigate to={`${pathname}/notation`} replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function App() {
  const { loading } = useAuth();

  // if (loading) {
  //   return (
  //     <div className="loading-container">
  //       <SkeletonLoader type="detail-page" />
  //     </div>
  //   );
  // }

  const Router = window.electronAPI?.isElectron ? HashRouter : BrowserRouter;

  return (
    <Router>
      <ScrollToTop />
      {/* <ScrollToTopButton /> */}
      <Routes>
        {/* Public Routes */}
        <Route
          path={ROUTES.SIGNIN}
          element={
            <PublicRoute>
              <SignIn />
            </PublicRoute>
          }
        />
        <Route
          path={ROUTES.SIGNUP}
          element={
            <PublicRoute>
              <SignUp />
            </PublicRoute>
          }
        />

        {/* Protected Routes with Main Layout */}
        <Route element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }>
          <Route path={ROUTES.LIBRARY_CATEGORY} element={<Library />} />
          <Route path={ROUTES.LIBRARY} element={<Library />} />
          <Route path={ROUTES.MODULES} element={<Learning />} />
          <Route path={ROUTES.LEARNING} element={<Learning />} />
          <Route path={ROUTES.STUDENTS} element={<StudentsNew />} />
          <Route path={ROUTES.STUDENTS_CLASSES} element={<StudentsNew />} />
          <Route path={ROUTES.STUDENTS_REVIEW} element={<StudentsNew />} />
          <Route path={ROUTES.STUDENTS_SCHEDULE} element={<StudentsNew />} />
          <Route path={ROUTES.INSTRUCTOR} element={<Students />} />
          <Route path={ROUTES.COMMUNITY} element={<Community />} />
          <Route path={ROUTES.TOOLS} element={<Tools />} />
          <Route path={ROUTES.PROFILE} element={<Profile />} />
          <Route path={ROUTES.MANAGE_CONTENT} element={<ManageContent />} />
          <Route path={ROUTES.ADD_NOTATION} element={<AddNotation />} />
          <Route path={ROUTES.ADD_NOTATION_NEW} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.EDIT_NOTATION} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.ADD_SONG_NOTATION_NEW} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.EDIT_SONG_NOTATION} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.ADD_RAAG} element={<AddRaag />} />
          <Route path={ROUTES.EDIT_RAAG} element={<AddRaag />} />
          <Route path={ROUTES.ADD_SONG} element={<AddRaag />} />
          <Route path={ROUTES.EDIT_SONG} element={<AddRaag />} />
          <Route path={ROUTES.ADD_TAAL} element={<AddTaal />} />
          <Route path={ROUTES.EDIT_TAAL} element={<AddTaal />} />
          <Route path={ROUTES.ADD_EXERCISE_COLLECTION} element={<AddExerciseCollection />} />
          <Route path={ROUTES.EXERCISE_COLLECTION_DETAIL} element={<AddExerciseCollection />} />
          <Route path={ROUTES.LAYA_COLLECTION_DETAIL} element={<AddExerciseCollection />} />
          <Route path={ROUTES.TIHAI_COLLECTION_DETAIL} element={<AddExerciseCollection />} />
          <Route path={ROUTES.EXERCISE_COLLECTION_VIEW} element={<ExerciseCollectionDetail />} />
          <Route path={ROUTES.LAYA_COLLECTION_VIEW} element={<ExerciseCollectionDetail />} />
          <Route path={ROUTES.TIHAI_COLLECTION_VIEW} element={<ExerciseCollectionDetail />} />
          <Route path={ROUTES.USERS} element={<UsersTable />} />
          <Route path={ROUTES.EXERCISE_DETAIL} element={<ExerciseDetail />} />
          <Route path={ROUTES.RAAG_DETAIL_NOTATION} element={<ExerciseDetail />} />
          <Route path={ROUTES.RAAG_DETAIL_DETAILS} element={<ExerciseDetail />} />
          <Route
            path={ROUTES.RAAG_DETAIL}
            element={
              <RaagDetailRedirect />
            }
          />
          <Route path={ROUTES.SONG_DETAIL_NOTATION} element={<ExerciseDetail />} />
          <Route path={ROUTES.SONG_DETAIL_DETAILS} element={<ExerciseDetail />} />
          <Route
            path={ROUTES.SONG_DETAIL}
            element={
              <RaagDetailRedirect />
            }
          />
          <Route path={ROUTES.TAAL_DETAIL_NOTATION} element={<ExerciseDetail />} />
          <Route path={ROUTES.TAAL_DETAIL_DETAILS} element={<ExerciseDetail />} />
          <Route
            path={ROUTES.TAAL_DETAIL}
            element={
              <RaagDetailRedirect />
            }
          />
          <Route path={ROUTES.ADD_TAAL_NOTATION_NEW} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.EDIT_TAAL_NOTATION} element={<AddNotationNewv2 />} />

          <Route path={ROUTES.ADD_LAYA} element={<AddRaag />} />
          <Route path={ROUTES.EDIT_LAYA} element={<AddRaag />} />
          <Route path={ROUTES.LAYA_DETAIL_NOTATION} element={<ExerciseDetail />} />
          <Route path={ROUTES.LAYA_DETAIL_DETAILS} element={<ExerciseDetail />} />
          <Route
            path={ROUTES.LAYA_DETAIL}
            element={
              <RaagDetailRedirect />
            }
          />
          <Route path={ROUTES.ADD_LAYA_NOTATION_NEW} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.EDIT_LAYA_NOTATION} element={<AddNotationNewv2 />} />

          <Route path={ROUTES.ADD_TIHAI} element={<AddRaag />} />
          <Route path={ROUTES.EDIT_TIHAI} element={<AddRaag />} />
          <Route path={ROUTES.TIHAI_DETAIL_NOTATION} element={<ExerciseDetail />} />
          <Route path={ROUTES.TIHAI_DETAIL_DETAILS} element={<ExerciseDetail />} />
          <Route
            path={ROUTES.TIHAI_DETAIL}
            element={
              <RaagDetailRedirect />
            }
          />
          <Route path={ROUTES.ADD_TIHAI_NOTATION_NEW} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.EDIT_TIHAI_NOTATION} element={<AddNotationNewv2 />} />

          <Route path={ROUTES.ADD_COMPOSITION_NOTATION_NEW} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.EDIT_COMPOSITION_NOTATION} element={<AddNotationNewv2 />} />
          <Route path={ROUTES.COMPOSITION_DETAIL_NOTATION} element={<ExerciseDetail />} />
          <Route path={ROUTES.COMPOSITION_DETAIL_DETAILS} element={<ExerciseDetail />} />
          <Route
            path={ROUTES.COMPOSITION_DETAIL}
            element={
              <RaagDetailRedirect />
            }
          />

          <Route path={ROUTES.MODULE_DETAIL} element={<ModuleDetail />} />
          <Route path={ROUTES.CLASS_VIDEO} element={<ClassVideo />} />
          <Route path={ROUTES.STUDENT_PROFILE} element={<StudentProfile />} />
          <Route path={ROUTES.BOLS_MANAGER} element={<BolsManager />} />
          <Route path={ROUTES.ADD_ARTICLE} element={<AddArticle />} />
          <Route path={ROUTES.EDIT_ARTICLE} element={<AddArticle />} />
          <Route path={ROUTES.ARTICLE_DETAIL} element={<ArticleDetailPage />} />
        </Route>

        <Route
          path={ROUTES.HOME}
          element={<Navigate to={ROUTES.LIBRARY} replace />}
        />

        <Route path="*" element={<Navigate to={ROUTES.LIBRARY} replace />} />
      </Routes>
    </Router>
  );
}

export default App;
