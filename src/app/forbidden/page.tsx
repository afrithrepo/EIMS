import Link from "next/link";
import { ErrorState } from "@/components/ui/card";

export default function Forbidden() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md">
        <ErrorState title="You don't have access to this page" body="Your role doesn't include this area. Go back to your dashboard." action={<Link href="/" className="text-sm font-medium text-royal-600 underline">Go to my dashboard</Link>} />
      </div>
    </main>
  );
}
