import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between bg-navy-900 p-12 text-white lg:flex">
        <p className="text-xl font-semibold tracking-tight">EIMS</p>
        <div>
          <h1 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">One place for the whole school day.</h1>
          <p className="mt-4 max-w-md text-white/70">Attendance, exams, fees and messages for administrators, teachers, students and parents.</p>
        </div>
        <p className="text-sm text-white/50">Media Hive Solutions</p>
      </section>
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold tracking-tight text-navy-900">Sign in</h2>
          <p className="mb-6 mt-1 text-sm text-muted">Use the institution code you were given.</p>
          <LoginForm next={next} />
          <p className="mt-6 text-xs text-muted">Forgot your password? Ask your institution administrator to reset it. Self-service reset arrives in the next release.</p>
        </div>
      </main>
    </div>
  );
}
