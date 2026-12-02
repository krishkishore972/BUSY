import Link from "next/link";
import { Suspense } from "react";
import { getManagerCategories } from "@/app/lib/categories";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryForm } from "./category-form";
import { ManagementWorkspace, ManagementColumns } from "@/components/management/workspace";
import { PaginationNav } from "@/components/pagination-nav";
import { PageState } from "@/components/page-state";
import { Tags, Pencil } from "lucide-react";

type SearchParams = Promise<{ page?: string | string[] }>;

async function CategoriesContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { rows, total, page, totalPages } = await getManagerCategories(
    Array.isArray(params.page) ? undefined : params.page,
  );
  return (
    <ManagementWorkspace title="Categories" description="Keep your catalogue organised with a shared set of item categories.">
      <ManagementColumns>
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader>
            <CardTitle><h2>Existing categories</h2></CardTitle>
            <p role="status" className="text-sm text-muted-foreground">{total} {total === 1 ? "category" : "categories"}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {rows.length === 0 ? (
              <PageState title="No categories yet" description="Create your first category using the form. Categories are shared across inventory items." />
            ) : (
              <ul className="space-y-3" aria-label="Categories">
                {rows.map((category) => (
                  <li key={category.id} className="rounded-lg border p-4">
                    <h3 className="flex items-start gap-2 break-words font-medium"><Tags size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />{category.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Created <time dateTime={category.createdAt.toISOString()}>
                        {category.createdAt.toISOString().slice(0, 10)} (UTC)
                      </time>
                    </p>
                    <details className="mt-3">
                      <summary className="w-fit cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                        <Pencil size={12} aria-hidden="true" className="mr-1 inline" />Edit category
                      </summary>
                      <div className="mt-4 rounded-lg bg-muted/30 p-4"><CategoryForm category={{ id: category.id, name: category.name }} /></div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
            <PaginationNav label="Category pagination" page={page} totalPages={totalPages}
              previousHref={`/manager/categories?page=${page - 1}`} nextHref={`/manager/categories?page=${page + 1}`} />
          </CardContent>
        </Card>
        <Card className="min-w-0 [--card-spacing:--spacing(5)]">
          <CardHeader className="border-b">
            <CardTitle><h2>Create category</h2></CardTitle>
            <CardDescription>Names are unique regardless of letter case. Use up to 100 characters.</CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryForm />
            {page > 1 && <Link href="/manager/categories?page=1" className="mt-4 inline-block text-sm underline">View newest categories</Link>}
          </CardContent>
        </Card>
      </ManagementColumns>
    </ManagementWorkspace>
  );
}

export default function CategoriesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main>
      <Suspense fallback={<div className="p-6"><PageState kind="loading" title="Loading categories…" /></div>}>
        <CategoriesContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
