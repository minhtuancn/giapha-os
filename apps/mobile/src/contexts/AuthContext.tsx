import React, { createContext, useState, useEffect, useContext } from 'react';
import * as SecureStore from 'expo-secure-store';
import { apiClient } from '../api';

interface AuthContextData {
  isLoading: boolean;
  userToken: string | null;
  signIn: (phoneOrEmail: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [userToken, setUserToken] = useState<string | null>(null);

  useEffect(() => {
    // Check if token exists on mount
    const bootstrapAsync = async () => {
      let token;
      try {
        token = await SecureStore.getItemAsync('jwt_token');
      } catch (e) {
        // Restoring token failed
        console.error('Failed to load token', e);
      }
      setUserToken(token || null);
      setIsLoading(false);
    };

    bootstrapAsync();
  }, []);

  const signIn = async (phoneOrEmail: string, password: string) => {
    // API endpoint /v1/auth/login
    // Note: the backend may require { email, password } or { phone, password } depending on implementation.
    // For simplicity we will pass phoneOrEmail. Update this if the payload structure differs.
    const payload = phoneOrEmail.includes('@') 
      ? { email: phoneOrEmail, password } 
      : { phone: phoneOrEmail, password };
      
    const res = await apiClient.post('/v1/auth/login', payload);
    
    // Assuming backend returns { data: { token: "..." } } or similar
    // We adjust based on typical Giapha-OS structure. E.g. { token }
    const token = res.token || (res.data && res.data.token);
    
    if (token) {
      await SecureStore.setItemAsync('jwt_token', token);
      setUserToken(token);
    } else {
      throw new Error(res.error || res.message || 'Login failed');
    }
  };

  const signOut = async () => {
    await SecureStore.deleteItemAsync('jwt_token');
    setUserToken(null);
  };

  return (
    <AuthContext.Provider value={{ isLoading, userToken, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
