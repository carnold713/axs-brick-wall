import Link from "next/link";

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "1.2rem",
        textAlign: "center",
        padding: "2rem",
      }}
    >
      <p className="eyebrow">The Honor Wall</p>
      <h1 className="display" style={{ fontSize: "1.6rem", margin: 0 }}>
        This plaque isn’t on the wall
      </h1>
      <p style={{ maxWidth: 420, opacity: 0.8 }}>
        The page you’re looking for doesn’t exist — but every name that does is
        in the roster.
      </p>
      <div style={{ display: "flex", gap: "0.8rem" }}>
        <Link href="/" className="btn-bronze">View the wall</Link>
        <Link href="/roster" className="btn-ghost">Open the roster</Link>
      </div>
    </main>
  );
}
