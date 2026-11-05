export default function sitemap() {
  return [
    "",
    "/courses",
    "/about",
    "/resources",
    "/contact",
    "/book-demo",
    "/courses/ielts-masterclass",
    "/courses/speak-with-confidence",
    "/courses/ielts-starter",
  ].map((p) => ({
    url: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}${p}`,
    lastModified: new Date(),
  }));
}
