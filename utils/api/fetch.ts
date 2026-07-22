export async function customFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const familyId = typeof window !== 'undefined' ? localStorage.getItem('current_family_id') : null;
  
  // Convert init to a new object to safely mutate
  const options = { ...init };
  
  if (familyId) {
    // If it's a relative API URL or absolute API URL
    const urlStr = typeof input === 'string' ? input : (input instanceof URL ? input.toString() : input.url);
    if (urlStr.includes('/api/v1/')) {
      const headers = new Headers(options.headers);
      headers.set('x-family-id', familyId);
      
      // Need to convert Headers object back to something fetch accepts easily
      // Headers object is fine, but sometimes it causes issues if original was plain object
      options.headers = headers;
    }
  }

  return fetch(input, options);
}
