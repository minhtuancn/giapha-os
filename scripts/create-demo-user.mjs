#!/usr/bin/env node
/**
 * Create local demo users with Prisma and bcrypt.
 *
 * Run after applying the Prisma schema:
 *   node scripts/create-demo-user.mjs
 */

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const email = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.DEMO_ADMIN_PASSWORD
if (!email || !password) {
  throw new Error('Set DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD before running this script')
}

const users = [{ email, password, label: 'Demo Admin' }]

try {
  for (const user of users) {
    process.stdout.write(`Tạo user "${user.label}" (${user.email})... `)
    const existing = await prisma.authUser.findUnique({ where: { email: user.email } })
    if (existing) {
      console.log('đã tồn tại (bỏ qua)')
      continue
    }

    const passwordHash = await bcrypt.hash(user.password, 12)
    await prisma.$transaction(async (tx) => {
      const created = await tx.authUser.create({
        data: { email: user.email, password_hash: passwordHash },
      })
      await tx.profile.create({
        data: {
          id: created.id,
          role: 'admin',
          is_active: true,
          account_status: 'active',
        },
      })
    })
    console.log('OK')
  }

  console.log('\nTài khoản demo đã sẵn sàng.')
  console.log(`Email: ${email}`)
  console.log('Password: lấy từ DEMO_ADMIN_PASSWORD')
} finally {
  await prisma.$disconnect()
}
