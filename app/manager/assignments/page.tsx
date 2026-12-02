import Link from "next/link";
import { Suspense } from "react";
import { getManagerAssignments } from "@/app/lib/assignments";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AssignmentForm } from "./assignment-form";
import { UnassignForm } from "./unassign-form";
import { ManagementWorkspace, ManagementColumns } from "@/components/management/workspace";
import { PaginationNav } from "@/components/pagination-nav";
import { PageState } from "@/components/page-state";
import { Users, ArrowRight, Plus } from "lucide-react";

type SearchParams = Promise<{ page?: string | string[] }>;

async function AssignmentContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { assignments, staff, locations } = await getManagerAssignments(
    Array.isArray(params.page) ? undefined : params.page,
  );
  const { rows, total, page, totalPages } = assignments;
  return (
    <ManagementWorkspace title="Staff assignments" description="Connect staff to the locations where they can record stock movements."
      actions={<Button variant="outline" nativeButton={false} render={<Link href="/staff/new" />}><Plus aria-hidden="true" />Create staff</Button>}>
      <ManagementColumns>
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader>
            <CardTitle><h2>Existing assignments</h2></CardTitle>
            <p role="status" className="text-sm text-muted-foreground">{total} {total === 1 ? "assignment" : "assignments"}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {rows.length === 0 ? (
              <PageState title="No staff assignments yet" description="Choose a staff member and a location in the form to give them access." />
            ) : (
              <ul className="space-y-3" aria-label="Staff assignments">
                {rows.map((row) => (
                  <li key={`${row.userId}:${row.locationId}`} className="rounded-lg border p-4">
                    <h3 className="flex flex-wrap items-center gap-2 break-words font-medium"><Users size={16} className="shrink-0 text-primary" aria-hidden="true" />{row.user.name}<ArrowRight size={14} className="shrink-0 text-muted-foreground" aria-label="assigned to" />{row.location.name}</h3>
                    <p className="mt-1 break-words text-sm text-muted-foreground">{row.user.email}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className={`rounded-md px-2 py-0.5 ${row.user.isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{row.user.isActive ? "Active" : "Inactive"} account</span> · {row.user.role}
                    </p>
                    <p className="mt-2 break-all font-mono text-[10px] text-muted-foreground">Location ID: {row.locationId}</p>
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
            <PaginationNav label="Assignment pagination" page={page} totalPages={totalPages}
              previousHref={`/manager/assignments?page=${page - 1}`} nextHref={`/manager/assignments?page=${page + 1}`} />
            <p className="text-xs leading-relaxed text-muted-foreground">Unassign removes only the link. Accounts, locations and recorded history are preserved.</p>
          </CardContent>
        </Card>
        <AssignmentForm staff={staff} locations={locations} />
      </ManagementColumns>
    </ManagementWorkspace>
  );
}

export default function AssignmentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main>
      <Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading staff assignments…" /></div>}>
        <AssignmentContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
