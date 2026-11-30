import Link from "next/link";
import { Suspense } from "react";
import { getManagerLocations } from "@/app/lib/locations";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateLocationForm } from "./create-location-form";

type LocationSearchParams = Promise<{ page?: string | string[] }>;

async function LocationsContent({ searchParams }: { searchParams: LocationSearchParams }) {
  const params = await searchParams;
  const { rows, total, page, totalPages } = await getManagerLocations(
    Array.isArray(params.page) ? undefined : params.page,
  );
  return (
    <section className="mx-auto w-full max-w-6xl p-6 sm:p-10">
      <Link href="/" className="text-sm underline underline-offset-4">Back to home</Link>
      <header className="my-6">
        <h1 className="text-3xl font-semibold">Locations</h1>
        <p className="mt-2 text-sm text-muted-foreground">Manage places that hold your inventory.</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardHeader>
            <CardTitle><h2>Existing locations</h2></CardTitle>
            <p className="text-sm text-muted-foreground">
              {total} {total === 1 ? "location" : "locations"}
            </p>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                No locations yet. Create your first warehouse or shop using the form.
              </p>
            ) : (
              <ul className="divide-y" aria-label="Locations">
                {rows.map((location) => (
                  <li key={location.id} className="py-4 first:pt-0">
                    <h3 className="break-words font-medium">{location.name}</h3>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                      {location.description || "No description"}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Created <time dateTime={location.createdAt.toISOString()}>
                        {location.createdAt.toISOString().slice(0, 10)} (UTC)
                      </time>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {totalPages > 1 && (
              <nav aria-label="Location pagination" className="mt-5 flex flex-wrap items-center justify-between gap-3">
                {page > 1 ? (
                  <Button variant="outline" nativeButton={false}
                    render={<Link href={`/manager/locations?page=${page - 1}`} />}>Previous</Button>
                ) : <span />}
                <span className="text-sm">Page {page} of {totalPages}</span>
                {page < totalPages ? (
                  <Button variant="outline" nativeButton={false}
                    render={<Link href={`/manager/locations?page=${page + 1}`} />}>Next</Button>
                ) : <span />}
              </nav>
            )}
          </CardContent>
        </Card>
        <CreateLocationForm />
      </div>
    </section>
  );
}

export default function LocationsPage({ searchParams }: { searchParams: LocationSearchParams }) {
  return (
    <main>
      <Suspense fallback={<p role="status" className="p-6">Loading locations…</p>}>
        <LocationsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
