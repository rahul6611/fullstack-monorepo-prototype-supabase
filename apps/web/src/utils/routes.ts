
// Application Routes Configuration

export const ROUTES = {
  SIGNIN: '/signin',
  SIGNUP: '/signup',
  LIBRARY: '/library',
  LIBRARY_CATEGORY: '/library/:category',
  USERS: '/users',
  INSTRUCTOR: '/instructor',
  MODULES: '/modules',
  LEARNING: '/learning',
  STUDENTS: '/students',
  STUDENTS_CLASSES: '/students/classes',
  STUDENTS_REVIEW: '/students/review',
  STUDENTS_SCHEDULE: '/students/schedule',
  COMMUNITY: '/community',
  TOOLS: '/tools',
  PROFILE: '/profile',
  MANAGE_CONTENT: '/manage-content',
  ADD_NOTATION: '/raag/:raagId/notation/add-notation',
  ADD_NOTATION_NEW: '/raag/:raagId/notation/add-notation-new',
  EDIT_NOTATION: '/raag/:raagId/notation/edit-notation',
  ADD_SONG_NOTATION_NEW: '/song/:raagId/notation/add-notation-new',
  EDIT_SONG_NOTATION: '/song/:raagId/notation/edit-notation',
  ADD_RAAG: '/add-raag',
  EDIT_RAAG: '/edit-raag/:raagId',
  ADD_SONG: '/add-song',
  EDIT_SONG: '/edit-song/:songId',
  ADD_EXERCISE_COLLECTION: '/add-exercise-collection',
  EXERCISE_COLLECTION_DETAIL: '/exercise-collection/:collectionId',
  EXERCISE_COLLECTION_VIEW: '/exercise-collection/:collectionId/view',
  EXERCISE_DETAIL: '/exercise/:id',
  RAAG_DETAIL: '/raag/:id',
  RAAG_DETAIL_DETAILS: '/raag/:id/details',
  RAAG_DETAIL_NOTATION: '/raag/:id/notation',
  SONG_DETAIL: '/song/:id',
  SONG_DETAIL_DETAILS: '/song/:id/details',
  SONG_DETAIL_NOTATION: '/song/:id/notation',
  ADD_TAAL: '/add-taal',
  EDIT_TAAL: '/edit-taal/:taalId',
  TAAL_DETAIL: '/taal/:id',
  TAAL_DETAIL_DETAILS: '/taal/:id/details',
  TAAL_DETAIL_NOTATION: '/taal/:id/notation',
  ADD_TAAL_NOTATION_NEW: '/taal/:raagId/notation/add-notation-new',
  EDIT_TAAL_NOTATION: '/taal/:raagId/notation/edit-notation',

  ADD_LAYA: '/add-laya',
  EDIT_LAYA: '/edit-laya/:layaId',
  LAYA_DETAIL: '/laya/:id',
  LAYA_DETAIL_DETAILS: '/laya/:id/details',
  LAYA_DETAIL_NOTATION: '/laya/:id/notation',
  ADD_LAYA_NOTATION_NEW: '/laya/:id/notation/add-notation-new',
  EDIT_LAYA_NOTATION: '/laya/:id/notation/edit-notation',

  ADD_TIHAI: '/add-tihai',
  EDIT_TIHAI: '/edit-tihai/:tihaiId',
  TIHAI_DETAIL: '/tihai/:id',
  TIHAI_DETAIL_DETAILS: '/tihai/:id/details',
  TIHAI_DETAIL_NOTATION: '/tihai/:id/notation',
  ADD_TIHAI_NOTATION_NEW: '/tihai/:id/notation/add-notation-new',
  EDIT_TIHAI_NOTATION: '/tihai/:id/notation/edit-notation',
  LAYA_COLLECTION_DETAIL: '/laya-collection/:collectionId',
  TIHAI_COLLECTION_DETAIL: '/tihai-collection/:collectionId',
  LAYA_COLLECTION_VIEW: '/laya-collection/:collectionId/view',
  TIHAI_COLLECTION_VIEW: '/tihai-collection/:collectionId/view',
  
  ADD_COMPOSITION_NOTATION_NEW: '/composition/:raagId/notation/add-notation-new',
  EDIT_COMPOSITION_NOTATION: '/composition/:raagId/notation/edit-notation',
  COMPOSITION_DETAIL: '/composition/:id',
  COMPOSITION_DETAIL_DETAILS: '/composition/:id/details',
  COMPOSITION_DETAIL_NOTATION: '/composition/:id/notation',

  MODULE_DETAIL: '/module/:moduleId',
  CLASS_VIDEO: '/class/:classId/video',
  STUDENT_PROFILE: '/student/:studentId',
  BOLS_MANAGER: '/bols-manager',
  ADD_ARTICLE: '/add-article',
  EDIT_ARTICLE: '/edit-article/:articleId',
  ARTICLE_DETAIL: '/article/:id',
  HOME: '/',
} as const;

export type RoutePath = typeof ROUTES[keyof typeof ROUTES];

export const getRoute = (route: keyof typeof ROUTES): RoutePath => {
  return ROUTES[route];
};

export const isProtectedRoute = (pathname: string): boolean => {
  return pathname === ROUTES.LIBRARY || pathname === ROUTES.USERS || pathname === ROUTES.HOME;
};

export const isPublicRoute = (pathname: string): boolean => {
  return pathname === ROUTES.SIGNIN || pathname === ROUTES.SIGNUP;
};
