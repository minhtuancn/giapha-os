import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuthToken, clearAuthData } from '../api';
import TreeView from '../components/TreeView';

export default function Home() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      navigate('/login');
    }
  }, [navigate]);

  const handleLogout = () => {
    clearAuthData();
    navigate('/login');
  };

  return (
    <div style={{ padding: '1rem', backgroundColor: '#f4f5f7', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: '1rem',
        backgroundColor: '#fff',
        padding: '1rem',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
      }}>
        <h2 style={{ margin: 0, color: '#0068ff', fontSize: '18px' }}>Gia Phả Mini App</h2>
        <button 
          onClick={handleLogout} 
          style={{ 
            padding: '8px 16px',
            backgroundColor: '#ff4d4f',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: '600'
          }}>
          Đăng xuất
        </button>
      </div>
      
      <div style={{ flex: 1, overflowX: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <TreeView />
      </div>
    </div>
  );
}
