import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, getAuthToken, clearAuthData } from '../api';

export default function Home() {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      navigate('/login');
      return;
    }
    
    // Demo fetch
    apiFetch('/api/v1/health')
      .then(res => res.json())
      .then(setData)
      .catch(console.error);
  }, [navigate]);

  const handleLogout = () => {
    clearAuthData();
    navigate('/login');
  };

  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h2>Home Page</h2>
      <p>Welcome to Zalo Mini App!</p>
      {data && <pre>{JSON.stringify(data, null, 2)}</pre>}
      <button onClick={handleLogout} style={{ marginTop: '1rem', padding: '0.5rem 1rem' }}>
        Logout
      </button>
    </div>
  );
}
