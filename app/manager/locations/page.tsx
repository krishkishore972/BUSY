import { Suspense } from "react";
import { getManagerLocations } from "@/app/lib/locations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateLocationForm } from "./create-location-form";
import { ManagementWorkspace, ManagementColumns } from "@/components/management/workspace";
import { LocationList } from "@/components/management/location-list";
import { PaginationNav } from "@/components/pagination-nav";
import { PageState } from "@/components/page-state";

type LocationSearchParams = Promise<{ page?: string | string[] }>;

async function LocationsContent({ searchParams }: { searchParams: LocationSearchParams }) {
  const params = await searchParams;
  const { rows, total, page, totalPages } = await getManagerLocations(
    Array.isArray(params.page) ? undefined : params.page,
  );
  return (
    <ManagementWorkspace title="Locations" description="Manage the warehouses, shops and sites that hold your inventory.">
      <ManagementColumns>
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader>
            <CardTitle><h2>Existing locations</h2></CardTitle>
            <p className="text-sm text-muted-foreground">
              {total} {total === 1 ? "location" : "locations"}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <LocationList rows={rows} />
            <PaginationNav label="Location pagination" page={page} totalPages={totalPages}
              previousHref={`/manager/locations?page=${page - 1}`} nextHref={`/manager/locations?page=${page + 1}`} />
          </CardContent>
        </Card>
        <CreateLocationForm />
      </ManagementColumns>
    </ManagementWorkspace>
  );
}

export default function LocationsPage({ searchParams }: { searchParams: LocationSearchParams }) {
  return (
    <main>
      <Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading locations…" /></div>}>
        <LocationsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
