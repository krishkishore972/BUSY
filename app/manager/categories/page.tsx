import Link from "next/link";
import { Suspense } from "react";
import { getManagerCategories } from "@/app/lib/categories";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryForm } from "./category-form";

type SearchParams = Promise<{ page?: string | string[] }>;

async function CategoriesContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { rows, total, page, totalPages } = await getManagerCategories(
    Array.isArray(params.page) ? undefined : params.page,
  );
  return (
    <section className="mx-auto w-full max-w-6xl p-6 sm:p-10">
      <Link href="/" className="text-sm underline underline-offset-4">Back to home</Link>
      <header className="my-6">
        <h1 className="text-3xl font-semibold">Categories</h1>
        <p className="mt-2 text-sm text-muted-foreground">Maintain the category list used by inventory items.</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardHeader>
            <CardTitle><h2>Existing categories</h2></CardTitle>
            <p role="status" className="text-sm text-muted-foreground">{total} {total === 1 ? "category" : "categories"}</p>
          </CardHeader>
          <CardContent>
            {rows.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No categories yet. Create your first category using the form.</p>
            ) : (
              <ul className="divide-y" aria-label="Categories">
                {rows.map((category) => (
                  <li key={category.id} className="py-4 first:pt-0">
                    <h3 className="break-words font-medium">{category.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Created <time dateTime={category.createdAt.toISOString()}>
                        {category.createdAt.toISOString().slice(0, 10)} (UTC)
                      </time>
                    </p>
                    <details className="mt-3">
                      <summary className="w-fit cursor-pointer text-sm underline underline-offset-4">
                        Edit category
                      </summary>
                      <div className="mt-4"><CategoryForm category={{ id: category.id, name: category.name }} /></div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
            {totalPages > 1 && (
              <nav aria-label="Category pagination" className="mt-5 flex flex-wrap items-center justify-between gap-3">
                {page > 1 ? (
                  <Button variant="outline" nativeButton={false}
                    render={<Link href={`/manager/categories?page=${page - 1}`} />}>Previous</Button>
                ) : <span />}
                <span className="text-sm">Page {page} of {totalPages}</span>
                {page < totalPages ? (
                  <Button variant="outline" nativeButton={false}
                    render={<Link href={`/manager/categories?page=${page + 1}`} />}>Next</Button>
                ) : <span />}
              </nav>
            )}
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle><h2 className="text-xl font-semibold">Create category</h2></CardTitle>
            <CardDescription>Names are unique regardless of letter case. Use up to 100 characters.</CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryForm />
            {page > 1 && <Link href="/manager/categories?page=1" className="mt-4 inline-block text-sm underline">View newest categories</Link>}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

export default function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main>
      <Suspense fallback={<p role="status" className="p-6">Loading categories…</p>}>
        <CategoriesContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
