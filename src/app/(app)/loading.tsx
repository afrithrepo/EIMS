import { Skeleton } from "@/components/ui/card";
export default function Loading() {
  return <div aria-busy="true" className="space-y-4"><Skeleton className="h-8 w-48" /><div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div></div>;
}
