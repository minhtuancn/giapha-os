import { FastifyInstance } from 'fastify';
import { createServer } from '../../index';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Test setup utilities
 */

export async function setupTestServer(): Promise<FastifyInstance> {
  const app = await createServer();
  return app;
}

export async function cleanupDatabase() {
  // Clean up in order to avoid constraint violations
  await prisma.userSession.deleteMany({});
  await prisma.userPreferences.deleteMany({});
  await prisma.relationship.deleteMany({});
  await prisma.person.deleteMany({});
  await prisma.branch.deleteMany({});
  await prisma.familySettings.deleteMany({});
  await prisma.family.deleteMany({});
  await prisma.user.deleteMany({});
}

export async function seedTestData() {
  // Create a test family
  const family = await prisma.family.create({
    data: {
      name: 'Test Family',
      description: 'Test family for integration tests',
    },
  });

  // Create test users
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@test.com',
      password_hash: 'hashed_password',
      full_name: 'Admin User',
      role: 'admin',
      family_id: family.id,
    },
  });

  const editorUser = await prisma.user.create({
    data: {
      email: 'editor@test.com',
      password_hash: 'hashed_password',
      full_name: 'Editor User',
      role: 'editor',
      family_id: family.id,
    },
  });

  const memberUser = await prisma.user.create({
    data: {
      email: 'member@test.com',
      password_hash: 'hashed_password',
      full_name: 'Member User',
      role: 'member',
      family_id: family.id,
    },
  });

  // Create family settings
  const settings = await prisma.familySettings.create({
    data: {
      family_id: family.id,
      api_key_value: 'test_api_key_123',
      public_share_token: 'test_token_456',
    },
  });

  // Create test branches
  const branch1 = await prisma.branch.create({
    data: {
      name: 'Branch 1',
      description: 'Test branch 1',
      family_id: family.id,
      created_by: adminUser.id,
      display_order: 1,
    },
  });

  const branch2 = await prisma.branch.create({
    data: {
      name: 'Branch 2',
      description: 'Test branch 2',
      family_id: family.id,
      created_by: editorUser.id,
      display_order: 2,
    },
  });

  // Create test persons
  const person1 = await prisma.person.create({
    data: {
      full_name: 'John Doe',
      email: 'john@test.com',
      phone: '1234567890',
      gender: 'male',
      solar_birthday: '1990-01-15',
      branch_id: branch1.id,
      family_id: family.id,
      created_by: adminUser.id,
    },
  });

  const person2 = await prisma.person.create({
    data: {
      full_name: 'Jane Doe',
      email: 'jane@test.com',
      phone: '0987654321',
      gender: 'female',
      solar_birthday: '1992-05-20',
      branch_id: branch1.id,
      family_id: family.id,
      created_by: adminUser.id,
    },
  });

  return {
    family,
    users: { adminUser, editorUser, memberUser },
    branches: { branch1, branch2 },
    persons: { person1, person2 },
    settings,
  };
}

export function generateJWT(userId: string, role: string): string {
  // This is a mock JWT - in real tests you'd use the actual JWT signing function
  const payload = {
    userId,
    role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  // In real implementation, sign this with the JWT secret
  return `mock_jwt_${userId}_${role}`;
}

export async function closeConnections() {
  await prisma.$disconnect();
}
