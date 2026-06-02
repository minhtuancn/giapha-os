import { test, expect } from '@playwright/test'

const BASE_URL = 'http://localhost:8765'

test.describe('New Features: API only', () => {
  test.describe('Calendar API', () => {
    test('GET /api/v1/calendar/hoang-dao returns 12 hours', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/calendar/hoang-dao?date=2026-06-02`)
      const data = await res.json()
      expect(data.totalGio).toBe(12)
      expect(data.hoangDaoCount).toBe(6)
    })

    test('GET /api/v1/calendar/ngay-tot returns truc', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/calendar/ngay-tot?date=2026-06-02`)
      const data = await res.json()
      expect(data.truc).toBeTruthy()
    })

    test('GET /api/v1/calendar/tuoi-hop returns relationship', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/calendar/tuoi-hop?chi1=1&chi2=7`)
      const data = await res.json()
      expect(data.quanHe.length).toBeGreaterThan(0)
    })

    test('GET /api/v1/calendar/ngu-hanh returns comparison', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/calendar/ngu-hanh?nam1=1990&nam2=1995`)
      const data = await res.json()
      expect(data.ketQua).toBeTruthy()
    })
  })

  test.describe('Fengshui API', () => {
    test('GET /api/v1/fengshui/bat-trach returns valid data', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/fengshui/bat-trach?namSinh=1990&gioiTinh=nam`)
      const data = await res.json()
      expect(data.cungPhi).toBeDefined()
      expect(data.huongTot).toHaveLength(4)
      expect(data.huongXau).toHaveLength(4)
    })

    test('GET /api/v1/fengshui/huong returns 24 sơn', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/fengshui/huong?degree=90`)
      const data = await res.json()
      expect(data.son).toBe('Mão')
      expect(data.huongChinh).toBe('Đông')
    })

    test('GET /api/v1/fengshui/cung-phi returns result', async ({ request }) => {
      const res = await request.get(`${BASE_URL}/api/v1/fengshui/cung-phi?namSinh=2000&gioiTinh=nữ`)
      const data = await res.json()
      expect(data.cungPhi.ten).toBe('Khôn')
    })
  })
})
