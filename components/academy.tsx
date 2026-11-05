"use client";
import Link from "next/link";
import { jsonLd } from "@/lib/site-settings";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  GraduationCap,
  Menu,
  MessageCircle,
  Play,
  Star,
  X,
  Globe,
  Headphones,
  Mic,
  PenTool,
  Calendar,
  LayoutDashboard,
  Users,
  Settings,
  LogOut,
  FileText,
  Bell,
  Search,
  Plus,
  Download,
  Sun,
  Moon,
  Send,
  CheckCircle2,
  Lock,
  Volume2,
  BarChart3,
  CreditCard,
  Award,
  Video,
} from "lucide-react";
import { courses, lessons, reviews } from "@/lib/data";
import { Button } from "./ui/button";
const downloadPdf = async (name: string, text: string) =>
  (await import("@/lib/pdf")).downloadPdf(name, text);
import { openRazorpay } from "@/lib/razorpay-client";
import LiveWorkspace from "./live-workspace";
import CertificateVerification from "./certificate-verification";
import LiveCurriculum from "./live-curriculum";
type Course = (typeof courses)[number] & {
  rating?: number;
  internationalPrice?: number;
  pricing?: string;
  installment_count?: number;
  interval?: string;
};
const CourseContext = createContext<Course[]>(courses);
const LiveContext = createContext(false);
const ReviewContext = createContext<typeof reviews>(reviews);
type RecordItem = { id: string; title: string; body?: string; status?: string };
function useLocal<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      if (v) setValue(JSON.parse(v));
    } catch {}
  }, [key]);
  function save(v: T) {
    setValue(v);
    localStorage.setItem(key, JSON.stringify(v));
  }
  return [value, save] as const;
}
const fade = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6 },
};
export default function Academy({
  path,
  live = false,
  initialCourses,
  initialSettings,
  initialReviews,
}: {
  path: string;
  live?: boolean;
  initialCourses?: Course[];
  initialSettings?: Partial<SiteSettings>;
  initialReviews?: typeof reviews;
}) {
  const [menu, setMenu] = useState(false),
    [toast, setToast] = useState("");
  const [localSettings, saveSettings] = useLocal("carter-settings", {
    brand: "Carter English",
    teacher: "Dr. Emily Carter",
    headline: "Your next chapter starts with confidence.",
    whatsapp: "",
    provider: "razorpay",
    ai: false,
    ...initialSettings,
  });
  const settings = live
    ? { ...localSettings, ...initialSettings }
    : localSettings;
  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 4500);
  };
  const portal = path.startsWith("/student") || path.startsWith("/admin");
  return (
    <CourseContext.Provider value={initialCourses || courses}>
      <LiveContext.Provider value={live}>
        <ReviewContext.Provider value={initialReviews ?? reviews}>
          <style>{`:root{--blue:${/^#[0-9a-fA-F]{6}$/.test(settings.color || "") ? settings.color : "#0a5ad4"};--accent:${/^#[0-9a-fA-F]{6}$/.test(settings.accent || "") ? settings.accent : "#1ab8e8"}}`}</style>
          <a className="skip" href="#main">
            Skip to content
          </a>
          {portal ? (
            <Portal
              live={live}
              path={path}
              notify={notify}
              settings={settings}
              saveSettings={saveSettings}
            />
          ) : (
            <>
              <header className="header">
                <Link href="/" className="brand">
                  <span className="brand-mark">
                    {settings.logo ? (
                      <img src={settings.logo} alt="Academy logo" />
                    ) : (
                      <GraduationCap size={23} />
                    )}
                  </span>
                  <span>
                    {settings.brand}
                    <small>ACADEMY</small>
                  </span>
                </Link>
                <nav
                  className={menu ? "nav open" : "nav"}
                  aria-label="Main navigation"
                >
                  <Link className={path === "/" ? "active" : ""} href="/">
                    Home
                  </Link>
                  <Link
                    className={path.startsWith("/courses") ? "active" : ""}
                    href="/courses"
                  >
                    Our courses
                  </Link>
                  <Link href="/about">Meet your coach</Link>
                  <Link href="/resources">Free resources</Link>
                </nav>
                <div className="nav-actions">
                  <Link href="/login" className="login-link">
                    Log in <ArrowUpRight size={15} />
                  </Link>
                  <Link href="/book-demo" className="btn small">
                    Let’s get started <ArrowRight size={15} />
                  </Link>
                  <button
                    className="menu-toggle icon-btn"
                    aria-label="Toggle menu"
                    onClick={() => setMenu(!menu)}
                  >
                    {menu ? <X /> : <Menu />}
                  </button>
                </div>
              </header>
              <main id="main">
                {path === "/" ? (
                  <Home settings={settings} />
                ) : path === "/courses" ? (
                  <CourseList />
                ) : path.startsWith("/courses/") ? (
                  <CourseDetail id={path.split("/")[2]} notify={notify} />
                ) : path === "/book-demo" ? (
                  <Booking notify={notify} />
                ) : path === "/login" ? (
                  <Login notify={notify} />
                ) : path === "/about" ? (
                  <About settings={settings} />
                ) : path === "/resources" ? (
                  <Resources notify={notify} />
                ) : path === "/contact" ? (
                  <Contact notify={notify} />
                ) : path.startsWith("/verify/") ? (
                  <CertificateVerification id={path.split("/")[2] || ""} />
                ) : (
                  <section className="page-section">
                    <h1>That page has moved.</h1>
                    <Link href="/" className="btn">
                      Back home
                    </Link>
                  </section>
                )}
              </main>
              <Footer brand={settings.brand} />
              <a
                className="whatsapp"
                href={
                  settings.whatsapp
                    ? `https://wa.me/${settings.whatsapp.replace(/\D/g, "")}`
                    : "/contact"
                }
                aria-label="Contact the academy"
              >
                <MessageCircle size={23} />
              </a>
            </>
          )}
          {toast && (
            <div role="status" className="toast">
              <CheckCircle2 size={19} />
              {toast}
              <button
                aria-label="Dismiss notification"
                onClick={() => setToast("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
        </ReviewContext.Provider>
      </LiveContext.Provider>
    </CourseContext.Provider>
  );
}
function Home({ settings }: { settings: SiteSettings }) {
  const reviews = useContext(ReviewContext);
  const live = useContext(LiveContext);
  const courses = useContext(CourseContext);
  return (
    <>
      <section className="hero">
        <div className="hero-grid" />
        <motion.div className="hero-copy" {...fade}>
          <div className="eyebrow badge">
            <span className="live-dot" />{" "}
            {settings.heroEyebrow || "BIG DREAMS. BETTER ENGLISH."}
          </div>
          <h1>
            {settings.headline ===
            "Your next chapter starts with confidence." ? (
              <>
                Your next chapter
                <br />
                starts with{" "}
                <span className="serif">
                  confidence
                  <span className="underline" />.
                </span>
              </>
            ) : (
              settings.headline
            )}
          </h1>
          <p>
            {settings.subheadline ? (
              <>{settings.subheadline}</>
            ) : (
              <>
                From your first conversation to your dream IELTS score.
                <br className="desktop" /> Learn with {settings.teacher} — and
                open doors
                <br className="desktop" /> to a world of possibilities.
              </>
            )}
          </p>
          <div className="hero-buttons">
            <Link className="btn" href="/book-demo">
              Book a free demo <ArrowUpRight size={18} />
            </Link>
            <Link className="btn secondary" href="/courses">
              <Play size={15} fill="currentColor" /> Explore courses
            </Link>
          </div>
          <div className="social-proof">
            <div className="avatars">
              {["47", "44", "12", "49"].map((id, i) => (
                <img
                  key={id}
                  src={`https://i.pravatar.cc/80?img=${id}`}
                  alt=""
                  style={{ zIndex: 5 - i }}
                />
              ))}
            </div>
            <div>
              <div className="stars">
                ★★★★★{" "}
                <strong>
                  4.9<span>/5</span>
                </strong>
              </div>
              <small>Trusted by 2,500+ happy learners</small>
            </div>
          </div>
        </motion.div>
        <div className="hero-visual">
          <motion.div
            className="orbit orbit-one"
            animate={{ rotate: 360 }}
            transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
          />
          <div className="orbit orbit-two" />
          <motion.div
            className="photo-arch"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1 }}
          >
            <img
              src={
                settings.teacherPhoto ||
                "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=1000&q=85"
              }
              alt="Illustrative portrait for demo coach Dr. Emily Carter"
            />
            <div className="photo-glow" />
          </motion.div>
          <motion.div
            className="float-card score-card"
            animate={{ y: [0, -9, 0], rotate: [-5, -3, -5] }}
            transition={{ duration: 6, repeat: Infinity }}
          >
            <span className="score-icon">
              <BarChart3 size={24} />
            </span>
            <div>
              <small>YOUR DREAM SCORE</small>
              <strong>
                Band 8.0 <span>↗</span>
              </strong>
              <div className="mini-bars">
                {[30, 45, 37, 65, 54, 80, 96].map((h, i) => (
                  <i key={i} style={{ height: h / 3 }} />
                ))}
              </div>
            </div>
          </motion.div>
          <motion.div
            className="float-card confidence-card"
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 5, repeat: Infinity }}
          >
            <span className="green-icon">
              <Check size={19} />
            </span>
            <div>
              <strong>Confidence unlocked.</strong>
              <small>One lesson at a time.</small>
            </div>
            <span>✦</span>
          </motion.div>
          <div className="teacher-label">
            <span className="label-icon">
              <GraduationCap size={22} />
            </span>
            <div>
              <strong>{settings.teacher}</strong>
              <small>YOUR COACH. YOUR BIGGEST CHEERLEADER.</small>
            </div>
          </div>
          <div className="deco-spark spark-one">✳</div>
          <div className="deco-spark spark-two">✦</div>
          <span className="handnote">
            A little guidance.
            <br />A whole lot of possibility. <span>↗</span>
          </span>
        </div>
      </section>
      <section className="stats-strip">
        <div>
          <strong>
            {(settings.studentsTaught ?? 2500).toLocaleString()}
            <span>+</span>
          </strong>
          <small>Dreams set in motion</small>
        </div>
        <span className="stat-line" />
        <div>
          <strong>
            {settings.successRate ?? 96}
            <span>%</span>
          </strong>
          <small>Achieved their target band</small>
        </div>
        <span className="stat-line" />
        <div>
          <strong>
            {settings.yearsTeaching ?? 12}
            <span> years</span>
          </strong>
          <small>Of making English click</small>
        </div>
        <span className="stat-line" />
        <div className="stat-quote">
          <Globe size={32} />
          <span>
            Different dreams.
            <br />
            <b>One world of possibilities.</b>
          </span>
        </div>
      </section>
      <section className="section courses-section">
        <motion.div {...fade} className="section-heading">
          <div>
            <p className="eyebrow">A COURSE FOR YOUR NEXT CHAPTER</p>
            <h2>
              Big goals. <span className="serif">Small, achievable steps.</span>
            </h2>
          </div>
          <Link className="text-link" href="/courses">
            Explore all courses <ArrowUpRight size={17} />
          </Link>
        </motion.div>
        <div className="course-grid">
          {courses.map((c, i) => (
            <CourseCard key={c.id} course={c} index={i} />
          ))}
        </div>
        <p className="course-footnote">
          <span className="live-dot" /> Not sure where to start?{" "}
          <Link href="/book-demo">
            Let’s find your perfect fit, together. <ArrowRight size={14} />
          </Link>
        </p>
      </section>
      <section className="how-section section">
        <div>
          <p className="eyebrow">LESS OVERWHELM. MORE PROGRESS.</p>
          <h2>
            Your goals are closer
            <br />
            than you <span className="serif">think.</span>
          </h2>
          <p className="muted">
            A clear path, a supportive coach, and a little
            <br />
            practice every day. That’s where change begins.
          </p>
          <Link href="/book-demo" className="text-link">
            Take the first step <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="steps">
          {[
            {
              n: "01",
              title: "Let’s meet",
              text: "Book a free demo. Tell us where you are and where you want to go.",
              icon: <MessageCircle />,
            },
            {
              n: "02",
              title: "Make it your journey",
              text: "Get a course and study plan built around your level, goals, and schedule.",
              icon: <BookOpen />,
            },
            {
              n: "03",
              title: "Watch yourself grow",
              text: "Practice, get personal feedback, and celebrate every small win.",
              icon: <GraduationCap />,
            },
          ].map((s) => (
            <div className="step reveal" key={s.n}>
              <span className="step-icon">{s.icon}</span>
              <div>
                <small>STEP {s.n}</small>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
              <span className="step-number">{s.n}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="section results">
        <div className="section-heading">
          <div>
            <p className="eyebrow">REAL PEOPLE. REMARKABLE NEW CHAPTERS.</p>
            <h2>
              They started with a dream.
              <br />
              <span className="serif">Just like you.</span>
            </h2>
          </div>
          <p className="muted">
            A few stories from our community.
            <br />
            Your story could be next.
          </p>
        </div>
        <div className="review-grid">
          {reviews.map((r) => (
            <article className="review reveal" key={r.name}>
              <div className="review-top">
                <span className="stars">★★★★★</span>
                <span className="band">
                  {live ? "RATING" : "BAND"} <b>{r.score}</b>
                </span>
              </div>
              <p>“{r.text}”</p>
              <div className="review-author">
                <span className="initial-avatar">{r.initials}</span>
                <div>
                  <strong>{r.name}</strong>
                  <small>{r.location}</small>
                </div>
                <CheckCircle2 size={18} />
              </div>
            </article>
          ))}
        </div>
        <p className="fineprint">
          Demo stories and results are illustrative placeholders, not verified
          outcome claims.
        </p>
      </section>
      <section className="section faq-section">
        <div>
          <p className="eyebrow">A LITTLE CLARITY GOES A LONG WAY</p>
          <h2>
            Good questions.
            <br />
            <span className="serif">Honest answers.</span>
          </h2>
          <p className="muted">Still curious about something?</p>
          <Link href="/contact" className="text-link">
            Let’s talk <ArrowUpRight size={17} />
          </Link>
        </div>
        <FAQ />
      </section>
      <section className="final-cta">
        <div className="cta-orb" />
        <p className="eyebrow">YOUR FUTURE IS CALLING</p>
        <h2>
          One conversation could
          <br />
          change <span className="serif">everything.</span>
        </h2>
        <p>Meet your coach. Find your starting point. Take that first step.</p>
        <Link href="/book-demo" className="btn white">
          Book your free demo <ArrowUpRight size={17} />
        </Link>
        <small>No pressure. No commitment. Just possibilities.</small>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Person",
            name: "Dr. Emily Carter",
            jobTitle: "IELTS & Spoken English Coach",
          }),
        }}
      />
    </>
  );
}
function CourseCard({
  course: c,
  index = 0,
}: {
  course: Course;
  index?: number;
}) {
  const live = useContext(LiveContext);
  return (
    <article className="course-card reveal">
      <Link
        href={`/courses/${c.id}`}
        className={`course-art ${c.color}`}
        aria-label={c.title}
      >
        <span className="course-type">
          {c.mode === "Recorded" ? <Play size={12} /> : <Video size={13} />}{" "}
          {c.mode}
        </span>
        <div className="course-art-title">
          {index === 0 ? (
            <>
              Your world.
              <br />
              Your <em>words.</em>
            </>
          ) : index === 1 ? (
            <>
              Less hesitation.
              <br />
              More <em>you.</em>
            </>
          ) : (
            <>
              A small start.
              <br />A big <em>hello.</em>
            </>
          )}
        </div>
        <span className="art-object">
          {index === 0 ? <Globe /> : index === 1 ? <Mic /> : <GraduationCap />}
        </span>
        <span className="art-orbit" />
        <span className="course-tag">
          {index === 0
            ? "MOST LOVED"
            : index === 1
              ? "FIND YOUR VOICE"
              : "START FOR FREE"}{" "}
          <span>↗</span>
        </span>
      </Link>
      <div className="course-body">
        <div className="course-meta">
          <span>{c.category}</span>
          <span>
            <Star size={11} fill="#edb34d" color="#edb34d" /> 4.9{" "}
            <small>({c.students.toLocaleString()})</small>
          </span>
        </div>
        <Link href={`/courses/${c.id}`}>
          <h3>{c.title}</h3>
        </Link>
        <p>{c.subtitle}</p>
        <div className="course-info">
          <span>
            <Clock size={13} />
            {c.duration}
          </span>
          <span>
            <BookOpen size={13} />
            {c.lessons} lessons
          </span>
          <span>{c.level}</span>
        </div>
        <div className="course-price">
          <strong>
            {c.price ? `₹${c.price.toLocaleString("en-IN")}` : "Free"}{" "}
            {c.price > 0 && <del>₹{c.oldPrice.toLocaleString("en-IN")}</del>}
          </strong>
          <Link href={`/courses/${c.id}`} aria-label={`Explore ${c.title}`}>
            <ArrowUpRight size={22} />
          </Link>
        </div>
      </div>
    </article>
  );
}
function FAQ() {
  return (
    <div className="faq">
      {[
        [
          "Do I need to be good at English to join?",
          "Not at all. We start with your current level and build from there. Our beginner courses include Hindi explanations when helpful.",
        ],
        [
          "Can I balance classes with work or college?",
          "Yes. Evening batches, recorded lessons, and a flexible study plan make it easier to learn around your life.",
        ],
        [
          "Will I get personal feedback?",
          "Absolutely. Live courses include individual writing reviews, speaking practice, and progress check-ins with your teacher.",
        ],
        [
          "What happens in the free demo class?",
          "We talk about your goals, try a short learning activity, and recommend a realistic next step. There is no obligation to enrol.",
        ],
        [
          "What is your refund policy?",
          "Contact us within 7 days of purchase and before completing more than 20% of a paid course. Final refund terms are confirmed at checkout.",
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>
            {q}
            <Plus size={18} />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
function Footer({ brand }: { brand: string }) {
  return (
    <footer>
      <div className="footer-main">
        <div>
          <Link href="/" className="brand">
            <span className="brand-mark">
              <GraduationCap />
            </span>
            <span>
              {brand}
              <small>ACADEMY</small>
            </span>
          </Link>
          <p>
            Good English opens doors.
            <br />
            Confidence helps you walk through them.
          </p>
        </div>
        <div>
          <strong>Your next chapter</strong>
          <Link href="/courses">Our courses</Link>
          <Link href="/book-demo">Book a free demo</Link>
          <Link href="/resources">Free resources</Link>
        </div>
        <div>
          <strong>Get to know us</strong>
          <Link href="/about">Meet your coach</Link>
          <Link href="/contact">Get in touch</Link>
          <Link href="/login">Student & teacher login</Link>
        </div>
        <div className="footer-note">
          <Globe size={28} />
          <strong>
            Learn from anywhere.
            <br />
            Go everywhere.
          </strong>
          <small>Online learning. Human connection.</small>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} Carter English Academy. All rights
          reserved.
        </span>
        <span>
          Made for your next chapter. <span className="blue-text">✦</span>
        </span>
      </div>
    </footer>
  );
}
function CourseList() {
  const courses = useContext(CourseContext);
  const [query, setQuery] = useState(""),
    [level, setLevel] = useState("All levels"),
    [mode, setMode] = useState("All formats"),
    [language, setLanguage] = useState("All languages");
  const filtered = courses.filter(
    (c) =>
      c.title.toLowerCase().includes(query.toLowerCase()) &&
      (level === "All levels" || c.level === level) &&
      (mode === "All formats" || c.mode.includes(mode)) &&
      (language === "All languages" || c.language === language),
  );
  return (
    <section className="page-section">
      <p className="eyebrow">LEARNING THAT MEETS YOU WHERE YOU ARE</p>
      <h1>
        Find your <span className="serif">next chapter.</span>
      </h1>
      <p className="muted">
        Expert guidance. A supportive community. A course that fits your goals.
      </p>
      <div className="filter-bar">
        <label className="search-input">
          <Search size={17} />
          <input
            aria-label="Search courses"
            placeholder="Find a course…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Level"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        >
          {["All levels", "Beginner", "Intermediate"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Format"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          {["All formats", "Live", "Recorded"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {["All languages", "English", "English + Hindi"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="course-grid">
        {filtered.map((c) => (
          <CourseCard course={c} index={courses.indexOf(c)} key={c.id} />
        ))}
      </div>
      {!filtered.length && (
        <div className="empty">
          <Search />
          <h3>No courses match just yet.</h3>
          <p>Try another level or learning format.</p>
        </div>
      )}
    </section>
  );
}
function CourseDetail({
  id,
  notify,
}: {
  id: string;
  notify: (s: string) => void;
}) {
  const live = useContext(LiveContext);
  const courses = useContext(CourseContext);
  const c = courses.find((c) => c.id === id);
  const [coupon, setCoupon] = useState(""),
    [discount, setDiscount] = useState(false),
    [preview, setPreview] = useState(false),
    [busy, setBusy] = useState(false),
    [currency, setCurrency] = useState<"INR" | "USD">("INR"),
    [quoted, setQuoted] = useState<number | null>(null);
  if (!c)
    return (
      <section className="page-section">
        <h1>Course not found</h1>
        <Link href="/courses">Browse courses</Link>
      </section>
    );
  async function enrol() {
    setBusy(true);
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: c!.id,
          coupon: live ? coupon || undefined : discount ? coupon : undefined,
          currency,
        }),
      });
      const data = await r.json();
      if (data.url) location.href = data.url;
      else if (data.razorpay) await openRazorpay(data.razorpay, notify);
      else if (data.demo) {
        const ids = JSON.parse(localStorage.getItem("carter-enrolled") || "[]");
        localStorage.setItem(
          "carter-enrolled",
          JSON.stringify([...new Set([...ids, c!.id])]),
        );
        notify(
          "Demo course added to your learning dashboard. No payment was taken.",
        );
        setTimeout(() => (location.href = "/student"), 1400);
      } else notify(data.error || "Please sign in before enrolling.");
    } catch {
      notify("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            "@context": "https://schema.org",
            "@type": "Course",
            name: c.title,
            description: c.description,
            provider: {
              "@type": "Organization",
              name: "Carter English Academy",
            },
            offers: {
              "@type": "Offer",
              price: c.price,
              priceCurrency: "INR",
              availability: "https://schema.org/InStock",
            },
          }),
        }}
      />
      <section className="page-section course-detail">
        <Link href="/courses" className="text-link">
          ← All courses
        </Link>
        <div className="detail-grid">
          <div>
            <p className="eyebrow">
              {c.category} · {c.level}
            </p>
            <h1>{c.title}</h1>
            <p className="lead">{c.description}</p>
            <div className="course-info">
              <span>
                <Clock size={15} />
                {c.duration}
              </span>
              <span>
                <Video size={15} />
                {c.mode}
              </span>
              <span>
                <Star size={15} />
                4.9 learner rating
              </span>
            </div>
            <div className={`detail-art course-art ${c.color}`}>
              <Globe size={125} />
              <span>
                Make room for
                <br />
                <em>what comes next.</em>
              </span>
            </div>
            <h2>Your learning roadmap</h2>
            <p className="muted">
              Practical lessons, meaningful practice, and feedback you can use.
            </p>
            {live ? (
              <LiveCurriculum course={c.id} notify={notify} />
            ) : (
              <>
                {[
                  "Start with a strong foundation",
                  "Build your skills",
                  "Practice with purpose",
                ].map((m, i) => (
                  <details className="curriculum" key={m} open={i === 0}>
                    <summary>
                      <span>
                        0{i + 1} &nbsp; {m}
                      </span>
                      <ChevronDown size={17} />
                    </summary>
                    {lessons.slice(i * 2, i * 2 + 2).map((l, j) => (
                      <button
                        key={l}
                        onClick={() =>
                          i === 0 && j === 0
                            ? setPreview(true)
                            : notify("Enrol to unlock this lesson.")
                        }
                      >
                        <Play size={14} />
                        {l}
                        <small>
                          {i === 0 && j === 0 ? (
                            "FREE PREVIEW"
                          ) : (
                            <Lock size={13} />
                          )}
                        </small>
                      </button>
                    ))}
                  </details>
                ))}
              </>
            )}
            <h2>Your coach, in your corner.</h2>
            <p className="muted">
              Dr. Emily Carter brings 12 years of teaching experience and a PhD
              in Applied Linguistics. Her approach is simple: make progress
              visible, keep feedback personal, and celebrate the effort behind
              every result.
            </p>
            <FAQ />
          </div>
          <aside className="purchase-card">
            <span className="pill">A NEW CHAPTER STARTS HERE</span>
            {Boolean(c.internationalPrice) && (
              <>
                <label htmlFor="course-currency">Payment currency</label>
                <select
                  id="course-currency"
                  value={currency}
                  onChange={(e) => {
                    setCurrency(e.target.value as "INR" | "USD");
                    setQuoted(null);
                  }}
                >
                  <option value="INR">Indian rupees (INR)</option>
                  <option value="USD">US dollars (USD)</option>
                </select>
              </>
            )}
            <h2>
              {c.price
                ? new Intl.NumberFormat(
                    currency === "INR" ? "en-IN" : "en-US",
                    { style: "currency", currency, maximumFractionDigits: 2 },
                  ).format(
                    quoted ??
                      (currency === "USD"
                        ? c.internationalPrice || 0
                        : c.price) * (discount && !live ? 0.9 : 1),
                  )
                : "Free"}
            </h2>
            {c.pricing === "subscription" && (
              <p className="fineprint">
                Renews every {c.interval || "month"}. Manage renewal from your
                billing page.
              </p>
            )}
            {c.pricing === "installments" && (
              <p className="fineprint">
                Split into {c.installment_count || 3} monthly payments. The
                first payment is due at enrolment.
              </p>
            )}
            <p className="muted">
              {c.price
                ? "One payment. A lasting investment in you."
                : "No card needed. Just your curiosity."}
            </p>
            {[
              "All lessons & downloadable study notes",
              "Personal learning roadmap",
              "Progress tracking & practice quizzes",
              "Course completion certificate",
              "Access on mobile, tablet & desktop",
            ].map((s) => (
              <p className="check-line" key={s}>
                <Check size={17} />
                {s}
              </p>
            ))}
            <Button onClick={enrol} disabled={busy}>
              {busy
                ? "Preparing checkout…"
                : c.price
                  ? "Enrol now"
                  : "Start learning free"}
              <ArrowUpRight size={17} />
            </Button>
            <Link className="btn secondary" href="/book-demo">
              Meet your coach first
            </Link>
            {c.price > 0 && (
              <div className="coupon">
                <input
                  aria-label="Coupon code"
                  placeholder="Coupon code (try FIRST10)"
                  value={coupon}
                  onChange={(e) => {
                    setCoupon(e.target.value);
                    setQuoted(null);
                  }}
                />
                <button
                  onClick={async () => {
                    if (live) {
                      try {
                        const r = await fetch("/api/price", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            courseId: c.id,
                            coupon,
                            currency,
                          }),
                        });
                        const d = await r.json();
                        if (!r.ok) throw Error(d.error);
                        setQuoted(d.amount);
                        notify(
                          "Coupon applied. Your final price is shown above.",
                        );
                      } catch (e) {
                        notify(
                          e instanceof Error
                            ? e.message
                            : "Could not check this coupon.",
                        );
                      }
                      return;
                    }
                    setDiscount(coupon.toUpperCase() === "FIRST10");
                    notify(
                      coupon.toUpperCase() === "FIRST10"
                        ? "Demo discount applied. Live discounts require server validation."
                        : "This coupon is not valid.",
                    );
                  }}
                >
                  Apply
                </button>
              </div>
            )}
            <small className="fineprint">
              {live
                ? "Payments are processed securely by the selected provider. Course access starts after payment verification."
                : "Demo checkout does not charge money. Live payments require configured credentials."}
            </small>
          </aside>
        </div>
      </section>
      {preview && (
        <div className="modal-backdrop">
          <div className="modal">
            <button
              aria-label="Close preview"
              className="modal-close"
              onClick={() => setPreview(false)}
            >
              <X />
            </button>
            <p className="eyebrow">FREE LESSON PREVIEW</p>
            <h2>Your IELTS roadmap</h2>
            <p>
              Start by choosing a target band and a realistic exam date. Set
              aside 30 minutes daily: 10 minutes of listening, 10 of reading,
              and 10 of speaking or writing.
            </p>
            <div className="lesson-note">
              <b>Your first exercise</b>
              <p>
                Record a 60-second introduction. Talk about your hometown, your
                work or studies, and one goal for this year. Listen back and
                write down one thing you did well.
              </p>
            </div>
            <Link className="btn" href="/student/learn">
              Explore the demo classroom <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
function Booking({ notify }: { notify: (s: string) => void }) {
  const live = useContext(LiveContext);
  const [slots, setSlots] = useState<{ starts_at: string }[]>([]);
  useEffect(() => {
    if (live)
      fetch("/api/slots")
        .then((r) => r.json())
        .then((d) => setSlots(d.slots || []))
        .catch(() =>
          notify("Could not load availability. Please contact the academy."),
        );
  }, [live]);
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  const [day, setDay] = useState(0),
    [time, setTime] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  const demoDates = Array.from({ length: 5 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return d;
  });
  const dates = live
    ? [...new Set(slots.map((s) => dayKey(new Date(s.starts_at))))].map(
        (d) => new Date(`${d}T12:00:00+05:30`),
      )
    : demoDates;
  const times = live
    ? slots
        .filter(
          (s) =>
            dates[day] && dayKey(new Date(s.starts_at)) === dayKey(dates[day]),
        )
        .map((s) =>
          new Date(s.starts_at).toLocaleTimeString("en-US", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          }),
        )
    : ["10:00 AM", "12:00 PM", "4:00 PM", "6:00 PM"];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!time) return notify("Choose a time for your conversation.");
    setBusy(true);
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await fetch("/api/demo-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, date: dayKey(dates[day]), time }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      setDone(true);
      notify(
        data.demo
          ? "Demo booking saved in this browser. Email is not configured."
          : "Your booking is confirmed.",
      );
      if (data.demo) {
        const bookings = JSON.parse(
          localStorage.getItem("carter-bookings") || "[]",
        );
        localStorage.setItem(
          "carter-bookings",
          JSON.stringify([
            ...bookings,
            {
              ...fields,
              title: `${fields.name} · ${time}`,
              id: crypto.randomUUID(),
              date: dates[day].toISOString(),
            },
          ]),
        );
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page-section booking-page">
      <div>
        <p className="eyebrow">NO PRESSURE. JUST POSSIBILITIES.</p>
        <h1>
          Let’s talk about
          <br />
          <span className="serif">your next chapter.</span>
        </h1>
        <p className="lead">
          A free 20-minute conversation with Dr. Carter.
          <br />
          Find your starting point and leave with a plan.
        </p>
        {[
          "A friendly check-in on your English level",
          "Advice tailored to your goals",
          "A chance to ask all your questions",
        ].map((t) => (
          <p key={t} className="check-line">
            <CheckCircle2 size={18} />
            {t}
          </p>
        ))}
        <div className="coach-mini">
          <img
            src="https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=120&q=80"
            alt="Illustrative coach portrait"
          />
          <div>
            <strong>Dr. Emily Carter</strong>
            <small>Your coach. Your biggest cheerleader.</small>
          </div>
        </div>
      </div>
      <div className="form-card">
        {done ? (
          <div className="success">
            <CheckCircle2 size={48} />
            <h2>You’ve taken the first step.</h2>
            <p>
              Your demo selection:{" "}
              {dates[day].toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
              })}{" "}
              at {time} IST.
            </p>
            <p className="fineprint">
              {live
                ? "Your slot is reserved. Your teacher will share the meeting details."
                : "In local demo mode, this request is stored only in this browser; no real appointment or email is sent."}
            </p>
            <Link href="/resources" className="btn">
              Explore free resources <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h2>Choose a little time for you.</h2>
            <label>
              Pick a day <span>All times in India Standard Time</span>
            </label>
            <div className="date-picker">
              {live && !dates.length && (
                <p className="fineprint">
                  No available slots yet. Please contact us to arrange a time.
                </p>
              )}
              {dates.map((d, i) => (
                <button
                  type="button"
                  className={day === i ? "selected" : ""}
                  key={i}
                  onClick={() => {
                    setDay(i);
                    setTime("");
                  }}
                >
                  <small>
                    {d.toLocaleDateString("en-US", { weekday: "short" })}
                  </small>
                  <strong>{d.getDate()}</strong>
                  <small>
                    {d.toLocaleDateString("en-US", { month: "short" })}
                  </small>
                </button>
              ))}
            </div>
            <div className="time-picker">
              {times.map((t) => (
                <button
                  type="button"
                  className={time === t ? "selected" : ""}
                  onClick={() => setTime(t)}
                  key={t}
                >
                  {t}
                </button>
              ))}
            </div>
            <label htmlFor="name">Your name</label>
            <input
              id="name"
              name="name"
              autoComplete="name"
              required
              placeholder="What should we call you?"
            />
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              autoComplete="email"
              required
              type="email"
              placeholder="you@example.com"
            />
            <label htmlFor="phone">Phone / WhatsApp</label>
            <input
              id="phone"
              name="phone"
              autoComplete="tel"
              required
              type="tel"
              minLength={7}
              placeholder="Include your country code"
            />
            <Button disabled={busy}>
              {busy ? "Saving…" : "Book my free demo"}
              <ArrowUpRight size={17} />
            </Button>
            <small className="fineprint">
              We’ll only use these details to help with your learning enquiry.
            </small>
          </form>
        )}
      </div>
    </section>
  );
}
function Login({ notify }: { notify: (s: string) => void }) {
  const live = useContext(LiveContext);
  const [role, setRole] = useState("student"),
    [signUp, setSignUp] = useState(false),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await fetch(signUp ? "/api/signup" : "/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (d.redirect) location.href = d.redirect;
      else {
        notify(d.message);
        setSignUp(false);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page-section login-page">
      <div className="form-card">
        <p className="eyebrow">GOOD TO SEE YOU AGAIN</p>
        <h1>
          Your next step
          <br />
          <span className="serif">is waiting.</span>
        </h1>
        <div className="tabs">
          <button
            className={role === "student" ? "selected" : ""}
            onClick={() => setRole("student")}
          >
            Student
          </button>
          <button
            className={role === "admin" ? "selected" : ""}
            onClick={() => setRole("admin")}
          >
            Teacher
          </button>
        </div>
        <form onSubmit={submit}>
          {signUp && (
            <>
              <label htmlFor="full-name">Full name</label>
              <input
                id="full-name"
                name="full_name"
                required
                autoComplete="name"
              />
            </>
          )}
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            type="email"
            name="email"
            required
            defaultValue=""
            placeholder="you@example.com"
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            name="password"
            required
            minLength={8}
            placeholder="Your secure password"
          />
          <Button disabled={busy}>
            {busy ? "Signing in…" : "Sign in securely"}
            <ArrowRight size={17} />
          </Button>
        </form>
        <button
          className="text-link"
          style={{ marginTop: 18, display: "block" }}
          onClick={async () => {
            const email = prompt("Enter the email address on your account:");
            if (!email) return;
            try {
              const r = await fetch("/api/account", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "reset", email }),
              });
              const d = await r.json();
              notify(d.message || d.error);
            } catch {
              notify("Could not request a password reset.");
            }
          }}
        >
          Forgot your password?
        </button>
        <button
          className="text-link"
          style={{ marginTop: 20 }}
          onClick={() => setSignUp(!signUp)}
        >
          {signUp
            ? "Already learning with us? Sign in"
            : "New here? Create a student account"}
        </button>
        {!live && (
          <div className="demo-panel">
            <strong>Just exploring?</strong>
            <p>Try the local demo. Changes stay in this browser.</p>
            <Link
              className="btn secondary"
              href={role === "admin" ? "/admin" : "/student"}
            >
              Explore {role === "admin" ? "teacher" : "student"} demo{" "}
              <ArrowUpRight size={15} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
function About({ settings }: { settings: SiteSettings }) {
  return (
    <section className="page-section about-page">
      <div className="about-photo">
        <img
          src={
            settings.teacherPhoto ||
            "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=900&q=85"
          }
          alt="Illustrative portrait for Dr. Emily Carter"
        />
        <span>YOUR COACH. YOUR BIGGEST CHEERLEADER.</span>
      </div>
      <div>
        <p className="eyebrow">HI, I’M DR. EMILY CARTER</p>
        <h1>
          I believe a little
          <br />
          confidence can
          <br />
          change <span className="serif">everything.</span>
        </h1>
        <p className="lead">
          {settings.about || (
            <>
              English is more than a test score. It’s the conversation you
              finally join, the opportunity you apply for, the place you begin
              to feel at home.
            </>
          )}
        </p>
        <p>
          For 12 years, I’ve helped learners turn “I can’t” into “let me try.”
          My lessons combine the science of language learning with something
          just as important: a teacher who listens.
        </p>
        <p>
          We’ll work on the details that matter — the structure of your essay,
          the rhythm of your speech, the way you approach a difficult question.
          And we’ll celebrate progress along the way.
        </p>
        <div className="qualifications">
          {[
            "PhD · Applied Linguistics",
            "CELTA certified",
            "12 years of teaching",
          ].map((q) => (
            <span key={q}>
              <Award size={18} />
              {q}
            </span>
          ))}
        </div>
        <p className="fineprint">
          Teacher identity, qualifications, imagery, and outcomes are editable
          demo placeholders.
        </p>
        <Link href="/book-demo" className="btn">
          Let’s meet <ArrowUpRight size={17} />
        </Link>
      </div>
    </section>
  );
}
const resources = [
  {
    title: "The 14-day IELTS study plan",
    kind: "Study guide",
    text: "A realistic daily routine covering all four skills without burning out.",
  },
  {
    title: "25 phrases for better conversations",
    kind: "Speaking toolkit",
    text: "Natural ways to share an opinion, ask for clarification, and keep a conversation going.",
  },
  {
    title: "Writing Task 2: your essay checklist",
    kind: "Writing checklist",
    text: "Plan, write, and review an argument with a checklist you can use every time.",
  },
];
function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
function Resources({ notify }: { notify: (s: string) => void }) {
  const live = useContext(LiveContext);
  const [item, setItem] = useState<number | null>(null);
  return (
    <section className="page-section">
      <p className="eyebrow">SMALL RESOURCES. REAL PROGRESS.</p>
      <h1>
        A little help for
        <br />
        <span className="serif">your learning journey.</span>
      </h1>
      <p className="lead">
        Thoughtful guides to help you practice with purpose. On the house.
      </p>
      <div className="resource-grid">
        {resources.map((r, i) => (
          <article key={r.title} className="resource-card">
            <div className={`resource-art ${["blue", "peach", "mint"][i]}`}>
              <FileText size={55} />
              <span>
                THE CONFIDENCE
                <br />
                COLLECTION / 0{i + 1}
              </span>
            </div>
            <p className="eyebrow">{r.kind}</p>
            <h3>{r.title}</h3>
            <p>{r.text}</p>
            <button className="text-link" onClick={() => setItem(i)}>
              Get the free guide <Download size={16} />
            </button>
          </article>
        ))}
      </div>
      <h2>From the learning journal</h2>
      <div className="article-grid">
        {[
          [
            "Why 20 minutes a day beats a weekend marathon",
            "Consistency helps you notice patterns. Choose one small skill each day, repeat a familiar exercise, and record what improves. A weekly review makes your progress visible.",
          ],
          [
            "Stop translating. Start connecting.",
            "Learn useful chunks of language together. Instead of memorising “opinion”, practice “The way I see it…” and finish the sentence with something you actually believe.",
          ],
        ].map(([t, b]) => (
          <details className="article" key={t}>
            <summary>
              <h3>{t}</h3>
              <ArrowUpRight size={19} />
            </summary>
            <p>{b}</p>
          </details>
        ))}
      </div>
      {item !== null && (
        <div className="modal-backdrop">
          <div className="modal">
            <button
              className="modal-close"
              aria-label="Close"
              onClick={() => setItem(null)}
            >
              <X />
            </button>
            <p className="eyebrow">YOUR NEXT SMALL STEP</p>
            <h2>{resources[item].title}</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const email = new FormData(e.currentTarget).get("email");
                const response = await fetch("/api/leads", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    email,
                    resource: resources[item].title,
                  }),
                });
                if (!response.ok) {
                  notify("Could not save your request. Please try again.");
                  return;
                }
                const leads = JSON.parse(
                  localStorage.getItem("carter-leads") || "[]",
                );
                localStorage.setItem(
                  "carter-leads",
                  JSON.stringify([
                    ...leads,
                    { email, resource: resources[item].title },
                  ]),
                );
                downloadPdf(
                  "carter-learning-guide.pdf",
                  `${resources[item].title}\nCarter English Academy\n\n${resources[item].text}\n\nDay 1–3: Set a goal. Read a short article and note five phrases.\nDay 4–7: Record a 60-second response daily. Listen and improve one sentence.\nDay 8–10: Outline one argument, then write 250 words.\nDay 11–14: Complete timed practice, review your mistakes, and plan your next fortnight.\n\nConversation phrases: The way I see it… / Could you tell me more? / Let me think about that.\n\nWriting checklist: clear position, topic sentences, evidence, logical links, final proofreading.`,
                );
                notify(
                  live
                    ? "Your guide is ready. Thank you for learning with us."
                    : "Your guide is ready. Email saved locally in demo mode.",
                );
                setItem(null);
              }}
            >
              <label htmlFor="resource-email">Your email</label>
              <input
                id="resource-email"
                name="email"
                type="email"
                required
                placeholder="you@example.com"
              />
              <Button>
                Download my free guide <Download size={17} />
              </Button>
              <p className="fineprint">
                {live
                  ? "Your guide downloads as a PDF. Your email is saved with your resource request."
                  : "Your guide downloads as a PDF. In this demo, your email is saved only in this browser."}
              </p>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
function Contact({ notify }: { notify: (s: string) => void }) {
  return (
    <section className="page-section booking-page">
      <div>
        <p className="eyebrow">LET’S START A CONVERSATION</p>
        <h1>
          We’re here for
          <br />
          <span className="serif">your questions.</span>
        </h1>
        <p className="lead">
          Courses, schedules, or just where to begin.
          <br />
          Tell us what’s on your mind.
        </p>
        <p>
          <Clock size={18} /> Monday–Saturday · 9 AM–7 PM IST
        </p>
        <p className="muted">We aim to reply within one working day.</p>
      </div>
      <form
        className="form-card"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const r = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.fromEntries(new FormData(form))),
          });
          const d = await r.json();
          if (r.ok) {
            if (d.demo) {
              const msgs = JSON.parse(
                localStorage.getItem("carter-messages") || "[]",
              );
              localStorage.setItem(
                "carter-messages",
                JSON.stringify([
                  ...msgs,
                  Object.fromEntries(new FormData(form)),
                ]),
              );
            }
            notify(
              d.demo
                ? "Message saved locally. Email delivery is not configured."
                : "Message sent. We’ll be in touch.",
            );
            form.reset();
          } else notify(d.error);
        }}
      >
        <h2>A good place to begin.</h2>
        <label htmlFor="contact-name">Name</label>
        <input id="contact-name" name="name" required />
        <label htmlFor="contact-email">Email</label>
        <input id="contact-email" name="email" type="email" required />
        <label htmlFor="message">How can we help?</label>
        <textarea id="message" name="message" required rows={5} />
        <Button>
          Send message <Send size={16} />
        </Button>
      </form>
    </section>
  );
}
type SiteSettings = {
  brand: string;
  teacher: string;
  headline: string;
  whatsapp: string;
  provider: string;
  ai: boolean;
  subheadline?: string;
  about?: string;
  qualifications?: string;
  teacherPhoto?: string;
  logo?: string;
  color?: string;
  accent?: string;
  studentsTaught?: number;
  successRate?: number;
  yearsTeaching?: number;
  rating?: number;
  heroEyebrow?: string;
  finalHeadline?: string;
  finalDescription?: string;
};
function Portal({
  path,
  notify,
  settings,
  saveSettings,
  live = false,
}: {
  live?: boolean;
  path: string;
  notify: (s: string) => void;
  settings: SiteSettings;
  saveSettings: (s: SiteSettings) => void;
}) {
  const admin = path.startsWith("/admin"),
    base = admin ? "/admin" : "/student",
    tab = path.slice(base.length).replace(/^\//, "") || "overview";
  const [dark, setDark] = useLocal("carter-dark", false),
    [mobile, setMobile] = useState(false);
  const links = admin
    ? ([
        ["overview", "Overview", LayoutDashboard],
        ["courses", "Course builder", BookOpen],
        ["classes", "Batches & classes", Video],
        ["students", "Students", Users],
        ["assignments", "Assignments & tests", PenTool],
        ["doubts", "Doubts inbox", MessageCircle],
        ["announcements", "Announcements", Bell],
        ["bookings", "Demo bookings", Calendar],
        ["payments", "Payments", CreditCard],
        ["reviews", "Reviews", Star],
        ["settings", "Site settings", Settings],
      ] as const)
    : ([
        ["overview", "My dashboard", LayoutDashboard],
        ["learn", "My learning", BookOpen],
        ["classes", "Live classes", Video],
        ["materials", "Notes & materials", FileText],
        ["assignments", "Assignments", PenTool],
        ["quiz", "Practice tests", BarChart3],
        ["doubts", "Ask a doubt", MessageCircle],
        ["certificates", "Certificates", Award],
        ["payments", "Payments", CreditCard],
        ["profile", "My profile", Settings],
      ] as const);
  return (
    <div className={`portal ${dark ? "dark" : ""}`}>
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <Link href="/" className="brand">
          <span className="brand-mark">
            <GraduationCap />
          </span>
          <span>
            {settings.brand}
            <small>ACADEMY</small>
          </span>
        </Link>
        <div className="workspace-label">
          {admin ? "TEACHER WORKSPACE" : "YOUR LEARNING SPACE"}
        </div>
        <nav aria-label="Portal navigation">
          {links.map(([id, label, Icon]) => (
            <Link
              onClick={() => setMobile(false)}
              key={id}
              className={tab === id ? "selected" : ""}
              href={id === "overview" ? base : `${base}/${id}`}
            >
              <Icon size={18} />
              {label}
              {id === "doubts" && admin && <span className="nav-count">2</span>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="support-card">
            <span>✦</span>
            <strong>
              {admin
                ? "You’re making a difference."
                : "Small steps. Big possibilities."}
            </strong>
            <p>
              {admin
                ? "Every lesson opens a door."
                : "Keep showing up for yourself."}
            </p>
          </div>
          <Link href="/">
            <LogOut size={17} /> Back to website
          </Link>
        </div>
      </aside>
      <div className="portal-body">
        <header className="portal-header">
          <button
            className="icon-btn portal-menu"
            aria-label="Open navigation"
            onClick={() => setMobile(!mobile)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            {admin ? "Workspace" : "My learning"} <ChevronRight size={13} />{" "}
            <strong>
              {links.find((l) => l[0] === tab)?.[1] || "Overview"}
            </strong>
          </div>
          <div className="portal-header-right">
            <span className="demo-label">
              {live ? "LIVE WORKSPACE" : "LOCAL DEMO"}
            </span>
            <button
              className="icon-btn"
              aria-label="Toggle dark mode"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="icon-btn notification"
              aria-label="View announcements"
              onClick={() =>
                (location.href = `${base}/${admin ? "announcements" : "overview"}#announcements`)
              }
            >
              <Bell size={19} />
              <i />
            </button>
            <span className="user-avatar">{admin ? "EC" : "AJ"}</span>
          </div>
        </header>
        <main id="main" className="portal-main">
          {live ? (
            <LiveWorkspace admin={admin} tab={tab} notify={notify} />
          ) : admin ? (
            <Admin
              tab={tab}
              notify={notify}
              settings={settings}
              saveSettings={saveSettings}
            />
          ) : (
            <Student tab={tab} notify={notify} />
          )}
        </main>
        <nav className="mobile-bottom" aria-label="Mobile portal navigation">
          {links.slice(0, 4).map(([id, label, Icon]) => (
            <Link
              className={tab === id ? "selected" : ""}
              href={id === "overview" ? base : `${base}/${id}`}
              key={id}
            >
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
function PageTitle({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="portal-title">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}
function Student({
  tab,
  notify,
}: {
  tab: string;
  notify: (s: string) => void;
}) {
  const [completed, saveCompleted] = useLocal<number[]>("carter-completed", []),
    [enrolled] = useLocal<string[]>("carter-enrolled", ["ielts-masterclass"]),
    [doubts, saveDoubts] = useLocal<RecordItem[]>("carter-doubts", []),
    [profile, saveProfile] = useLocal("carter-profile", {
      name: "Alex Johnson",
      email: "student@example.com",
      emailAlerts: true,
      whatsappAlerts: false,
    });
  const [lesson, setLesson] = useLocal("carter-last-lesson", 0),
    [answer, setAnswer] = useState(""),
    [quizDone, setQuizDone] = useState(false),
    [assignment, saveAssignment] = useLocal("carter-assignment", ""),
    [search, setSearch] = useState(""),
    [courseFilter, setCourseFilter] = useState("All courses");
  if (tab === "overview")
    return (
      <>
        <PageTitle
          eyebrow="A LITTLE PROGRESS, EVERY DAY"
          title={`Welcome back, ${profile.name.split(" ")[0]} ☀`}
          description="Your next chapter is taking shape. Let’s keep the momentum going."
        >
          <Link className="btn small" href="/student/learn">
            Continue learning <ArrowRight size={16} />
          </Link>
        </PageTitle>
        <div className="portal-stat-grid">
          {[
            ["Learning streak", "7 days", "Keep your momentum going."],
            [
              "Lessons completed",
              `${completed.length} / 48`,
              "Every lesson is a step forward.",
            ],
            [
              "Your next milestone",
              "Band 7.0",
              "You’re building something good.",
            ],
          ].map(([l, v, s], i) => (
            <div className="metric" key={l}>
              <span className={`metric-icon tone-${i}`}>
                {i === 0 ? (
                  <span>✦</span>
                ) : i === 1 ? (
                  <BookOpen size={21} />
                ) : (
                  <Award size={21} />
                )}
              </span>
              <small>{l}</small>
              <strong>{v}</strong>
              <p>{s}</p>
            </div>
          ))}
        </div>
        <div className="student-grid">
          <div>
            <section className="panel continue-panel">
              <div>
                <p className="eyebrow">PICK UP WHERE YOU LEFT OFF</p>
                <h2>
                  Make your words
                  <br />
                  <span className="serif">work for you.</span>
                </h2>
                <p>IELTS Academic Masterclass</p>
                <div className="progress">
                  <i
                    style={{
                      width: `${Math.max(5, (completed.length / 6) * 100)}%`,
                    }}
                  />
                </div>
                <small>{completed.length} of 6 demo lessons complete</small>
                <Link className="btn small" href="/student/learn">
                  Continue lesson <Play size={14} />
                </Link>
              </div>
              <div className="continue-art">
                <Globe size={100} />
                <span>
                  YOUR WORLD.
                  <br />
                  YOUR WORDS.
                </span>
              </div>
            </section>
            <section className="panel" id="announcements">
              <div className="panel-title">
                <h3>A note from your coach</h3>
                <Bell size={17} />
              </div>
              <div className="announcement">
                <span className="user-avatar">EC</span>
                <div>
                  <strong>Small practice, real progress</strong>
                  <p>
                    Before our next session, record yourself describing a place
                    you love. Focus on clear sentences, not perfect grammar.
                    You’ve got this!
                  </p>
                  <small>Dr. Emily Carter · Course announcement</small>
                </div>
              </div>
            </section>
            <section className="panel">
              <div className="panel-title">
                <h3>Your learning journey</h3>
                <Link href="/student/learn" className="text-link">
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              {courses
                .filter((c) => enrolled.includes(c.id))
                .map((c) => (
                  <Link
                    className="learning-row"
                    href="/student/learn"
                    key={c.id}
                  >
                    <span className={`mini-course ${c.color}`}>
                      <BookOpen size={23} />
                    </span>
                    <div>
                      <strong>{c.title}</strong>
                      <small>
                        {c.duration} · {c.lessons} lessons
                      </small>
                    </div>
                    <ChevronRight size={19} />
                  </Link>
                ))}
            </section>
          </div>
          <div>
            <section className="panel">
              <div className="panel-title">
                <h3>Coming up next</h3>
                <Calendar size={17} />
              </div>
              <div className="class-date">
                <span>
                  05<small>NOV</small>
                </span>
                <div>
                  <b>Speaking circle</b>
                  <small>Thursday · 6:00 PM IST</small>
                </div>
              </div>
              <p className="muted">
                Describe a memorable journey. Practice follow-up questions with
                your group.
              </p>
              <span className="pill">
                Demo schedule · Not a live appointment
              </span>
              <Link className="btn secondary small" href="/student/classes">
                View class calendar <ArrowRight size={14} />
              </Link>
            </section>
            <section className="panel">
              <div className="panel-title">
                <h3>Your to-do list</h3>
                <PenTool size={17} />
              </div>
              <Link className="todo" href="/student/assignments">
                <span className="todo-circle" />
                <div>
                  <strong>Writing Task 2 practice</strong>
                  <small>250-word essay · Ready when you are</small>
                </div>
                <ChevronRight size={15} />
              </Link>
              <Link className="todo" href="/student/quiz">
                <span className="todo-circle" />
                <div>
                  <strong>IELTS essentials quiz</strong>
                  <small>5-minute confidence check</small>
                </div>
                <ChevronRight size={15} />
              </Link>
            </section>
            <div className="quote-panel">
              “Progress is a collection
              <br />
              of small beginnings.”<small>MAKE TODAY ONE OF THEM. ✦</small>
            </div>
          </div>
        </div>
      </>
    );
  if (tab === "learn")
    return (
      <>
        <PageTitle
          title="Your classroom, your pace."
          description="A focused space to learn, practice, and grow."
        />
        <div className="player-grid">
          <section className="panel player-panel">
            <div
              className="video-demo"
              onContextMenu={(e) => e.preventDefault()}
            >
              <span className="video-watermark">
                {profile.email} · DEMO LESSON
              </span>
              <span className="video-icon">
                <Play size={40} />
              </span>
              <h2>{lessons[lesson]}</h2>
              <p>Text-based demo lesson</p>
              <small>
                Protected video playback requires a configured Bunny or Mux
                library.
              </small>
            </div>
            <div className="lesson-toolbar">
              <span>
                <Clock size={15} /> 12 min lesson
              </span>
              <select
                aria-label="Playback speed"
                onChange={() =>
                  notify(
                    "Playback speeds apply when a video provider is configured.",
                  )
                }
              >
                <option>1× speed</option>
                <option>1.25× speed</option>
                <option>1.5× speed</option>
                <option>2× speed</option>
              </select>
              <button
                className="text-link"
                onClick={() =>
                  notify(
                    "Video captions will appear when a captioned source is configured.",
                  )
                }
              >
                <Volume2 size={17} /> Captions
              </button>
            </div>
            <h2>{lessons[lesson]}</h2>
            <p>
              Today’s focus:{" "}
              {
                [
                  "set a realistic goal and understand your starting point",
                  "notice what examiners look for: task response, coherence, vocabulary, and grammar",
                  "look for meaning before individual words; identify the main idea of each paragraph",
                  "write a clear position and support each point with a relevant example",
                  "pause naturally and explain ideas with a beginning, middle, and end",
                  "predict the type of answer before the recording begins",
                ][lesson]
              }
              .
            </p>
            <div className="lesson-note">
              <strong>Your practice task</strong>
              <p>
                Set a timer for five minutes. Write three sentences using
                today’s skill, read them aloud, then improve one detail. Save
                your work in the assignment section for your coach to review.
              </p>
            </div>
            <div className="lesson-actions">
              <button
                className="btn secondary small"
                onClick={() =>
                  downloadPdf(
                    "lesson-notes.pdf",
                    `${lessons[lesson]}\n\nPractice a little every day. Set your goal, complete a focused exercise, and reflect on one thing that improved.`,
                  )
                }
              >
                <Download size={16} /> Lesson notes
              </button>
              <Button
                className="small"
                onClick={() => {
                  saveCompleted([...new Set([...completed, lesson])]);
                  notify("Lesson complete. Well done!");
                  if (lesson < 5) setLesson(lesson + 1);
                }}
              >
                <Check size={16} />
                {completed.includes(lesson)
                  ? "Completed · Next lesson"
                  : "Mark complete & continue"}
              </Button>
            </div>
            <details className="curriculum">
              <summary>
                Lesson Q&A <MessageCircle size={17} />
              </summary>
              <p>
                Ask your question in the doubts area. Include the lesson title
                so your coach can help.
              </p>
              <Link href="/student/doubts" className="text-link">
                Ask Dr. Carter <ArrowRight size={14} />
              </Link>
            </details>
          </section>
          <aside className="panel lesson-sidebar">
            <p className="eyebrow">IELTS MASTERCLASS</p>
            <h3>Your course roadmap</h3>
            <div className="progress">
              <i style={{ width: `${(completed.length / 6) * 100}%` }} />
            </div>
            <small>{completed.length} / 6 demo lessons completed</small>
            {lessons.map((l, i) => (
              <button
                className={lesson === i ? "selected" : ""}
                key={l}
                onClick={() => {
                  setLesson(i); /* persisted by setLesson */
                }}
              >
                <span>
                  {completed.includes(i) ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    <Play size={17} />
                  )}
                </span>
                <div>
                  <small>LESSON 0{i + 1}</small>
                  {l}
                </div>
              </button>
            ))}
          </aside>
        </div>
      </>
    );
  if (tab === "classes")
    return (
      <>
        <PageTitle
          title="Make time for real connection."
          description="Your upcoming group sessions, all in one place."
        />
        <ClassCalendar notify={notify} />
      </>
    );
  if (tab === "materials")
    return (
      <>
        <PageTitle
          title="A little knowledge, within reach."
          description="Your study notes, practice sheets, and useful resources."
        />
        <div className="filter-bar">
          <label className="search-input">
            <Search size={17} />
            <input
              placeholder="Search your materials…"
              aria-label="Search materials"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
          >
            <option>All courses</option>
            {courses.map((c) => (
              <option key={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
        <div className="resource-grid">
          {resources
            .filter((r) => r.title.toLowerCase().includes(search.toLowerCase()))
            .filter(
              () =>
                courseFilter === "All courses" ||
                courseFilter === courses[0].title,
            )
            .map((r) => (
              <article className="panel" key={r.title}>
                <FileText className="blue-text" size={32} />
                <h3>{r.title}</h3>
                <p className="muted">{r.text}</p>
                <span className="pill">IELTS Academic Masterclass</span>
                <button
                  className="btn secondary small"
                  onClick={() =>
                    downloadPdf(
                      "study-notes.pdf",
                      `${r.title}\n\n${r.text}\n\nPractice: choose one useful phrase, use it in three different sentences, then record yourself saying them aloud.`,
                    )
                  }
                >
                  <Download size={15} />
                  Download notes
                </button>
              </article>
            ))}
        </div>
      </>
    );
  if (tab === "assignments")
    return (
      <>
        <PageTitle
          title="Put your learning into words."
          description="Thoughtful practice is where confidence takes root."
        />
        <div className="panel narrow-panel">
          <span className="pill">WRITING TASK 2 · PRACTICE</span>
          <h2>Should schools teach practical life skills?</h2>
          <p>
            Some people believe schools should focus on academic subjects.
            Others think practical skills, such as managing money and
            communicating well, are equally important. Discuss both views and
            give your opinion.
          </p>
          <p className="muted">
            Write at least 250 words. Plan for 5 minutes, write for 30, and
            review for 5.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              saveAssignment(String(data.get("answer")));
              notify(
                "Assignment saved locally for demo review. No file was uploaded.",
              );
            }}
          >
            <label htmlFor="essay">Your response</label>
            <textarea
              id="essay"
              name="answer"
              required
              rows={10}
              defaultValue={assignment}
              placeholder="Start with a clear introduction…"
            />
            <label htmlFor="assignment-file">
              Optional attachment (demo selection only)
            </label>
            <input
              id="assignment-file"
              type="file"
              accept=".pdf,.doc,.docx,.txt"
            />
            <Button>
              Save assignment <Send size={16} />
            </Button>
          </form>
          {assignment && (
            <p className="check-line">
              <CheckCircle2 size={17} /> Saved · Awaiting teacher feedback in
              demo
            </p>
          )}
        </div>
      </>
    );
  if (tab === "quiz")
    return (
      <>
        <PageTitle
          title="A small check. A clearer picture."
          description="Practice without pressure. Learn from every answer."
        />
        <div className="panel narrow-panel">
          <span className="pill">IELTS ESSENTIALS · PRACTICE QUIZ</span>
          <h2>How many skills does the IELTS exam test?</h2>
          <p className="muted">Choose one answer.</p>
          {["Two", "Three", "Four", "Five"].map((a) => (
            <label
              className={`quiz-option ${answer === a ? "selected" : ""}`}
              key={a}
            >
              <input
                name="quiz"
                type="radio"
                checked={answer === a}
                onChange={() => {
                  setAnswer(a);
                  setQuizDone(false);
                }}
              />
              {a}
            </label>
          ))}
          <Button
            disabled={!answer}
            onClick={() => {
              setQuizDone(true);
              localStorage.setItem(
                "carter-quiz",
                JSON.stringify({
                  answer,
                  score: answer === "Four" ? 100 : 0,
                  date: new Date().toISOString(),
                }),
              );
            }}
          >
            Check my answer <ArrowRight size={16} />
          </Button>
          {quizDone && (
            <div className="lesson-note" role="status">
              <h3>
                {answer === "Four"
                  ? "Exactly right!"
                  : "A useful thing to remember."}
              </h3>
              <p>
                IELTS assesses four skills: Listening, Reading, Writing, and
                Speaking. Each receives a band score; their average determines
                your overall band.
              </p>
              <strong>Your score: {answer === "Four" ? "100" : "0"}%</strong>
            </div>
          )}
        </div>
      </>
    );
  if (tab === "doubts")
    return (
      <>
        <PageTitle
          title="Good questions lead to growth."
          description="Ask freely. Your coach is here to help."
        />
        <div className="two-col">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              saveDoubts([
                ...doubts,
                {
                  id: crypto.randomUUID(),
                  title: String(f.get("title")),
                  body: String(f.get("body")),
                  status: "open",
                },
              ]);
              e.currentTarget.reset();
              notify("Your question is saved in the local demo inbox.");
            }}
          >
            <h3>What’s on your mind?</h3>
            <label htmlFor="doubt-title">A short title</label>
            <input
              id="doubt-title"
              name="title"
              required
              placeholder="e.g. Linking ideas in Task 2"
            />
            <label htmlFor="doubt-body">Your question</label>
            <textarea
              id="doubt-body"
              name="body"
              required
              rows={5}
              placeholder="Share the details so your coach can help…"
            />
            <Button>
              Ask a doubt <Send size={15} />
            </Button>
          </form>
          <div>
            {doubts.length ? (
              doubts.map((d) => (
                <article className="panel" key={d.id}>
                  <span className="pill">{d.status}</span>
                  <h3>{d.title}</h3>
                  <p>{d.body}</p>
                  {d.status === "resolved" && (
                    <div className="lesson-note">
                      Coach’s reply: {localStorage.getItem(`reply-${d.id}`)}
                    </div>
                  )}
                </article>
              ))
            ) : (
              <div className="empty panel">
                <MessageCircle size={32} />
                <h3>Room for every question.</h3>
                <p>Your conversations with your coach will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </>
    );
  if (tab === "certificates")
    return (
      <>
        <PageTitle
          title="A milestone worth celebrating."
          description="Your effort, recognised."
        />
        <div className="panel certificate">
          <Award size={50} />
          <p className="eyebrow">CARTER ENGLISH ACADEMY</p>
          <h2>
            {completed.length === 6
              ? "Certificate of Completion"
              : "Your certificate is taking shape."}
          </h2>
          <p>
            {completed.length === 6
              ? `${profile.name} has completed the IELTS demo learning roadmap.`
              : `Complete all 6 demo lessons to unlock your sample completion certificate. ${completed.length} of 6 complete.`}
          </p>
          <Button
            disabled={completed.length < 6}
            onClick={() => window.print()}
          >
            <Download size={16} />
            Print / Save sample PDF
          </Button>
          <p className="fineprint">
            Sample certificate · Not an accredited qualification
          </p>
        </div>
      </>
    );
  if (tab === "payments")
    return (
      <>
        <PageTitle
          title="Your investment in yourself."
          description="Payment history and invoices in one place."
        />
        <div className="panel">
          <div className="empty">
            <CreditCard size={34} />
            <h3>No live transactions yet.</h3>
            <p>
              Demo enrolments are free to explore. Your verified payments and
              downloadable invoices will appear here.
            </p>
            <Link href="/courses" className="btn small">
              Explore courses <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </>
    );
  return (
    <>
      <PageTitle
        title="Make yourself at home."
        description="Your profile and notification preferences."
      />
      <form
        className="panel narrow-panel"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          saveProfile({
            name: String(f.get("name")),
            email: String(f.get("email")),
            emailAlerts: f.has("emailAlerts"),
            whatsappAlerts: f.has("whatsappAlerts"),
          });
          notify("Profile preferences saved in this browser.");
        }}
      >
        <label htmlFor="profile-name">Full name</label>
        <input
          id="profile-name"
          name="name"
          defaultValue={profile.name}
          required
        />
        <label htmlFor="profile-email">Email</label>
        <input
          id="profile-email"
          name="email"
          type="email"
          defaultValue={profile.email}
          required
        />
        <h3>Keep me in the loop</h3>
        <label className="checkbox">
          <input
            type="checkbox"
            name="emailAlerts"
            defaultChecked={profile.emailAlerts}
          />{" "}
          Email reminders
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            name="whatsappAlerts"
            defaultChecked={profile.whatsappAlerts}
          />{" "}
          WhatsApp reminders
        </label>
        <Button>
          Save preferences <Check size={16} />
        </Button>
        <p className="fineprint">
          Demo preferences are local. Account email and password changes require
          connected Supabase Auth.
        </p>
      </form>
    </>
  );
}
function ClassCalendar({ notify }: { notify: (s: string) => void }) {
  const [offset, setOffset] = useState(0),
    [view, setView] = useState("Month");
  const d = new Date();
  d.setMonth(d.getMonth() + offset);
  const year = d.getFullYear(),
    month = d.getMonth(),
    days = new Date(year, month + 1, 0).getDate(),
    start = new Date(year, month, 1).getDay();
  function calendarDownload() {
    const next = new Date();
    next.setDate(next.getDate() + 1);
    next.setHours(18, 0, 0, 0);
    const stamp = next
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
    const end = new Date(next.getTime() + 3600000)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
    const url = URL.createObjectURL(
      new Blob(
        [
          `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Carter//Academy//EN\r\nBEGIN:VEVENT\r\nUID:demo-${stamp}@carter.local\r\nDTSTAMP:${stamp}\r\nDTSTART:${stamp}\r\nDTEND:${end}\r\nSUMMARY:Demo speaking practice (illustrative)\r\nEND:VEVENT\r\nEND:VCALENDAR`,
        ],
        { type: "text/calendar" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "practice-session.ics";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="two-col calendar-layout">
      <div className="panel">
        <div className="panel-title">
          <h3>
            {d.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </h3>
          <div className="calendar-controls">
            <button
              aria-label="Previous month"
              onClick={() => setOffset(offset - 1)}
            >
              ‹
            </button>
            <button onClick={() => setOffset(0)}>Today</button>
            <button
              aria-label="Next month"
              onClick={() => setOffset(offset + 1)}
            >
              ›
            </button>
            <select
              aria-label="Calendar view"
              value={view}
              onChange={(e) => setView(e.target.value)}
            >
              <option>Month</option>
              <option>Week</option>
            </select>
          </div>
        </div>
        <div className="calendar-grid">
          {["S", "M", "T", "W", "T", "F", "S"].map((v, i) => (
            <b key={i}>{v}</b>
          ))}
          {Array.from({ length: start }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: days }, (_, i) => i + 1)
            .filter((n) => view === "Month" || n <= 7)
            .map((n) => (
              <button
                key={n}
                className={n % 7 === 2 || n % 7 === 4 ? "has-class" : ""}
                onClick={() =>
                  notify(
                    n % 7 === 2 || n % 7 === 4
                      ? "Demo speaking practice · 6:00 PM IST. No live link configured."
                      : "No classes scheduled for this day.",
                  )
                }
              >
                {n}
                {(n % 7 === 2 || n % 7 === 4) && <i />}
              </button>
            ))}
        </div>
      </div>
      <section className="panel">
        <span className="pill">DEMO SCHEDULE</span>
        <h3>Speaking circle</h3>
        <p>
          Small group. Big encouragement. Practice describing an experience and
          responding to follow-up questions.
        </p>
        <p className="muted">Tuesday & Thursday · 6:00–7:00 PM IST</p>
        <button className="btn small" disabled>
          <Lock size={15} /> Join opens before class
        </button>
        <button className="text-link calendar-add" onClick={calendarDownload}>
          <Calendar size={16} />
          Add sample session to calendar
        </button>
        <p className="fineprint">
          Real sessions need a teacher-configured date and Zoom / Meet link.
          Recordings appear after your teacher attaches them.
        </p>
      </section>
    </div>
  );
}
function Admin({
  tab,
  notify,
  settings,
  saveSettings,
}: {
  tab: string;
  notify: (s: string) => void;
  settings: SiteSettings;
  saveSettings: (s: SiteSettings) => void;
}) {
  const [submittedEssay] = useLocal("carter-assignment", "");
  const [items, saveItems] = useLocal<RecordItem[]>(`carter-admin-${tab}`, []),
    [doubts, saveDoubts] = useLocal<RecordItem[]>("carter-doubts", []),
    [bookings] = useLocal<RecordItem[]>("carter-bookings", []),
    [search, setSearch] = useState(""),
    [adding, setAdding] = useState(false),
    [builder, setBuilder] = useState<string | null>(null),
    [builderLessons, saveBuilderLessons] = useLocal<RecordItem[]>(
      "carter-builder",
      lessons.map((l, i) => ({ id: String(i), title: l })),
    ),
    [reply, setReply] = useState("");
  if (tab === "overview")
    return (
      <>
        <PageTitle
          eyebrow="YOUR WORK, MAKING A DIFFERENCE"
          title="A good day to open doors, Emily."
          description="Here’s a snapshot of your academy. All figures below are demo data."
        >
          <Link href="/admin/courses" className="btn small">
            <Plus size={16} /> Create a course
          </Link>
        </PageTitle>
        <div className="admin-stat-grid">
          {[
            ["Revenue this month", "₹1,84,950", "↗ 18.6% from last month"],
            ["Active students", "248", "↗ 24 new learners"],
            [
              "Demo bookings",
              String(bookings.length + 12),
              "4 conversations this week",
            ],
            ["Course completion", "78%", "↗ 8% from last month"],
          ].map(([l, v, s], i) => (
            <div className="metric" key={l}>
              <span className={`metric-icon tone-${i}`}>
                {i === 0 ? (
                  <CreditCard size={20} />
                ) : i === 1 ? (
                  <Users size={20} />
                ) : i === 2 ? (
                  <Calendar size={20} />
                ) : (
                  <Award size={20} />
                )}
              </span>
              <small>{l}</small>
              <strong>{v}</strong>
              <p className="positive">{s}</p>
            </div>
          ))}
        </div>
        <div className="admin-overview-grid">
          <section className="panel">
            <div className="panel-title">
              <div>
                <h3>A little growth, every week</h3>
                <p className="muted">Revenue overview · Illustrative data</p>
              </div>
              <select
                aria-label="Revenue period"
                onChange={(e) =>
                  notify(
                    `${e.target.value} selected. Chart is illustrative demo data.`,
                  )
                }
              >
                <option>This month</option>
                <option>Last month</option>
              </select>
            </div>
            <div className="chart">
              <div className="chart-labels">
                <span>₹60k</span>
                <span>₹40k</span>
                <span>₹20k</span>
                <span>₹0</span>
              </div>
              <div className="chart-bars">
                {[35, 48, 41, 62, 53, 72, 86, 66, 77, 91, 83, 98].map(
                  (h, i) => (
                    <div key={i}>
                      <motion.i
                        initial={{ height: 0 }}
                        animate={{ height: `${h}%` }}
                        transition={{ delay: i * 0.04, duration: 0.7 }}
                      />
                      <small>{i % 3 === 0 ? `Week ${i / 3 + 1}` : ""}</small>
                    </div>
                  ),
                )}
              </div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-title">
              <h3>Needs a little attention</h3>
              <span className="pill">TODAY</span>
            </div>
            {[
              ["2", "Doubts waiting for a reply", "doubts"],
              ["6", "Assignments ready to review", "assignments"],
              [
                String(bookings.length + 3),
                "Demo conversations to confirm",
                "bookings",
              ],
            ].map(([n, t, href]) => (
              <Link className="attention-row" href={`/admin/${href}`} key={t}>
                <span>{n}</span>
                <strong>{t}</strong>
                <ChevronRight size={17} />
              </Link>
            ))}
            <div className="coach-tip">
              <span>✦</span>
              <p>
                A personal reply can turn a stuck moment into a breakthrough.
              </p>
            </div>
          </section>
        </div>
        <div className="two-col">
          <section className="panel">
            <div className="panel-title">
              <h3>Your courses at a glance</h3>
              <Link href="/admin/courses" className="text-link">
                Manage <ArrowRight size={14} />
              </Link>
            </div>
            {courses.map((c, i) => (
              <div className="learning-row" key={c.id}>
                <span className={`mini-course ${c.color}`}>
                  <BookOpen size={20} />
                </span>
                <div>
                  <strong>{c.title}</strong>
                  <small>{[128, 84, 36][i]} active learners</small>
                </div>
                <span className="pill">Published</span>
              </div>
            ))}
          </section>
          <section className="panel">
            <div className="panel-title">
              <h3>Up next in your classroom</h3>
              <Calendar size={17} />
            </div>
            <div className="class-date">
              <span>
                05<small>NOV</small>
              </span>
              <div>
                <strong>IELTS speaking circle</strong>
                <small>Evening achievers · 6:00 PM IST</small>
              </div>
            </div>
            <p className="muted">24 learners · 60 minutes · Live online</p>
            <Link href="/admin/classes" className="btn secondary small">
              Manage sessions <ArrowRight size={15} />
            </Link>
          </section>
        </div>
      </>
    );
  if (tab === "settings")
    return (
      <>
        <PageTitle
          title="Make this academy yours."
          description="Edit your demo brand and preferences. Changes reflect across the public site in this browser."
        />
        <form
          className="panel narrow-panel"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            saveSettings({
              brand: String(f.get("brand")),
              teacher: String(f.get("teacher")),
              headline: String(f.get("headline")),
              whatsapp: String(f.get("whatsapp")),
              provider: String(f.get("provider")),
              ai: f.has("ai"),
            });
            notify("Site settings saved locally.");
          }}
        >
          {[
            ["brand", "Academy name", settings.brand],
            ["teacher", "Teacher name", settings.teacher],
            ["headline", "Hero headline", settings.headline],
            [
              "whatsapp",
              "WhatsApp number (with country code)",
              settings.whatsapp,
            ],
          ].map(([name, label, value]) => (
            <div key={name}>
              <label htmlFor={name}>{label}</label>
              <input
                id={name}
                name={name}
                defaultValue={value}
                required={name !== "whatsapp"}
              />
            </div>
          ))}
          <label htmlFor="provider">Preferred payment provider</label>
          <select
            id="provider"
            name="provider"
            defaultValue={settings.provider}
          >
            <option value="razorpay">Razorpay · India</option>
            <option value="stripe">Stripe · International</option>
          </select>
          <label className="checkbox">
            <input name="ai" type="checkbox" defaultChecked={settings.ai} />{" "}
            Show AI assistant preference (RAG integration not connected)
          </label>
          <p className="fineprint">
            Payment secrets belong in server environment variables. The demo
            provider preference does not enable live billing.
          </p>
          <Button>
            Save site settings <Check size={16} />
          </Button>
        </form>
      </>
    );
  if (tab === "courses")
    return (
      <>
        <PageTitle
          title="Create the next lightbulb moment."
          description="Organise your courses, modules, and lessons."
        >
          <Button className="small" onClick={() => setAdding(true)}>
            <Plus size={16} />
            New course
          </Button>
        </PageTitle>
        {!builder ? (
          <div className="course-grid">
            {[
              ...courses,
              ...items.map((x) => ({
                ...courses[2],
                id: x.id,
                title: x.title,
              })),
            ].map((c, i) => (
              <article className="panel admin-course" key={c.id}>
                <div className={`mini-course ${c.color}`}>
                  <BookOpen size={30} />
                </div>
                <span className="pill">
                  {i < 3 ? "Published · demo" : "Draft"}
                </span>
                <h3>{c.title}</h3>
                <p className="muted">
                  {c.lessons} lessons · {c.duration}
                </p>
                <button
                  className="btn secondary small"
                  onClick={() => setBuilder(c.title)}
                >
                  Open course builder <ArrowRight size={15} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="panel">
            <button className="text-link" onClick={() => setBuilder(null)}>
              ← All courses
            </button>
            <h2>{builder}</h2>
            <p className="muted">
              Drag lessons to reorder, or use the arrow controls.
            </p>
            {builderLessons.map((l, i) => (
              <div
                className="builder-row"
                key={l.id}
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData("text/plain", String(i))
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = Number(e.dataTransfer.getData("text/plain"));
                  const a = [...builderLessons];
                  const [m] = a.splice(from, 1);
                  a.splice(i, 0, m);
                  saveBuilderLessons(a);
                }}
              >
                <span>⠿</span>
                <span className="pill">{String(i + 1).padStart(2, "0")}</span>
                <strong>{l.title}</strong>
                <select
                  aria-label={`Lesson type for ${l.title}`}
                  defaultValue={l.status || "Video"}
                  onChange={(e) =>
                    saveBuilderLessons(
                      builderLessons.map((x) =>
                        x.id === l.id ? { ...x, status: e.target.value } : x,
                      ),
                    )
                  }
                >
                  {[
                    "Video",
                    "PDF / Notes",
                    "Text",
                    "Quiz",
                    "Assignment",
                    "Live session",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <button
                  aria-label={`Move ${l.title} up`}
                  disabled={i === 0}
                  onClick={() => {
                    const a = [...builderLessons];
                    [a[i - 1], a[i]] = [a[i], a[i - 1]];
                    saveBuilderLessons(a);
                  }}
                >
                  ↑
                </button>
                <button
                  aria-label={`Delete ${l.title}`}
                  onClick={() =>
                    saveBuilderLessons(
                      builderLessons.filter((x) => x.id !== l.id),
                    )
                  }
                >
                  <X size={15} />
                </button>
              </div>
            ))}
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                saveBuilderLessons([
                  ...builderLessons,
                  { id: crypto.randomUUID(), title: String(f.get("title")) },
                ]);
                e.currentTarget.reset();
              }}
            >
              <input
                name="title"
                aria-label="New lesson title"
                placeholder="New lesson title"
                required
              />
              <Button className="small">
                <Plus size={15} />
                Add lesson
              </Button>
            </form>
            <p className="fineprint">
              This demo builder stores lesson metadata locally. Uploads, drip
              rules, and production publishing require connected storage and
              admin API endpoints.
            </p>
          </div>
        )}
        {adding && (
          <CreateModal
            title="Create a course"
            onClose={() => setAdding(false)}
            onSave={(title, body) => {
              saveItems([...items, { id: crypto.randomUUID(), title, body }]);
              setAdding(false);
              notify("Draft course saved locally.");
            }}
          />
        )}
      </>
    );
  if (tab === "doubts")
    return (
      <>
        <PageTitle
          title="Turn questions into breakthroughs."
          description="A thoughtful reply makes all the difference."
        />
        {doubts.length ? (
          doubts.map((d) => (
            <article className="panel" key={d.id}>
              <span className="pill">{d.status}</span>
              <h3>{d.title}</h3>
              <p>{d.body}</p>
              <form
                className="inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  localStorage.setItem(`reply-${d.id}`, reply);
                  saveDoubts(
                    doubts.map((x) =>
                      x.id === d.id ? { ...x, status: "resolved" } : x,
                    ),
                  );
                  notify("Reply saved. Doubt marked resolved.");
                }}
              >
                <input
                  aria-label="Reply to student"
                  required
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Help your student take the next step…"
                />
                <Button className="small">
                  Reply & resolve <Send size={15} />
                </Button>
              </form>
            </article>
          ))
        ) : (
          <div className="panel empty">
            <MessageCircle size={36} />
            <h3>A clear inbox. A good feeling.</h3>
            <p>Questions submitted in the student demo appear here.</p>
            <Link href="/student/doubts" className="text-link">
              Try asking a question <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </>
    );
  if (tab === "payments")
    return (
      <>
        <PageTitle
          title="A clear view of your business."
          description="Verified transactions, refunds, and instalments will appear here."
        />
        <div className="panel empty">
          <CreditCard size={36} />
          <h3>No live payments connected.</h3>
          <p>
            Add payment credentials to your server environment before accepting
            payments. This demo never fabricates successful transactions.
          </p>
          <Link href="/admin/settings" className="btn secondary small">
            Payment settings <ArrowRight size={15} />
          </Link>
        </div>
      </>
    );
  if (tab === "students")
    return (
      <>
        <PageTitle
          title="People, not just progress bars."
          description="A snapshot of your demo learning community."
        >
          <button
            className="btn secondary small"
            onClick={() =>
              downloadText(
                "students.csv",
                "Name,Email,Course,Progress\nAlex Johnson,student@example.com,IELTS Academic Masterclass,25\nAditi Verma,aditi@example.com,Speak with Confidence,60",
              )
            }
          >
            <Download size={16} />
            Export CSV
          </button>
        </PageTitle>
        <div className="panel">
          <label className="search-input">
            <Search size={17} />
            <input
              aria-label="Search students"
              placeholder="Search students…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course</th>
                  <th>Progress</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    "Alex Johnson",
                    "student@example.com",
                    "IELTS Academic Masterclass",
                    "25",
                  ],
                  [
                    "Aditi Verma",
                    "aditi@example.com",
                    "Speak with Confidence",
                    "60",
                  ],
                  [
                    "Rohan Patel",
                    "rohan@example.com",
                    "IELTS Starter Kit",
                    "88",
                  ],
                ]
                  .filter((s) =>
                    s.join(" ").toLowerCase().includes(search.toLowerCase()),
                  )
                  .map(([n, e, c, p]) => (
                    <tr key={e}>
                      <td>
                        <strong>{n}</strong>
                        <small>{e}</small>
                      </td>
                      <td>{c}</td>
                      <td>
                        <div className="progress">
                          <i style={{ width: `${p}%` }} />
                        </div>
                        {p}%
                      </td>
                      <td>
                        <span className="pill">Active · demo</span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  if (tab === "classes")
    return (
      <>
        <PageTitle
          title="A place to learn, together."
          description="Plan your live sessions and keep your batches connected."
        />
        <ClassCalendar notify={notify} />
        <GenericManager
          title="Live sessions"
          items={items}
          saveItems={saveItems}
          notify={notify}
        />
      </>
    );
  if (tab === "bookings")
    return (
      <>
        <PageTitle
          title="Every conversation is a beginning."
          description="Meet your future learners. Demo requests are stored in this browser."
        />
        {bookings.length ? (
          bookings.map((b) => (
            <article className="panel" key={b.id}>
              <h3>{b.title}</h3>
              <span className="pill">New enquiry</span>
              <p>Confirm availability with your learner before scheduling.</p>
            </article>
          ))
        ) : (
          <div className="panel empty">
            <Calendar size={38} />
            <h3>Your next conversation is on its way.</h3>
            <p>Bookings submitted through the demo form appear here.</p>
            <Link href="/book-demo" className="text-link">
              Try the booking flow <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </>
    );
  if (tab === "assignments")
    return (
      <>
        <PageTitle
          title="Feedback that moves people forward."
          description="Review student practice and recognise their effort."
        />
        <div className="panel narrow-panel">
          <h3>Writing Task 2 · Alex Johnson</h3>
          <p>
            {submittedEssay ||
              "No submission yet. Try submitting an essay in the student portal."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              localStorage.setItem(
                "carter-feedback",
                JSON.stringify(
                  Object.fromEntries(new FormData(e.currentTarget)),
                ),
              );
              notify("Grade and feedback saved locally.");
            }}
          >
            <label htmlFor="grade">Grade (0–100)</label>
            <input
              id="grade"
              name="grade"
              type="number"
              min={0}
              max={100}
              required
            />
            <label htmlFor="feedback">Your feedback</label>
            <textarea
              id="feedback"
              name="feedback"
              required
              placeholder="Celebrate one strength and suggest one next step."
              rows={4}
            />
            <Button>
              Save feedback <Check size={15} />
            </Button>
          </form>
        </div>
      </>
    );
  if (tab === "reviews")
    return (
      <>
        <PageTitle
          title="Let your learners tell the story."
          description="Review and approve testimonials before publishing."
        />
        {reviews.map((r) => (
          <article className="panel" key={r.name}>
            <span className="stars">★★★★★</span>
            <h3>{r.name}</h3>
            <p>{r.text}</p>
            <button
              className="btn secondary small"
              onClick={(e) => {
                e.currentTarget.textContent = "Approved in demo";
                notify("Review approved locally.");
              }}
            >
              <Check size={15} />
              Approve testimonial
            </button>
          </article>
        ))}
      </>
    );
  return (
    <>
      <PageTitle
        title="A thoughtful note goes a long way."
        description="Share updates, encouragement, and important reminders."
      />
      <GenericManager
        title="Announcements"
        items={items}
        saveItems={saveItems}
        notify={notify}
      />
    </>
  );
}
function GenericManager({
  title,
  items,
  saveItems,
  notify,
}: {
  title: string;
  items: RecordItem[];
  saveItems: (a: RecordItem[]) => void;
  notify: (s: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="panel">
        <div className="panel-title">
          <h3>{title}</h3>
          <Button className="small" onClick={() => setOpen(true)}>
            <Plus size={15} />
            Create
          </Button>
        </div>
        {items.length ? (
          items.map((item) => (
            <article className="managed-item" key={item.id}>
              <div>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
              <button
                aria-label={`Delete ${item.title}`}
                className="icon-btn"
                onClick={() => saveItems(items.filter((x) => x.id !== item.id))}
              >
                <X size={17} />
              </button>
            </article>
          ))
        ) : (
          <div className="empty">
            <Bell size={30} />
            <h3>A fresh page, ready for you.</h3>
            <p>Create your first update to get started.</p>
          </div>
        )}
      </div>
      {open && (
        <CreateModal
          title={`New ${title.toLowerCase()}`}
          onClose={() => setOpen(false)}
          onSave={(title, body) => {
            saveItems([...items, { id: crypto.randomUUID(), title, body }]);
            setOpen(false);
            notify("Saved in the local demo. No notifications were sent.");
          }}
        />
      )}
    </>
  );
}
function CreateModal({
  title,
  onClose,
  onSave,
}: {
  title: string;
  onClose: () => void;
  onSave: (title: string, body: string) => void;
}) {
  return (
    <div
      className="modal-backdrop"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <button
          className="modal-close"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X />
        </button>
        <h2>{title}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            onSave(String(f.get("title")), String(f.get("body")));
          }}
        >
          <label htmlFor="new-title">Title</label>
          <input autoFocus id="new-title" name="title" required />
          <label htmlFor="new-body">Description</label>
          <textarea id="new-body" name="body" rows={4} />
          <Button>
            Save draft <Check size={16} />
          </Button>
        </form>
      </div>
    </div>
  );
}
