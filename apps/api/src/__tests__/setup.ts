import { FastifyInstance } from 'fastify';
import { createServer } from '../index.js';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { hashPassword } from '../../src/utils/password.js';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
const USER_EMAILS = {
  admin: 'test-admin@example.com',
  editor: 'test-editor@example.com',
  member: 'test-member@example.com',
} as const;

const prisma = new PrismaClient();

export async function setupTestServer(): Promise<FastifyInstance> {
  return createServer();
}

export async function cleanupDatabase() {
  await prisma.authSession.deleteMany({});
  await prisma.refreshToken.deleteMany({});
  await prisma.familyMember.deleteMany({});
  await prisma.userPreferences.deleteMany({});
  await prisma.authUser.deleteMany({});
  await prisma.family.deleteMany({});
  await prisma.relationship.deleteMany({});
  await prisma.personPhoto.deleteMany({});
  await prisma.graveRecord.deleteMany({});
  await prisma.person.deleteMany({});
  await prisma.branch.deleteMany({});
  await prisma.familySettings.deleteMany({});
  await prisma.profile.deleteMany({});
}

export async function seedTestData() {
  const users = await Promise.all([
    ['a0000000-0000-0000-0000-000000000001', 'admin', USER_EMAILS.admin],
    ['a0000000-0000-0000-0000-000000000002', 'editor', USER_EMAILS.editor],
    ['a0000000-0000-0000-0000-000000000003', 'member', USER_EMAILS.member],
  ].map(async ([id, role, email]) => {
    const authUser = await prisma.authUser.create({
      data: { id, email, password_hash: await hashPassword('TestPassword123!') },
    });
    const profile = await prisma.profile.create({
      data: { id, role, is_active: true, account_status: 'active' },
    });
    return { authUser, profile };
  }));

  const adminProfile = users[0].profile;
  const editorProfile = users[1].profile;
  const memberProfile = users[2].profile;
  const family = await prisma.family.create({
    data: {
      name: 'Test Family',
      slug: `test-family-${Date.now()}`,
      created_by: adminProfile.id,
      members: {
        create: users.map(({ profile }, index) => ({
          user_id: profile.id,
          role: index === 0 ? 'admin' : index === 1 ? 'editor' : 'member',
        })),
      },
    },
  });

  const settings = await prisma.familySettings.create({
    data: { setting_key: 'api_key', setting_value: 'test_api_key_123' },
  });

  const branch1 = await prisma.branch.create({
    data: { name: 'Branch 1', description: 'Test branch 1', created_by: adminProfile.id, family_id: family.id, display_order: 1 },
  });
  const branch2 = await prisma.branch.create({
    data: { name: 'Branch 2', description: 'Test branch 2', created_by: editorProfile.id, family_id: family.id, display_order: 2 },
  });

  const person1 = await prisma.person.create({
    data: { full_name: 'John Doe', gender: 'male', birth_year: 1990, birth_month: 1, birth_day: 15, branch_id: branch1.id, family_id: family.id },
  });
  const person2 = await prisma.person.create({
    data: { full_name: 'Jane Doe', gender: 'female', birth_year: 1992, birth_month: 5, birth_day: 20, branch_id: branch1.id, family_id: family.id },
  });

  return {
    family,
    users: { adminUser: users[0].authUser, editorUser: users[1].authUser, memberUser: users[2].authUser },
    profiles: { adminProfile, editorProfile, memberProfile },
    branches: { branch1, branch2 },
    persons: { person1, person2 },
    settings,
  };
}

export function generateJWT(userId: string, role: string): string {
  return jwt.sign({ sub: userId, email: USER_EMAILS[role as keyof typeof USER_EMAILS], role }, JWT_SECRET, { expiresIn: '15m' });
}

export async function closeConnections() {
  await prisma.$disconnect();
}
