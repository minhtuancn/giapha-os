import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setAuthData } from '../api';

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleZaloLogin = () => {
    setLoading(true);
    // Simulate Zalo SDK login delay
    setTimeout(() => {
      const fakeToken = 'zalo-mock-token-' + Date.now();
      const fakeFamilyId = 'zalo-mock-family-id';
      setAuthData(fakeToken, fakeFamilyId);
      navigate('/');
    }, 1000);
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      backgroundColor: '#f4f5f7',
      padding: '2rem'
    }}>
      <div style={{
        backgroundColor: '#fff',
        padding: '2.5rem',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        textAlign: 'center',
        width: '100%',
        maxWidth: '360px'
      }}>
        <h1 style={{ 
          color: '#0068ff', 
          marginBottom: '1.5rem',
          fontSize: '24px',
          fontWeight: 'bold'
        }}>
          Gia Phả OS
        </h1>
        <p style={{ color: '#555', marginBottom: '2rem' }}>
          Đăng nhập để xem cây gia phả của bạn
        </p>
        
        <button 
          onClick={handleZaloLogin} 
          disabled={loading}
          style={{ 
            backgroundColor: loading ? '#80b4ff' : '#0068ff',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            padding: '12px 24px',
            fontSize: '16px',
            fontWeight: '600',
            cursor: loading ? 'not-allowed' : 'pointer',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition: 'background-color 0.2s'
          }}
        >
          {loading ? 'Đang kết nối...' : 'Đăng nhập với Zalo'}
        </button>
      </div>
    </div>
  );
}
