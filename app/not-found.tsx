import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6 bg-[#f6f3fa]">
      <div className="max-w-md w-full bg-white border border-violet-200 rounded-2xl p-8 text-center shadow-sm animate-fade-up">
        <h1 className="text-2xl font-bold text-zinc-950">Page not found</h1>
        <p className="text-sm text-zinc-700 mt-2">
          We could not find the page you were looking for. It may have been moved or removed.
        </p>
        <Link
          href="/"
          className="inline-block mt-6 px-5 py-2.5 bg-violet-800 hover:bg-violet-900 text-white text-sm font-semibold rounded-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
