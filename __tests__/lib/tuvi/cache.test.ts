import { cached, setCache, clearCache, getCacheSize } from '@/lib/tuvi/cache';

describe('TuVi Cache', () => {
  beforeEach(() => {
    clearCache();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('sets and gets cache', () => {
    setCache('key1', 'value1');
    expect(cached('key1')).toBe('value1');
  });

  it('returns null for non-existent key', () => {
    expect(cached('key2')).toBeNull();
  });

  it('expires cache after ttl', () => {
    setCache('key1', 'value1', 1000);
    expect(cached('key1')).toBe('value1');
    
    // Fast-forward time
    jest.advanceTimersByTime(1500);
    
    expect(cached('key1')).toBeNull();
  });

  it('clears specific pattern', () => {
    setCache('user_1', 'data1');
    setCache('user_2', 'data2');
    setCache('post_1', 'data3');
    
    clearCache('user_');
    
    expect(cached('user_1')).toBeNull();
    expect(cached('user_2')).toBeNull();
    expect(cached('post_1')).toBe('data3');
  });

  it('clears all cache if no pattern provided', () => {
    setCache('user_1', 'data1');
    setCache('post_1', 'data3');
    
    clearCache();
    
    expect(getCacheSize()).toBe(0);
    expect(cached('user_1')).toBeNull();
  });

  it('getCacheSize works', () => {
    expect(getCacheSize()).toBe(0);
    setCache('k1', 'v1');
    setCache('k2', 'v2');
    expect(getCacheSize()).toBe(2);
  });
});
