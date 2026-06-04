import Link from "next/link";
import {
  Network, Users, Bell, BarChart2, ArrowRight, Star, Calendar,
  Compass, Image, Map, Bot, Search, Shield, CreditCard, Globe,
  BookOpen, TreePine, Sparkles, Smartphone, Heart, UsersRound,
} from "lucide-react";
import PricingTable from "./PricingTable";
import LunarCalendarBadge from "./LunarCalendarBadge";

interface LandingPageProps {
  t: (key: string) => string;
  tp: (key: string) => string;
}

export default function LandingPage({ t, tp }: LandingPageProps) {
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
      color: "text-blue-700", bg: "bg-blue-50 dark:bg-blue-900/30",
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
  ];

  const STEPS = [
    { step: "1", title: "Đăng ký & Tạo gia tộc", desc: "Tạo tài khoản, đặt tên gia tộc. Mời thành viên qua email hoặc link chia sẻ." },
    { step: "2", title: "Thêm thành viên & Quan hệ", desc: "Nhập thông tin từng người: họ tên, ngày sinh âm/dương lịch, quan hệ gia đình. Upload ảnh, ghi chú." },
    { step: "3", title: "Khám phá & Quản lý", desc: "Xem cây gia phả 4 góc nhìn. Tra cứu tử vi, phong thủy, lịch tốt. Đặt nhắc lịch giỗ, quản lý mộ phần." },
  ];

  const TESTIMONIALS = [
    { name: "Nguyễn Văn A", role: "Trưởng tộc họ Nguyễn", text: "Từ khi dùng Gia Phả OS, việc quản lý 500+ thành viên trong họ tộc trở nên dễ dàng. Tính năng lịch giỗ tự động nhắc nhở rất hữu ích." },
    { name: "Trần Thị B", role: "Nhà nghiên cứu gia phả", text: "Công cụ xem cây gia phả 4 chế độ giúp tôi phân tích quan hệ huyết thống qua 7 thế hệ một cách trực quan." },
    { name: "Lê Văn C", role: "Quản trị viên", text: "Tử Vi và Phong Thủy tích hợp ngay trong gia phả là điểm khác biệt. Bà con trong họ rất thích tính năng này." },
  ];

  return (
    <div className="w-full space-y-24 pb-16">
      {/* ── HERO ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-blue-50 to-slate-50 dark:from-slate-900 dark:to-slate-950 pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_1200px_at_50%_-20%,#dbeafe,transparent)] dark:bg-[radial-gradient(circle_1200px_at_50%_-20%,#1e3a5f33,transparent)] pointer-events-none" />
        <div className="max-w-6xl mx-auto px-4 py-20 sm:py-28 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-blue-100 dark:bg-blue-900/50 rounded-full text-blue-700 dark:text-blue-300 text-sm font-medium mb-8">
            <Sparkles className="size-4" />
            Phiên bản 2.0 — Nhiều tính năng mới
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-serif font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-[1.1] max-w-5xl mx-auto mb-6">
            Gia Phả OS —{" "}
            <span className="text-blue-600 dark:text-blue-400">Phần mềm quản lý</span>
            <br />
            gia tộc toàn diện
          </h1>
          <p className="text-lg sm:text-xl text-slate-500 dark:text-slate-400 max-w-3xl mx-auto leading-relaxed mb-10">
            Quản lý gia phả, cây gia đình, lịch giỗ, tử vi, phong thủy trong một nền tảng duy nhất.
            Hỗ trợ đa ngôn ngữ, AI chatbot, và xuất bản công khai.
          </p>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-white bg-blue-500 hover:bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
            >
              {tp("startFree")}
              <ArrowRight className="size-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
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
            <div key={i} className="flex items-center gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-xl px-4 py-3 border border-slate-100 dark:border-slate-700 shadow-sm">
              <badge.icon className={`size-5 ${badge.color}`} />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{badge.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── LUNAR CALENDAR BADGE ── */}
      <section className="max-w-6xl mx-auto px-4">
        <LunarCalendarBadge />
      </section>

      {/* ── STATS ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-slate-850 rounded-3xl p-8 md:p-12 border border-blue-100 dark:border-slate-700">
          {[
            { number: "15+", label: "Mô-đun tính năng" },
            { number: "4", label: "Chế độ xem gia phả" },
            { number: "100+", label: "Ngôi sao tử vi" },
            { number: "3", label: "Ngôn ngữ hỗ trợ" },
          ].map((stat, i) => (
            <div key={i} className="text-center">
              <div className="text-3xl md:text-4xl font-bold text-blue-600 dark:text-blue-400">{stat.number}</div>
              <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 dark:text-slate-100 mb-4">
            Mọi tính năng trong một nền tảng
          </h2>
          <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
            Từ quản lý nhân khẩu đến tử vi, phong thủy, lịch giỗ — tất cả được tích hợp trong một hệ thống duy nhất.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f, i) => (
            <div
              key={i}
              className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col gap-3 group"
            >
              <div className={`size-11 rounded-xl ${f.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <f.icon className={`size-5 ${f.color}`} />
              </div>
              <h3 className="font-bold text-slate-800 dark:text-slate-200 leading-snug">{f.title}</h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed flex-1">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 dark:text-slate-100 mb-4">
            Bắt đầu chỉ trong 3 bước
          </h2>
          <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
            Thiết lập gia phả của bạn một cách nhanh chóng và dễ dàng.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {STEPS.map((s, i) => (
            <div key={i} className="relative text-center">
              <div className="size-16 mx-auto rounded-2xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center mb-4">
                <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{s.step}</span>
              </div>
              <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200 mb-2">{s.title}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{s.desc}</p>
              {i < STEPS.length - 1 && (
                <div className="hidden md:block absolute top-8 -right-4 text-blue-300 text-2xl">→</div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-10">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 dark:text-slate-100 mb-4">
            Người dùng nói gì
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <div key={i} className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-1 mb-3">
                {[...Array(5)].map((_, j) => (
                  <span key={j} className="text-amber-400 text-sm">★</span>
                ))}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4 italic">
                &ldquo;{t.text}&rdquo;
              </p>
              <div className="font-medium text-slate-800 dark:text-slate-200 text-sm">{t.name}</div>
              <div className="text-xs text-slate-400">{t.role}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── COMMUNITY ── */}
      <section className="bg-blue-50 dark:bg-slate-900/50 py-16 border-y border-blue-100 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 dark:text-slate-100 mb-4">
              Cộng đồng Gia Phả OS
            </h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
              Hàng ngàn gia tộc đang sử dụng Gia Phả OS để gìn giữ và kết nối các thế hệ.
            </p>
          </div>

          {/* Community stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-12">
            {[
              { number: "10,000+", label: "Gia tộc đang sử dụng", icon: UsersRound },
              { number: "500,000+", label: "Thành viên được quản lý", icon: Heart },
              { number: "50,000+", label: "Biểu đồ gia phả đã tạo", icon: TreePine },
              { number: "1,000+", label: "Gia tộc cao cấp", icon: Star },
            ].map((stat, i) => (
              <div key={i} className="text-center bg-white dark:bg-slate-800 rounded-2xl p-6 border border-blue-100 dark:border-slate-700 shadow-sm">
                <div className="size-10 mx-auto rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-3">
                  <stat.icon className="size-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="text-2xl md:text-3xl font-bold text-blue-600 dark:text-blue-400">{stat.number}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Search bar */}
          <div className="max-w-lg mx-auto mb-12">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm kiếm gia tộc công khai..."
                className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all"
                readOnly
              />
            </div>
            <p className="text-xs text-slate-400 text-center mt-2">
              Tính năng đang phát triển — sẽ sớm ra mắt
            </p>
          </div>

          {/* Featured families placeholder */}
          <div className="text-center mb-8">
            <h3 className="text-xl font-serif font-bold text-slate-800 dark:text-slate-200 mb-2">
              Gia tộc tiêu biểu
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="size-12 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white font-bold text-lg">
                    {String.fromCharCode(64 + i)}
                  </div>
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-200">Gia tộc {["Nguyễn", "Trần", "Lê"][i - 1]}</div>
                    <div className="text-xs text-slate-400">{["12 thế hệ", "8 thế hệ", "15 thế hệ"][i - 1]}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Users className="size-4" />
                  <span>{[320, 180, 540][i - 1]} thành viên</span>
                </div>
                <div className="mt-3 flex items-center gap-1 text-amber-400 text-xs">
                  {[...Array(5)].map((_, j) => (<span key={j}>★</span>))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="max-w-4xl mx-auto px-4 text-center">
        <div className="bg-gradient-to-br from-blue-500 to-blue-700 rounded-3xl p-10 md:p-16 shadow-xl">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-white mb-4">
            Sẵn sàng xây dựng gia phả?
          </h2>
          <p className="text-blue-100 max-w-xl mx-auto mb-8">
            Hoàn toàn miễn phí. Không cần thẻ tín dụng. Bắt đầu ngay trong 2 phút.
          </p>
          <Link
            href="/login"
            className="group inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-blue-600 bg-white hover:bg-blue-50 rounded-2xl shadow-lg hover:-translate-y-0.5 transition-all duration-300"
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
  );
}
