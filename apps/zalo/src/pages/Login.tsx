import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setAuthData } from '../api';

export default function Login() {
  const navigate = useNavigate();
  const [token, setToken] = useState('demo-token');
  const [familyId, setFamilyId] = useState('demo-family-id');

  const handleLogin = () => {
    setAuthData(token, familyId);
    navigate('/');
  };

  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h2>Login Page</h2>
      <div style={{ marginBottom: '1rem' }}>
        <input 
          value={token} 
          onChange={e => setToken(e.target.value)} 
          placeholder="Token"
          style={{ marginRight: '0.5rem', padding: '0.25rem' }}
        />
        <input 
          value={familyId} 
          onChange={e => setFamilyId(e.target.value)} 
          placeholder="Family ID"
          style={{ padding: '0.25rem' }}
        />
      </div>
      <button onClick={handleLogin} style={{ padding: '0.5rem 1rem' }}>
        Login
      </button>
    </div>
  );
}
