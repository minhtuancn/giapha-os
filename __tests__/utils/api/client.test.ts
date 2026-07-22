/**
 * @jest-environment jsdom
 */
import { apiClient } from '@/utils/api/client';
import { getAccessToken, setTokens, clearTokens } from '@/utils/auth/jwt';

jest.mock('@/utils/auth/jwt', () => ({
  getAccessToken: jest.fn(),
  getRefreshToken: jest.fn(),
  setTokens: jest.fn(),
  clearTokens: jest.fn(),
  isTokenExpired: jest.fn(),
}));

describe('ApiClient', () => {
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    global.fetch = jest.fn();
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('performs GET request successfully', async () => {
    const mockData = { id: 1, name: 'Test' };
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockData,
    });
    (getAccessToken as jest.Mock).mockReturnValue('valid-token');

    const result = await apiClient.get('/test-endpoint');

    expect(global.fetch).toHaveBeenCalledWith(
      '/test-endpoint',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer valid-token',
        }),
      })
    );
    expect(result).toEqual({ data: mockData, status: 200 });
  });

  it('performs POST request successfully', async () => {
    const mockData = { id: 1, name: 'Test' };
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => mockData,
    });
    
    const body = { name: 'Test' };
    const result = await apiClient.post('/test-endpoint', body);

    expect(global.fetch).toHaveBeenCalledWith(
      '/test-endpoint',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(body),
      })
    );
    expect(result.status).toBe(201);
  });

  it('handles GET error gracefully', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));
    
    const result = await apiClient.get('/test-endpoint');
    
    expect(result.status).toBe(0);
    expect(result.error?.error).toBe('NETWORK_ERROR');
  });

  it('performs PATCH request successfully', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    
    const result = await apiClient.patch('/test', { foo: 'bar' });
    expect(result.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledWith('/test', expect.objectContaining({ method: 'PATCH' }));
  });

  it('performs DELETE request successfully', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 204,
      json: async () => ({}),
    });
    
    const result = await apiClient.delete('/test');
    expect(result.status).toBe(204);
    expect(global.fetch).toHaveBeenCalledWith('/test', expect.objectContaining({ method: 'DELETE' }));
  });

  it('performs PUT request successfully', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    
    const result = await apiClient.put('/test', { data: 1 });
    expect(result.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledWith('/test', expect.objectContaining({ method: 'PUT' }));
  });
});
