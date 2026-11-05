import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Academy from "@/components/academy";
import { configured, supabase, service, publicClient } from "@/lib/supabase";
import { publicSettings } from "@/lib/site-settings";
import { courses } from "@/lib/data";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const path = "/" + (slug || []).join("/");
  if (path.startsWith("/admin") || path.startsWith("/student"))
    return { title: "Your workspace", robots: { index: false, follow: false } };
  let title = "Carter English Academy",
    description = "IELTS and spoken English coaching for your next chapter.";
  if (configured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { data } = await service()
      .from("settings")
      .select("value")
      .eq("id", "site")
      .single();
    if (data?.value) {
      title = String(data.value.seoTitle || data.value.brand || title);
      description = String(data.value.seoDescription || description);
    }
  }
  if (slug?.[0] === "courses" && slug[1]) {
    const c = configured()
      ? (
          await (
            await supabase()
          )
            .from("courses")
            .select("title,description")
            .eq("id", slug[1])
            .eq("published", true)
            .single()
        ).data
      : courses.find((c) => c.id === slug[1]);
    if (c) {
      title = c.title;
      description = c.description;
    }
  }
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, type: "website" },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  const path = "/" + (slug || []).join("/");
  const allowed = [
    "/",
    "/courses",
    "/about",
    "/resources",
    "/book-demo",
    "/contact",
    "/login",
    "/student",
    "/admin",
  ];
  const portalTabs = [
    "overview",
    "learn",
    "classes",
    "materials",
    "assignments",
    "quiz",
    "doubts",
    "certificates",
    "payments",
    "profile",
    "courses",
    "students",
    "announcements",
    "bookings",
    "reviews",
    "settings",
  ];
  if (
    !allowed.includes(path) &&
    !(
      slug?.length === 2 &&
      (slug[0] === "courses" ||
        slug[0] === "verify" ||
        (["student", "admin"].includes(slug[0]) &&
          portalTabs.includes(slug[1])))
    )
  )
    notFound();
  const live = configured();
  if (!live)
    return <Academy path={"/" + (slug || []).join("/")} live={false} />;
  const sb = publicClient();
  const { data, error } = await sb
    .from("courses")
    .select("*")
    .eq("published", true);
  // A local .env file may outlive Docker being stopped. Keep the walkthrough
  // usable in that case, while still failing loudly for a hosted deployment
  // whose schema has not been applied.
  const localDatabase =
    process.env.NODE_ENV !== "production" &&
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(
      process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    );
  if (error && localDatabase)
    return <Academy path={path} live={false} />;
  if (error)
    throw Error(
      "Apply the academy database migrations before enabling live mode.",
    );
  const {data:stats}=await sb.rpc('public_course_stats');
  const published = (data || []).map((c, i) => ({
    ...courses[i % courses.length],
    ...c,
    ...c.metadata,
    id: c.id,
    title: c.title,
    description: c.description || "",
    price: c.price,
    subtitle: c.metadata?.subtitle || c.description || "",
    oldPrice: c.metadata?.oldPrice || c.price,
    lessons:stats?.find((s:any)=>s.course_id===c.id)?.lessons||0,
    students:stats?.find((s:any)=>s.course_id===c.id)?.students||0,
    rating:stats?.find((s:any)=>s.course_id===c.id)?.rating||0,
  }));
  let initialSettings = {};
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { data: settings } = await service()
      .from("settings")
      .select("value")
      .eq("id", "site")
      .single();
    if (settings?.value) {
      const v = settings.value;
      initialSettings = {
        ...publicSettings(v),
        brand: v.brand || "Carter English",
        teacher: v.teacher || "Dr. Emily Carter",
        headline: v.headline || "Your next chapter starts with confidence.",
        whatsapp: v.whatsapp || "",
        provider: v.paymentProvider || "razorpay",
        ai: Boolean(v.ai),
      };
    }
  }
  const { data: approved } = await sb
    .from("reviews")
    .select("name,body,rating")
    .eq("approved", true)
    .limit(6);
  const initialReviews = (approved || []).map((r) => ({
    name: r.name || "Learner",
    location: "Course learner",
    score: r.rating ? `${r.rating}/5` : "",
    text: r.body || "",
    initials: String(r.name || "L")
      .split(" ")
      .map((x: string) => x[0])
      .join("")
      .slice(0, 2),
  }));
  return (
    <Academy
      path={"/" + (slug || []).join("/")}
      live
      initialCourses={published}
      initialSettings={initialSettings}
      initialReviews={initialReviews}
    />
  );
}
