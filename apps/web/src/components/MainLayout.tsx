import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import TopAppBar from './TopAppBar';
import { Sidebar } from './Navigation';
// import { BottomNav } from './Navigation';
import { ROUTES } from '../utils/routes';
import './MainLayout.css';

const MainLayout: React.FC = () => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        if (window.innerWidth < 1024) {
            setIsSidebarOpen(false);
        }
    }, [location.pathname]);

    const toggleSidebar = () => {
        setIsSidebarOpen(!isSidebarOpen);
    };

    const handleProfileClick = () => {
        navigate(ROUTES.PROFILE);
    };

    return (
        <div className="main-layout">
            <TopAppBar
                onMenuClick={toggleSidebar}
                onProfileClick={handleProfileClick}
            />
            <div className="layout-body">
                <Sidebar
                    isOpen={isSidebarOpen}
                    onClose={() => setIsSidebarOpen(false)}
                />
                <main className={`layout-content ${isSidebarOpen ? 'sidebar-open' : ''} ${location.pathname.startsWith('/raag/') || location.pathname.startsWith('/song/') || location.pathname.startsWith('/taal/') || location.pathname.startsWith('/laya/') || location.pathname.startsWith('/tihai/') || location.pathname.startsWith('/composition/') || location.pathname.startsWith('/article/') || location.pathname.endsWith('/add-notation') || location.pathname.endsWith('/edit-notation') || location.pathname === ROUTES.ADD_EXERCISE_COLLECTION || location.pathname === ROUTES.ADD_RAAG || location.pathname === ROUTES.ADD_SONG || location.pathname === ROUTES.ADD_ARTICLE || location.pathname.startsWith('/edit-article/') || location.pathname === ROUTES.COMMUNITY || location.pathname.startsWith(ROUTES.STUDENTS) || location.pathname.startsWith(ROUTES.INSTRUCTOR) || location.pathname === ROUTES.BOLS_MANAGER || ((location.pathname.startsWith('/exercise-collection/') || location.pathname.startsWith('/laya-collection/') || location.pathname.startsWith('/tihai-collection/')) && !location.pathname.endsWith('/view')) ? 'no-padding' : ''} ${(location.pathname.startsWith('/exercise-collection/') || location.pathname.startsWith('/laya-collection/') || location.pathname.startsWith('/tihai-collection/')) && !location.pathname.endsWith('/view') ? 'exercise-collection-page' : ''} ${location.pathname.startsWith(ROUTES.STUDENTS) || location.pathname.startsWith(ROUTES.INSTRUCTOR) || location.pathname === ROUTES.BOLS_MANAGER ? 'students-page' : ''}`}>
                    <Outlet />
                </main>
            </div>
            {/* <BottomNav /> */}
        </div>
    );
};

export default MainLayout;
