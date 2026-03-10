import { FastifyInstance } from 'fastify';
import { createServer } from '../index';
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
  await prisma.userPreferences.deleteMany({});
  await prisma.relationship.deleteMany({});
  await prisma.personPhoto.deleteMany({});
  await prisma.graveRecord.deleteMany({});
  await prisma.person.deleteMany({});
  await prisma.branch.deleteMany({});
  await prisma.familySettings.deleteMany({});
  await prisma.profile.deleteMany({});
}

export async function seedTestData() {
  // Create test profiles (mirrors Supabase auth.users)
  const adminProfile = await prisma.profile.create({
    data: {
      id: 'a0000000-0000-0000-0000-000000000001',
      role: 'admin',
      is_active: true,
      account_status: 'active',
    },
  });

  const editorProfile = await prisma.profile.create({
    data: {
      id: 'a0000000-0000-0000-0000-000000000002',
      role: 'editor',
      is_active: true,
      account_status: 'active',
    },
  });

  const memberProfile = await prisma.profile.create({
    data: {
      id: 'a0000000-0000-0000-0000-000000000003',
      role: 'member',
      is_active: true,
      account_status: 'active',
    },
  });

  // Create family settings
  const settings = await prisma.familySettings.create({
    data: {
      setting_key: 'api_key',
      setting_value: 'test_api_key_123',
    },
  });

  // Create test branches
  const branch1 = await prisma.branch.create({
    data: {
      name: 'Branch 1',
      description: 'Test branch 1',
      created_by: adminProfile.id,
      display_order: 1,
    },
  });

  const branch2 = await prisma.branch.create({
    data: {
      name: 'Branch 2',
      description: 'Test branch 2',
      created_by: editorProfile.id,
      display_order: 2,
    },
  });

  // Create test persons
  const person1 = await prisma.person.create({
    data: {
      full_name: 'John Doe',
      gender: 'male',
      birth_year: 1990,
      birth_month: 1,
      birth_day: 15,
      branch_id: branch1.id,
    },
  });

  const person2 = await prisma.person.create({
    data: {
      full_name: 'Jane Doe',
      gender: 'female',
      birth_year: 1992,
      birth_month: 5,
      birth_day: 20,
      branch_id: branch1.id,
    },
  });

  return {
    profiles: { adminProfile, editorProfile, memberProfile },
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
