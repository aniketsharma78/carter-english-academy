export default function Loading() {
  return (
    <main
      className="page-section"
      aria-busy="true"
      aria-label="Loading your next chapter"
    >
      <div
        className="skeleton"
        style={{ height: 20, width: 140, marginBottom: 25 }}
      />
      <div
        className="skeleton"
        style={{ height: 65, width: "70%", marginBottom: 40 }}
      />
      <div className="course-grid">
        {[0, 1, 2].map((n) => (
          <div key={n} className="skeleton" style={{ height: 350 }} />
        ))}
      </div>
    </main>
  );
}
