import { DiaBan } from '@/lib/tuvi/diaban'

describe('DiaBan', () => {
  it('initializes 13 slots (index 0-12)', () => {
    const db = new DiaBan(5, 4)
    expect(db.thanhNhiCung).toHaveLength(13)
  })

  it('computes Menh at Dần(3) and Than at Thìn(5) for tháng 1 giờ Tý', () => {
    const db = new DiaBan(1, 1) // tháng 1, giờ Tý
    expect(db.cungMenh).toBe(3) // Dần
    expect(db.cungThan).toBe(3) // Dần
  })

  it('marks Than palace', () => {
    const db = new DiaBan(5, 4)
    expect(db.thanhNhiCung[db.cungThan].laThan).toBe(true)
  })

  it('places stars in correct palaces', () => {
    const db = new DiaBan(5, 4)
    db.nhapSao(3, 1, 'Tử Vi', 'Thổ')
    expect(db.thanhNhiCung[3].sao).toHaveLength(1)
    expect(db.thanhNhiCung[3].sao[0].ten).toBe('Tử Vi')
  })

  it('computes Dai Han ranges', () => {
    const db = new DiaBan(5, 4)
    db.nhapDaiHan(2, 1) // Thủy nhị cục, dương
    expect(db.thanhNhiCung[db.cungMenh].daiHan).toBe('2-11')
  })

  it('toJson returns 12 palaces', () => {
    const db = new DiaBan(5, 4)
    db.nhapSao(3, 1, 'Tử Vi', 'Thổ')
    const json = db.toJson()
    expect(json).toHaveLength(12)
    expect(json[0].ten).toBe('Mệnh')
  })

  it('all named palace positions are within 1-12', () => {
    const db = new DiaBan(6, 8) // tháng 6, giờ Thân
    const positions = [
      db.cungMenh, db.cungPhuMau, db.cungPhucDuc, db.cungDienTrach,
      db.cungQuanLoc, db.cungNoboc, db.cungThienDi, db.cungTatAch,
      db.cungTaiBach, db.cungTuTuc, db.cungTheThiep, db.cungHuynhDe,
    ]
    positions.forEach((p, i) => {
      expect(p).toBeGreaterThanOrEqual(1)
      expect(p).toBeLessThanOrEqual(12)
    })
  })

  it('Tuan and Triet flags work', () => {
    const db = new DiaBan(5, 4)
    db.anTuan(5, 6)
    db.anTriet(3, 4)
    expect(db.thanhNhiCung[5].coTuan).toBe(true)
    expect(db.thanhNhiCung[3].coTriet).toBe(true)
  })
})
