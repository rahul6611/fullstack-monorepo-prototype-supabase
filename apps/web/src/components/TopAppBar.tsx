import React from 'react';
import { useTranslation } from 'react-i18next';
import { FiMenu, FiUser } from 'react-icons/fi';
import './TopAppBar.css';

interface TopAppBarProps {
    onMenuClick: () => void;
    onProfileClick: () => void;
    title?: string;
}

const TopAppBar: React.FC<TopAppBarProps> = ({ onMenuClick, onProfileClick, title }) => {
    const { t } = useTranslation();
    const displayTitle = title ?? t('app.title');
    return (
        <header className="top-app-bar">
            <div className="top-app-bar-left">
                <button
                    className="icon-button menu-button"
                    onClick={onMenuClick}
                    aria-label={t('common.openMenu')}
                >
                    <FiMenu size={24} />
                </button>
                <h1 className="app-title">{displayTitle}</h1>
            </div>

            <div className="top-app-bar-right">
                <button
                    className="icon-button profile-button"
                    onClick={onProfileClick}
                    aria-label={t('common.userProfile')}
                >
                    <FiUser size={24} />
                </button>
            </div>
        </header>
    );
};

export default TopAppBar;
