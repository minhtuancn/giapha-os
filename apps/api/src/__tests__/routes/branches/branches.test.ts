import { FastifyInstance } from 'fastify';
import { setupTestServer, cleanupDatabase, seedTestData, generateJWT, closeConnections } from '../../setup.js';

describe('Branches API', () => {
  let app: FastifyInstance;
  let testData: any;

  beforeAll(async () => {
    app = await setupTestServer();
    await cleanupDatabase();
    testData = await seedTestData();
  });

  afterAll(async () => {
    await closeConnections();
    await app.close();
  });

  describe('GET /api/v1/branches', () => {
    it('should list all branches for authenticated user', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/branches',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('branches');
      expect(body).toHaveProperty('total');
      expect(Array.isArray(body.branches)).toBe(true);
      expect(body.branches.length).toBeGreaterThan(0);
    });

    it('should return 401 for unauthenticated request', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/branches',
      });

      expect(response.statusCode).toBe(401);
    });

    it('should support pagination', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/branches?page=1&limit=5',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.page).toBe(1);
      expect(body.limit).toBe(5);
    });

    it('should support search', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/branches?search=Branch',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.branches.length).toBeGreaterThan(0);
    });
  });

  describe('POST /api/v1/branches', () => {
    it('should create branch with editor role', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/branches',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.editorUser.id, 'editor')}`,
        },
        payload: {
          name: 'New Branch',
          description: 'A new test branch',
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('id');
      expect(body.name).toBe('New Branch');
      expect(body.description).toBe('A new test branch');
      expect(body.family_id).toBe(testData.family.id);
    });

    it('should return 401 for non-editor user', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/branches',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
        payload: {
          name: 'Test Branch',
        },
      });

      expect(response.statusCode).toBe(401);
    });

    it('should validate required fields', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/branches',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.editorUser.id, 'editor')}`,
        },
        payload: {
          // missing name
          description: 'Test',
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('PATCH /api/v1/branches/:id', () => {
    it('should update branch with editor role', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/branches/${testData.branches.branch1.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.editorUser.id, 'editor')}`,
        },
        payload: {
          name: 'Updated Branch Name',
          description: 'Updated description',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Updated Branch Name');
      expect(body.description).toBe('Updated description');
    });

    it('should return 401 for non-editor user', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/branches/${testData.branches.branch1.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
        payload: {
          name: 'Test',
        },
      });

      expect(response.statusCode).toBe(401);
    });
  });

  describe('DELETE /api/v1/branches/:id', () => {
    it('should delete branch with editor role', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: `/api/v1/branches/${testData.branches.branch2.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.editorUser.id, 'editor')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    it('should return 401 for non-editor user', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: `/api/v1/branches/${testData.branches.branch1.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(401);
    });
  });
});
