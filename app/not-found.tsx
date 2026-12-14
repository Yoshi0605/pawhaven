import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6 bg-stone-50">
      <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-8 text-center">
        <h1 className="text-2xl font-bold text-stone-900">Page not found</h1>
        <p className="text-sm text-stone-600 mt-2">
          We could not find the page you were looking for. It may have been moved or removed.
        </p>
        <Link
          href="/"
          className="inline-block mt-6 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg transition-colors"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
