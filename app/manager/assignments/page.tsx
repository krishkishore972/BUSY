import Link from "next/link";
import { Suspense } from "react";
import { getManagerAssignments } from "@/app/lib/assignments";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AssignmentForm } from "./assignment-form";
import { UnassignForm } from "./unassign-form";

type SearchParams = Promise<{ page?: string | string[] }>;

async function AssignmentContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { assignments, staff, locations } = await getManagerAssignments(
    Array.isArray(params.page) ? undefined : params.page,
  );
  const { rows, total, page, totalPages } = assignments;
  return (
    <section className="mx-auto w-full max-w-6xl p-6 sm:p-10">
      <Link href="/" className="text-sm underline underline-offset-4">Back to home</Link>
      <header className="my-6">
        <h1 className="text-3xl font-semibold">Staff assignments</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage staff responsibilities. Unassign removes only the link, not the user or location.
        </p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardHeader>
            <CardTitle><h2>Existing assignments</h2></CardTitle>
            <p role="status" className="text-sm text-muted-foreground">{total} {total === 1 ? "assignment" : "assignments"}</p>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No staff assignments yet. Use the form to add one.</p>
            ) : (
              <ul className="divide-y" aria-label="Staff assignments">
                {rows.map((row) => (
                  <li key={`${row.userId}:${row.locationId}`} className="py-4 first:pt-0">
                    <h3 className="break-words font-medium">{row.user.name} → {row.location.name}</h3>
                    <p className="mt-1 break-words text-sm text-muted-foreground">{row.user.email}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {row.user.isActive ? "Active" : "Inactive"} account · {row.user.role} · Location {row.locationId.slice(-8)}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Assigned by {row.assignedBy.name} on{" "}
                      <time dateTime={row.assignedAt.toISOString()}>{row.assignedAt.toISOString().slice(0, 10)} (UTC)</time>
                    </p>
                    <UnassignForm userId={row.userId} locationId={row.locationId}
                      label={`${row.user.name} from ${row.location.name}`} />
                  </li>
                ))}
              </ul>
            )}
            {totalPages > 1 && (
              <nav aria-label="Assignment pagination" className="mt-5 flex flex-wrap items-center justify-between gap-3">
                {page > 1 ? (
                  <Button variant="outline" nativeButton={false}
                    render={<Link href={`/manager/assignments?page=${page - 1}`} />}>Previous</Button>
                ) : <span />}
                <span className="text-sm">Page {page} of {totalPages}</span>
                {page < totalPages ? (
                  <Button variant="outline" nativeButton={false}
                    render={<Link href={`/manager/assignments?page=${page + 1}`} />}>Next</Button>
                ) : <span />}
              </nav>
            )}
          </CardContent>
        </Card>
        <AssignmentForm staff={staff} locations={locations} />
      </div>
    </section>
  );
}

export default function AssignmentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main>
      <Suspense fallback={<p role="status" className="p-6">Loading staff assignments…</p>}>
        <AssignmentContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
