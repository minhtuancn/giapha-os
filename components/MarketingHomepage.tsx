import Link from "next/link"
import {
  Network, Users, Bell, BarChart2, ArrowRight, Star, Calendar,
  Compass, Image, Map, Bot, Search, Shield, CreditCard, Globe,
  BookOpen, TreePine, Sparkles, Smartphone,
} from "lucide-react"
import PricingTable from "./PricingTable"

interface MarketingHomepageProps {
  t: (key: string) => string
  tp: (key: string) => string
}

export default function MarketingHomepage({ t, tp }: MarketingHomepageProps) {
  const FEATURES = [
    {
      icon: TreePine, title: "Cây gia phả 4 chế độ xem",
      desc: "Xem sơ đồ cây, danh sách, mindmap, hoặc bong bóng (D3 force). Phân tích quan hệ huyết thống Việt Nam 3 miền.",
      color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/30",
    },
    {
      icon: Users, title: "Quản lý nhân khẩu",
      desc: "Thông tin chi tiết: họ tên, ngày sinh/mất âm dương lịch, ảnh đại diện, tiểu sử, ghi chú rich text, quan hệ gia đình.",
      color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/30",
    },
    {
      icon: Star, title: "Tử Vi Lá Số",
      desc: "An sao tử vi đầy đủ (14 chính tinh + 100+ phụ tinh). Tứ Hóa, Đại hạn, Tiểu hạn, Tuần/Triệt. Luận giải AI. So sánh 2 lá số.",
      color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-900/30",
    },
    {
      icon: Calendar, title: "Chọn ngày tốt",
      desc: "Giờ Hoàng Đạo/Hắc Đạo. Đánh giá ngày theo Trực. Tra tuổi hợp/xung (Tam hợp, Lục hợp, Tứ hành xung). Ngũ Hành tương sinh/khắc.",
      color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/30",
    },
    {
      icon: Compass, title: "Phong Thủy & La bàn",
      desc: "Bát Trạch 8 hướng tốt/xấu theo Cung Phi. La bàn 24 Sơn tương tác (SVG). Tra hướng mộ, tọa hướng theo độ.",
      color: "text-orange-600", bg: "bg-orange-50 dark:bg-orange-900/30",
    },
    {
      icon: Image, title: "Phòng trưng bày ảnh",
      desc: "Album ảnh gia đình dạng Masonry grid. Upload kéo-thả, lightbox xem phóng to, gắn thẻ sự kiện. Lưu trữ trên MinIO S3.",
      color: "text-rose-600", bg: "bg-rose-50 dark:bg-rose-900/30",
    },
    {
      icon: Map, title: "Bản đồ mộ phần",
      desc: "Quản lý nghĩa trang, mộ phần. GPS, ảnh 360° panorama, timeline sự kiện mộ (chôn cất, bốc mộ, cải táng).",
      color: "text-stone-600", bg: "bg-stone-50 dark:bg-stone-900/30",
    },
    {
      icon: BarChart2, title: "Thống kê gia phả",
      desc: "Biểu đồ thế hệ, giới tính, độ tuổi, tôn giáo, hôn nhân, chi nhánh. Thống kê Cung hoàng đạo & Con giáp.",
      color: "text-cyan-600", bg: "bg-cyan-50 dark:bg-cyan-900/30",
    },
    {
      icon: Bell, title: "Nhắc lịch giỗ",
      desc: "Tự động tính ngày giỗ âm lịch. Gửi nhắc nhở qua Email, Telegram, Zalo. Tích hợp Tết Thanh Minh.",
      color: "text-red-600", bg: "bg-red-50 dark:bg-red-900/30",
    },
    {
      icon: Bot, title: "AI Chatbot (Telegram/Zalo)",
      desc: "Tra cứu thông tin gia phả qua Telegram/Zalo bot. Hỏi đáp bằng AI, xem lịch giỗ, tìm kiếm thành viên.",
      color: "text-teal-600", bg: "bg-teal-50 dark:bg-teal-900/30",
    },
    {
      icon: Search, title: "Tìm kiếm thông minh",
      desc: "Global search toàn bộ gia phả. Advanced search với nhiều bộ lọc: ngày sinh, quan hệ, chi nhánh, địa chỉ.",
      color: "text-indigo-600", bg: "bg-indigo-50 dark:bg-indigo-900/30",
    },
    {
      icon: Globe, title: "Đa ngôn ngữ & Xuất bản",
      desc: "Giao diện tiếng Việt, Anh, Trung. Public tree view chia sẻ ra ngoài. Xuất sách gia phả, in danh sách.",
      color: "text-violet-600", bg: "bg-violet-50 dark:bg-violet-900/30",
    },
  ]

  const STEPS = [
    { step: "1", title: "Đăng ký & Tạo gia tộc", desc: "Tạo tài khoản, đặt tên gia tộc. Mời thành viên qua email hoặc link chia sẻ." },
    { step: "2", title: "Thêm thành viên & Quan hệ", desc: "Nhập thông tin từng người: họ tên, ngày sinh âm/dương lịch, quan hệ gia đình. Upload ảnh, ghi chú." },
    { step: "3", title: "Khám phá & Quản lý", desc: "Xem cây gia phả 4 góc nhìn. Tra cứu tử vi, phong thủy, lịch tốt. Đặt nhắc lịch giỗ, quản lý mộ phần." },
  ]

  const TESTIMONIALS = [
    { name: "Nguyễn Văn A", role: "Trưởng tộc họ Nguyễn", text: "Từ khi dùng Gia Phả OS, việc quản lý 500+ thành viên trong họ tộc trở nên dễ dàng. Tính năng lịch giỗ tự động nhắc nhở rất hữu ích." },
    { name: "Trần Thị B", role: "Nhà nghiên cứu gia phả", text: "Công cụ xem cây gia phả 4 chế độ giúp tôi phân tích quan hệ huyết thống qua 7 thế hệ một cách trực quan." },
    { name: "Lê Văn C", role: "Quản trị viên", text: "Tử Vi và Phong Thủy tích hợp ngay trong gia phả là điểm khác biệt. Bà con trong họ rất thích tính năng này." },
  ]

  return (
    <div className="w-full space-y-24 pb-16">
      {/* ── HERO ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_1200px_at_50%_-20%,#fef3c7,transparent)] dark:bg-[radial-gradient(circle_1200px_at_50%_-20%,#78350f33,transparent)] pointer-events-none" />
        <div className="max-w-6xl mx-auto px-4 py-20 sm:py-28 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-amber-100 dark:bg-amber-900/50 rounded-full text-amber-700 dark:text-amber-300 text-sm font-medium mb-8">
            <Sparkles className="size-4" />
            Phiên bản 2.0 — Nhiều tính năng mới
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-serif font-bold text-stone-900 dark:text-stone-100 tracking-tight leading-[1.1] max-w-5xl mx-auto mb-6">
            Gia Phả OS —{" "}
            <span className="text-amber-600 dark:text-amber-400">Phần mềm quản lý</span>
            <br />
            gia tộc toàn diện
          </h1>
          <p className="text-lg sm:text-xl text-stone-500 dark:text-stone-400 max-w-3xl mx-auto leading-relaxed mb-10">
            Quản lý gia phả, cây gia đình, lịch giỗ, tử vi, phong thủy trong một nền tảng duy nhất.
            Hỗ trợ đa ngôn ngữ, AI chatbot, và xuất bản công khai.
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-2xl shadow-lg shadow-amber-500/20 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
            >
              {tp("startFree")}
              <ArrowRight className="size-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl hover:bg-stone-50 dark:hover:bg-stone-700 transition-all"
            >
              Tìm hiểu thêm
            </Link>
          </div>
        </div>

        {/* Floating feature badges */}
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-2 sm:grid-cols-4 gap-4 -mt-4">
          {[
            { icon: TreePine, label: "4 chế độ xem", color: "text-emerald-500" },
            { icon: Star, label: "Tử Vi Lá Số", color: "text-purple-500" },
            { icon: Compass, label: "Phong Thủy", color: "text-orange-500" },
            { icon: Bot, label: "AI Chatbot", color: "text-teal-500" },
          ].map((badge, i) => (
            <div key={i} className="flex items-center gap-2 bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm rounded-xl px-4 py-3 border border-stone-100 dark:border-stone-700 shadow-sm">
              <badge.icon className={`size-5 ${badge.color}`} />
              <span className="text-sm font-medium text-stone-700 dark:text-stone-300">{badge.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-stone-100 mb-4">
            Mọi tính năng trong một nền tảng
          </h2>
          <p className="text-stone-500 dark:text-stone-400 max-w-2xl mx-auto">
            Từ quản lý nhân khẩu đến tử vi, phong thủy, lịch giỗ — tất cả được tích hợp trong một hệ thống duy nhất.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f, i) => (
            <div
              key={i}
              className="bg-white dark:bg-stone-800 p-6 rounded-2xl border border-stone-100 dark:border-stone-700 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col gap-3 group"
            >
              <div className={`size-11 rounded-xl ${f.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <f.icon className={`size-5 ${f.color}`} />
              </div>
              <h3 className="font-bold text-stone-800 dark:text-stone-200 leading-snug">{f.title}</h3>
              <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed flex-1">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-stone-100 mb-4">
            Bắt đầu chỉ trong 3 bước
          </h2>
          <p className="text-stone-500 dark:text-stone-400 max-w-2xl mx-auto">
            Thiết lập gia phả của bạn một cách nhanh chóng và dễ dàng.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {STEPS.map((s, i) => (
            <div key={i} className="relative text-center">
              <div className="size-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center mb-4">
                <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">{s.step}</span>
              </div>
              <h3 className="font-bold text-lg text-stone-800 dark:text-stone-200 mb-2">{s.title}</h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed">{s.desc}</p>
              {i < STEPS.length - 1 && (
                <div className="hidden md:block absolute top-8 -right-4 text-amber-300 text-2xl">→</div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-stone-800 dark:to-stone-850 rounded-3xl p-8 md:p-12 border border-amber-100 dark:border-stone-700">
          {[
            { number: "15+", label: "Mô-đun tính năng" },
            { number: "4", label: "Chế độ xem gia phả" },
            { number: "100+", label: "Ngôi sao tử vi" },
            { number: "3", label: "Ngôn ngữ hỗ trợ" },
          ].map((stat, i) => (
            <div key={i} className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-amber-600 dark:text-amber-400">{stat.number}</div>
              <div className="text-sm text-stone-500 dark:text-stone-400 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-10">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-stone-100 mb-4">
            Người dùng nói gì
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <div key={i} className="bg-white dark:bg-stone-800 rounded-2xl p-6 border border-stone-100 dark:border-stone-700 shadow-sm">
              <div className="flex items-center gap-1 mb-3">
                {[...Array(5)].map((_, j) => (
                  <span key={j} className="text-amber-400 text-sm">★</span>
                ))}
              </div>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed mb-4 italic">
                &ldquo;{t.text}&rdquo;
              </p>
              <div className="font-medium text-stone-800 dark:text-stone-200 text-sm">{t.name}</div>
              <div className="text-xs text-stone-400">{t.role}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="max-w-4xl mx-auto px-4 text-center">
        <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-3xl p-10 md:p-16 shadow-xl">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-white mb-4">
            Sẵn sàng xây dựng gia phả?
          </h2>
          <p className="text-amber-100 max-w-xl mx-auto mb-8">
            Hoàn toàn miễn phí. Không cần thẻ tín dụng. Bắt đầu ngay trong 2 phút.
          </p>
          <Link
            href="/login"
            className="group inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-amber-600 bg-white hover:bg-amber-50 rounded-2xl shadow-lg hover:-translate-y-0.5 transition-all duration-300"
          >
            {tp("startFree")}
            <ArrowRight className="size-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>

      {/* ── PRICING ── */}
      <section className="max-w-6xl mx-auto px-4">
        <PricingTable t={tp} />
      </section>
    </div>
  )
}
