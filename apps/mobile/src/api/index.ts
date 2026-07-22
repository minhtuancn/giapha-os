import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api';

const getHeaders = async (options: RequestInit = {}) => {
  const token = await SecureStore.getItemAsync('jwt_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
};

export const apiClient = {
  get: async (endpoint: string, options: RequestInit = {}) => {
    const url = `${API_URL}${endpoint}`;
    const headers = await getHeaders(options);
    const response = await fetch(url, {
      ...options,
      headers,
    });
    return response.json();
  },
  
  post: async (endpoint: string, body: any, options: RequestInit = {}) => {
    const url = `${API_URL}${endpoint}`;
    const headers = await getHeaders(options);
    const response = await fetch(url, {
      ...options,
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    return response.json();
  },
};
