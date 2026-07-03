import type { ComponentType } from 'react';
import { MdBook, MdLibraryBooks, MdPlayArrow, MdPeople, MdPerson, MdGroups, MdBuild, MdAdd } from 'react-icons/md';

export interface TabConfig {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  route: string;
  hidden?: boolean;
}

// Instructor navigation tabs
export const instructorTabsConfig: TabConfig[] = [
  {
    id: 'learning',
    label: 'nav.modules',
    icon: MdBook,
    route: '/modules',
  },
  {
    id: 'library',
    label: 'nav.library',
    icon: MdLibraryBooks,
    route: '/library',
  },
  {
    id: 'students',
    label: 'nav.students',
    icon: MdPeople,
    route: '/students/classes',
  },
  {
    id: 'community',
    label: 'nav.community',
    icon: MdGroups,
    route: '/community',
    hidden: false,
  },
  {
    id: 'bols',
    label: 'nav.bols',
    icon: MdLibraryBooks,
    route: '/bols-manager',
  },
  {
    id: 'profile',
    label: 'nav.profile',
    icon: MdPerson,
    route: '/profile',
  },
];

// Student navigation tabs
export const studentTabsConfig: TabConfig[] = [
  {
    id: 'learning',
    label: 'nav.modules',
    icon: MdBook,
    route: '/modules',
  },
  {
    id: 'library',
    label: 'nav.library',
    icon: MdLibraryBooks,
    route: '/library',
  },
  {
    id: 'class',
    label: 'nav.class',
    icon: MdPeople,
    route: '/students/classes',
  },
  {
    id: 'community',
    label: 'nav.community',
    icon: MdGroups,
    route: '/community',
    hidden: false,
  },
  {
    id: 'tools',
    label: 'nav.tools',
    icon: MdBuild,
    route: '/tools',
    hidden: true,
  },
  {
    id: 'bols',
    label: 'nav.bols',
    icon: MdLibraryBooks,
    route: '/bols-manager',
  },
  {
    id: 'profile',
    label: 'nav.profile',
    icon: MdPerson,
    route: '/profile',
  },
];

// SuperAdmin navigation tabs
export const superAdminTabsConfig: TabConfig[] = [
  {
    id: 'learning',
    label: 'nav.modules',
    icon: MdBook,
    route: '/modules',
  },
  {
    id: 'library',
    label: 'nav.library',
    icon: MdLibraryBooks,
    route: '/library',
  },
  {
    id: 'community',
    label: 'nav.community',
    icon: MdGroups,
    route: '/community',
  },
  {
    id: 'users',
    label: 'nav.instructors',
    icon: MdPeople,
    route: '/instructor',
  },
  {
    id: 'manage-content',
    label: 'nav.manageContent',
    icon: MdAdd,
    route: '/manage-content',
  },
  {
    id: 'bols',
    label: 'nav.bols',
    icon: MdLibraryBooks,
    route: '/bols-manager',
  },
  {
    id: 'profile',
    label: 'nav.profile',
    icon: MdPerson,
    route: '/profile',
  },
];

const visible = (tabs: TabConfig[]) => tabs.filter((t) => !t.hidden);

export const instructorVisibleTabsConfig: TabConfig[] = visible(instructorTabsConfig);
export const studentVisibleTabsConfig: TabConfig[] = visible(studentTabsConfig);
export const superAdminVisibleTabsConfig: TabConfig[] = visible(superAdminTabsConfig);

export const tabsConfig = instructorTabsConfig;
