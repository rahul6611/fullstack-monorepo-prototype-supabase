import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { ROUTES } from '../utils/routes';
import './Learning.css';

const ClassVideo = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { classId } = useParams<{ classId: string }>();
  const navigationConfig = useNavigationConfig();

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-content">
          <h2 className="sidebar-title">Music App</h2>
          <nav className="sidebar-nav">
            {navigationConfig.map((tab) => {
              const IconComponent = tab.icon;
              return (
                <button
                  key={tab.id}
                  className={`sidebar-tab ${location.pathname === tab.route ? 'active' : ''}`}
                  onClick={() => navigate(tab.route)}
                >
                  <IconComponent className="sidebar-icon" />
                  <span className="sidebar-label">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      <main className="main-content">
        <div className="page-container">
          <button 
            onClick={() => navigate(ROUTES.STUDENTS)}
            style={{ 
              marginBottom: '20px', 
              padding: '8px 16px', 
              background: '#333', 
              color: 'white', 
              border: 'none', 
              borderRadius: '8px',
              cursor: 'pointer'
            }}
          >
            ← Back
          </button>
          <h1 className="page-title">Class Video</h1>
          <p className="page-description">Class ID: {classId}</p>
          <div style={{ marginTop: '24px', padding: '20px', background: '#f5f5f5', borderRadius: '8px' }}>
            <p>Video content will be displayed here.</p>
          </div>
        </div>
      </main>

      <nav className="bottom-nav">
        {navigationConfig.map((tab) => {
          const IconComponent = tab.icon;
          return (
            <button
              key={tab.id}
              className={`bottom-nav-tab ${location.pathname === tab.route ? 'active' : ''}`}
              onClick={() => navigate(tab.route)}
            >
              <IconComponent className="bottom-nav-icon" />
              <span className="bottom-nav-label">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default ClassVideo;

