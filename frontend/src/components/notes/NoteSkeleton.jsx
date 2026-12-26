import { Card, Skeleton } from '../ui'

export default function NoteSkeleton() {
  return (
    <Card aria-hidden="true" className="nx-entrance p-5">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-10" />
      </div>
      <Skeleton className="mt-4 h-5 w-4/5" />
      <Skeleton className="mt-2 h-4 w-2/5" />
      <div className="mt-4 flex flex-wrap gap-2">
        <Skeleton className="h-5 w-14" />
        <Skeleton className="h-5 w-16" />
      </div>
      <Skeleton className="mt-6 h-4 w-1/2" />
      <Skeleton className="mt-6 h-4 w-3/4" />
    </Card>
  )
}
