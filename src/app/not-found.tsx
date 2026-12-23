import Link from "next/link"

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-lg flex-col items-start gap-4 p-6">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p>
        Check the address or open the notebook editor. You can find your saved copies in Projects.
      </p>
      <Link
        className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-primary-foreground"
        href="/"
      >
        Open Fold
      </Link>
    </main>
  )
}
