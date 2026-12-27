import { FastifyInstance } from 'fastify';
import { setupTestServer, cleanupDatabase, seedTestData, generateJWT, closeConnections } from '../../setup.js';

describe('Persons API', () => {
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

  describe('GET /api/v1/persons', () => {
    it('should list all persons for authenticated user', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/persons',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('persons');
      expect(body).toHaveProperty('total');
      expect(body).toHaveProperty('page');
      expect(body).toHaveProperty('limit');
      expect(body).toHaveProperty('hasMore');
      expect(Array.isArray(body.persons)).toBe(true);
    });

    it('should return 401 for unauthenticated request', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/persons',
      });

      expect(response.statusCode).toBe(401);
    });

    it('should support pagination with page and limit', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/persons?page=1&limit=10',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.page).toBe(1);
      expect(body.limit).toBe(10);
    });

    it('should support search parameter', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/persons?search=John',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.persons.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('POST /api/v1/persons', () => {
    it('should create a new person with editor role', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/persons',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.editorUser.id, 'editor')}`,
        },
        payload: {
          full_name: 'New Person',
          email: 'newperson@test.com',
          phone: '5555555555',
          gender: 'male',
          branch_id: testData.branches.branch1.id,
        },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('id');
      expect(body.full_name).toBe('New Person');
      expect(body.email).toBe('newperson@test.com');
    });

    it('should return 401 for unauthenticated request', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/persons',
        payload: {
          full_name: 'Test',
          branch_id: testData.branches.branch1.id,
        },
      });

      expect(response.statusCode).toBe(401);
    });

    it('should return 401 if user is not editor/admin', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/persons',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
        payload: {
          full_name: 'Test',
          branch_id: testData.branches.branch1.id,
        },
      });

      expect(response.statusCode).toBe(401);
    });

    it('should validate required fields', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/persons',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.editorUser.id, 'editor')}`,
        },
        payload: {
          email: 'test@test.com',
          // missing full_name and branch_id
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /api/v1/persons/:id', () => {
    it('should get person details', async () => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/persons/${testData.persons.person1.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(testData.persons.person1.id);
      expect(body.full_name).toBe(testData.persons.person1.full_name);
    });

    it('should return 404 for non-existent person', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/persons/nonexistent_id',
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('PATCH /api/v1/persons/:id', () => {
    it('should update person with editor role', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/persons/${testData.persons.person1.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.editorUser.id, 'editor')}`,
        },
        payload: {
          full_name: 'Updated Name',
          email: 'updated@test.com',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.full_name).toBe('Updated Name');
      expect(body.email).toBe('updated@test.com');
    });

    it('should return 401 for non-editor user', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/api/v1/persons/${testData.persons.person1.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
        payload: {
          full_name: 'Updated',
        },
      });

      expect(response.statusCode).toBe(401);
    });
  });

  describe('DELETE /api/v1/persons/:id', () => {
    it('should soft delete person with editor role', async () => {
      const response = await app.inject({
        method: 'DELETE',
        url: `/api/v1/persons/${testData.persons.person2.id}`,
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
        url: `/api/v1/persons/${testData.persons.person1.id}`,
        headers: {
          authorization: `Bearer ${generateJWT(testData.users.memberUser.id, 'member')}`,
        },
      });

      expect(response.statusCode).toBe(401);
    });
  });
});
