#!/usr/bin/env node
/**
 * apply-schema.mjs — Áp dụng schema + seed demo vào PostgreSQL
 *
 * Yêu cầu: Node.js 18+ và lệnh psql
 *
 * Cách dùng (chạy trên máy LOCAL, không chạy trong môi trường không có IPv6):
 *
 *   node scripts/apply-schema.mjs \
 *     "postgresql://user:PASSWORD@localhost:5432/giapha_os" \
 *     [--seed]
 *
 *   # Hoặc qua biến môi trường:
 *   DATABASE_URL="postgresql://user:PASSWORD@localhost:5432/giapha_os" \
 *     node scripts/apply-schema.mjs --seed
 *
 *   # Sau đó tạo tài khoản demo:
 *   node scripts/create-demo-user.mjs
 */

import { existsSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const __dir = dirname(fileURLToPath(import.meta.url))

const dbUrl = process.argv.find(a => a.startsWith('postgresql')) ?? process.env.DATABASE_URL
const withSeed = process.argv.includes('--seed')

if (!dbUrl) {
  console.error('❌  Thiếu DATABASE_URL.\n')
  console.error('Cách dùng:')
  console.error('  node scripts/apply-schema.mjs "postgresql://postgres:PASS@localhost:5432/giapha_os" [--seed]')
  process.exit(1)
}

const schemaPath = join(__dir, '../docs/schema.sql')
const seedPath = join(__dir, '../docs/seed-demo.sql')

async function applySqlFile(filePath) {
  await execFileAsync('psql', [dbUrl, '--set=ON_ERROR_STOP=1', '--file', filePath])
}

console.log('🔗  Đang kết nối...')
try {
  await execFileAsync('psql', [dbUrl, '--command', 'SELECT 1'])
  console.log('✅  Kết nối thành công!\n')
} catch (e) {
  console.error('❌  Kết nối thất bại:', e.message)
  process.exit(1)
}

console.log('📄  Áp dụng schema...')
try {
  await applySqlFile(schemaPath)
  console.log('✅  Schema áp dụng thành công!\n')
} catch (e) {
  console.error('❌  Lỗi schema:', e.message)
  process.exit(1)
}

if (withSeed) {
  console.log('🌱  Seed dữ liệu demo...')
  try {
    if (existsSync(seedPath)) {
      await applySqlFile(seedPath)
      console.log('✅  Seed hoàn tất! (6 thế hệ, 16 thành viên)\n')
    } else {
      console.log('⚠️   Không tìm thấy docs/seed-demo.sql\n')
    }
  } catch (e) {
    console.warn('⚠️   Lỗi seed (có thể dữ liệu đã tồn tại):', e.message)
  }
}

console.log('🎉  Hoàn tất! Bước tiếp theo:')
console.log('   1. Đặt DEMO_ADMIN_EMAIL và DEMO_ADMIN_PASSWORD rồi chạy: node scripts/create-demo-user.mjs')
console.log('   2. Truy cập trang đăng nhập của ứng dụng')
console.log('   3. Đăng nhập bằng tài khoản vừa tạo')
