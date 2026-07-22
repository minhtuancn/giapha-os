import { POST as createInvite, GET as getInvite } from '@/app/api/v1/federation/invites/route';
import { POST as acceptInvite } from '@/app/api/v1/federation/invites/accept/route';
import { GET as getLinks } from '@/app/api/v1/federation/links/route';
import { DELETE as deleteLink } from '@/app/api/v1/federation/links/[id]/route';

import { verifyAuth } from '@/utils/api/auth';
import { getDb } from '@/lib/db';
import { NextRequest } from 'next/server';

jest.mock('@/utils/api/auth', () => ({
  verifyAuth: jest.fn(),
}));
jest.mock('@/lib/db', () => ({
  getDb: jest.fn(),
}));

describe('Federation API', () => {
  const mockAuth = verifyAuth as jest.MockedFunction<typeof verifyAuth>;
  const mockGetDb = getDb as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createInvite (POST /federation/invites)', () => {
    it('creates an invite link for an existing person', async () => {
      const familyId = 'family-1';
      mockAuth.mockResolvedValue({ valid: true, familyId, userRole: 'admin', userId: 'user-1' });

      const mockInsert = jest.fn().mockReturnValue({ select: jest.fn().mockReturnValue({ single: jest.fn().mockResolvedValue({ data: { id: 'link-1', invite_code: 'LINK-TEST' }, error: null }) }) });
      const mockSelect = jest.fn().mockReturnValue({ eq: jest.fn().mockReturnValue({ eq: jest.fn().mockReturnValue({ single: jest.fn().mockResolvedValue({ data: { id: 'person-1' }, error: null }) }) }) });

      mockGetDb.mockReturnValue({
        from: jest.fn().mockImplementation((table) => {
          if (table === 'persons') return { select: mockSelect };
          if (table === 'family_links') return { insert: mockInsert };
          return {};
        })
      });

      const req = new NextRequest('http://localhost/api/v1/federation/invites', {
        method: 'POST',
        body: JSON.stringify({ source_person_id: 'person-1', connection_type: 'marriage' })
      });

      const res = await createInvite(req);
      const data = await res.json();

      expect(res.status).toBe(201);
      expect(data.link.id).toBe('link-1');
    });

    it('returns 403 if not admin', async () => {
      mockAuth.mockResolvedValue({ valid: true, familyId: 'family-1', userRole: 'member', userId: 'user-1' });
      const req = new NextRequest('http://localhost/api/v1/federation/invites', {
        method: 'POST',
        body: JSON.stringify({ source_person_id: 'person-1', connection_type: 'marriage' })
      });

      const res = await createInvite(req);
      expect(res.status).toBe(403);
    });
  });

  describe('getInvite (GET /federation/invites)', () => {
    it('returns invite info when code is valid', async () => {
      const mockSelect = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { id: 'link-1', invite_code: 'LINK-1234', status: 'pending' },
              error: null
            })
          })
        })
      });

      mockGetDb.mockReturnValue({
        from: jest.fn().mockImplementation((table) => {
          if (table === 'family_links') return { select: mockSelect };
          return {};
        })
      });

      const req = new NextRequest('http://localhost/api/v1/federation/invites?code=LINK-1234');
      const res = await getInvite(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.link.invite_code).toBe('LINK-1234');
    });
  });

  describe('acceptInvite (POST /federation/invites/accept)', () => {
    it('accepts the invite and updates the link', async () => {
      const familyId = 'family-2';
      mockAuth.mockResolvedValue({ valid: true, familyId, userRole: 'admin', userId: 'user-2' });

      // Mock finding the link
      const mockLinkSelect = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { id: 'link-1', source_family_id: 'family-1', invite_code: 'LINK-1234', status: 'pending' },
              error: null
            })
          })
        })
      });

      // Mock finding the target person
      const mockPersonSelect = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { id: 'person-2' },
              error: null
            })
          })
        })
      });

      // Mock updating the link
      const mockUpdate = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: { id: 'link-1', status: 'active', target_family_id: 'family-2' },
              error: null
            })
          })
        })
      });

      mockGetDb.mockReturnValue({
        from: jest.fn().mockImplementation((table) => {
          if (table === 'family_links') return { select: mockLinkSelect, update: mockUpdate };
          if (table === 'persons') return { select: mockPersonSelect };
          return {};
        })
      });

      const req = new NextRequest('http://localhost/api/v1/federation/invites/accept', {
        method: 'POST',
        body: JSON.stringify({ code: 'LINK-1234', target_person_id: 'person-2' })
      });

      const res = await acceptInvite(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.link.status).toBe('active');
    });
  });
});
