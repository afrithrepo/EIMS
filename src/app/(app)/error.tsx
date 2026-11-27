"use client";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/card";
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState body="We couldn't load this page. Try again, and contact your administrator if it keeps happening." action={<Button variant="secondary" onClick={reset}>Try again</Button>} />;
}
