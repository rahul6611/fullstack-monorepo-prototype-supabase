import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { User } from '../types/user';
import { ROUTES } from '../utils/routes';
import { fetchAllUsers } from '../services/userService';
import SkeletonLoader from './SkeletonLoader';
import './UsersTable.css';

const UsersTable = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const loadUsers = async () => {
      try {
        const usersData = await fetchAllUsers();
        setUsers(usersData as any);
        setError('');
      } catch (err) {
        setError('Failed to load users');
        console.error('Error fetching users:', err);
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, []);

  if (loading) {
    return (
      <div className="app">
        <div className="nav-bar">
          <button onClick={() => navigate(ROUTES.LIBRARY)} className="nav-button">
            Library
          </button>
          <button onClick={() => navigate(ROUTES.USERS)} className="nav-button active">
            Users Table
          </button>
          <button 
            onClick={async () => {
              await logout();
              navigate(ROUTES.SIGNIN);
            }} 
            className="nav-button logout"
          >
            Logout
          </button>
        </div>
        <div className="users-table-container">
          <h2 className="table-title">Users Table</h2>
          <div className="table-wrapper">
            <table className="users-table">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Account Type</th>
                  <th>Music Styles</th>
                  <th>Additional Info</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td><SkeletonLoader count={1} type="text" style={{ height: '16px', width: '80%' }} /></td>
                    <td><SkeletonLoader count={1} type="text" style={{ height: '16px', width: '70%' }} /></td>
                    <td><SkeletonLoader count={1} type="text" style={{ height: '16px', width: '90%' }} /></td>
                    <td><SkeletonLoader count={1} type="text" style={{ height: '16px', width: '60%' }} /></td>
                    <td><SkeletonLoader count={1} type="text" style={{ height: '16px', width: '50%' }} /></td>
                    <td><SkeletonLoader count={1} type="text" style={{ height: '16px', width: '40%' }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="users-table-container">
        <div className="error-message">{error}</div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="nav-bar">
        <button onClick={() => navigate(ROUTES.LIBRARY)} className="nav-button">
          Library
        </button>
        <button onClick={() => navigate(ROUTES.USERS)} className="nav-button active">
          Users Table
        </button>
        <button 
          onClick={async () => {
            await logout();
            navigate(ROUTES.SIGNIN);
          }} 
          className="nav-button logout"
        >
          Logout
        </button>
      </div>
      <div className="users-table-container">
        <h2 className="table-title">Users Table</h2>
      <div className="table-wrapper">
        <table className="users-table">
          <thead>
            <tr>
              <th>User ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Account Type</th>
              <th>Music Styles</th>
              <th>Additional Info</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="no-data">No users found</td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.userId}>
                  <td>{user.userId}</td>
                  <td>{user.firstName} {user.lastName}</td>
                  <td>{user.emailAddress}</td>
                  <td>
                    <span className={`account-type-badge account-type-${user.accountType.toLowerCase()}`}>
                      {user.accountType}
                    </span>
                  </td>
                  <td>
                    {user.musicSubStyleTypes.length > 0 ? (
                      <div className="music-styles">
                        {user.musicSubStyleTypes.map((style, index) => (
                          <span key={index} className="music-style-tag">{style}</span>
                        ))}
                      </div>
                    ) : (
                      <span className="no-styles">None</span>
                    )}
                  </td>
                  <td className="additional-info">
                    {user.accountType === 'Instructor' && (
                      <div>
                        <strong>Students:</strong> {user.studentsArray?.length || 0}
                      </div>
                    )}
                    {user.accountType === 'Student' && (
                      <div>
                        <div><strong>Instructor IDs:</strong> {user.instructorIds?.join(', ') || 'N/A'}</div>
                        <div><strong>Joining Date:</strong> {user.joiningDate}</div>
                        <div><strong>Active:</strong> {user.activeStatus ? 'Yes' : 'No'}</div>
                      </div>
                    )}
                    {user.accountType === 'SuperAdmin' && (
                      <div>
                        <strong>Permissions:</strong>
                        <div className="permissions-list">
                          {user.permissions?.map((perm, index) => (
                            <span key={index} className="permission-tag">{perm}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  </div>
  );
};

export default UsersTable;

