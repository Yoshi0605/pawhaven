import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6 bg-[#FAF8F4]">
      <div className="max-w-md w-full bg-white border border-[#E3E1DA] rounded-2xl p-8 text-center shadow-xs animate-fade-up">
        <h1 className="text-2xl font-semibold text-[#23332C]">Page not found</h1>
        <p className="text-sm text-[#54625B] mt-2">
          We could not find the page you were looking for. It may have been moved or removed.
        </p>
        <Link
          href="/"
          className="inline-block mt-6 px-5 py-2.5 bg-[#3E6F58] hover:bg-[#315946] text-white text-sm font-semibold rounded-lg transition-colors"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
