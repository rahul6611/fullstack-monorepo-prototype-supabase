import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useNavigationConfig } from '../hooks/useNavigationConfig';

interface SidebarProps {
    onTabClick?: (tabId: string) => void;
    isOpen?: boolean;
    onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onTabClick, isOpen = true, onClose }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const navigationConfig = useNavigationConfig();
    const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 1024);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return (
        <>
            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-content">
                    <nav className="sidebar-nav">
                        {navigationConfig.map((tab) => {
                            const IconComponent = tab.icon;
                            return (
                                <button
                                    key={tab.id}
                                    className={`sidebar-tab ${location.pathname.startsWith(tab.route) ? 'active' : ''}`}
                                    onClick={() => {
                                        if (onTabClick) onTabClick(tab.id);
                                        navigate(tab.route);
                                        if (isMobile && onClose) onClose();
                                    }}
                                >
                                    <IconComponent className="sidebar-icon" />
                                    <span className="sidebar-label">{t(tab.label)}</span>
                                </button>
                            );
                        })}
                    </nav>
                </div>
            </aside>
            {isOpen && isMobile && (
                <div
                    className="sidebar-overlay-mobile"
                    onClick={onClose}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(0,0,0,0.5)',
                        zIndex: 89,
                    }}
                />
            )}
        </>
    );
};

interface BottomNavProps {
    onTabClick?: (tabId: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ onTabClick }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const navigationConfig = useNavigationConfig();

    return (
        <nav className="bottom-nav">
            {navigationConfig.map((tab) => {
                const IconComponent = tab.icon;
                return (
                    <button
                        key={tab.id}
                        className={`bottom-nav-tab ${location.pathname.startsWith(tab.route) ? 'active' : ''}`}
                        onClick={() => {
                            if (onTabClick) onTabClick(tab.id);
                            navigate(tab.route);
                        }}
                    >
                        <IconComponent className="bottom-nav-icon" />
                        <span className="bottom-nav-label">{t(tab.label)}</span>
                    </button>
                );
            })}
        </nav>
    );
};
