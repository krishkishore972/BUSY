import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/app/lib/session";
import { staffCreationAccessError } from "@/lib/accounts/permissions";
import { CreateStaffForm } from "./create-staff-form";
import { ManagementWorkspace, ManagementColumns } from "@/components/management/workspace";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageState } from "@/components/page-state";
import { ShieldCheck, MapPin } from "lucide-react";

async function ManagerContent() {
  const user = await requireActiveUser();
  if (staffCreationAccessError(user)) redirect("/");
  return (
    <ManagementWorkspace title="Create staff" description="Give a team member their own warehouse login. Your manager session stays signed in.">
      <ManagementColumns>
      <CreateStaffForm />
      <Card className="min-w-0 [--card-spacing:--spacing(5)]">
        <CardHeader><CardTitle><h2>Access checklist</h2></CardTitle></CardHeader>
        <CardContent className="space-y-5 text-sm">
          <div className="flex items-start gap-3"><ShieldCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
            <p className="leading-relaxed text-muted-foreground">New accounts have the warehouse staff role. Catalogue and staff management stay manager-only.</p></div>
          <div className="flex items-start gap-3"><MapPin size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
            <p className="leading-relaxed text-muted-foreground">After creating an account, assign locations so the staff member can record stock movements.</p></div>
          <Button variant="outline" nativeButton={false} render={<Link href="/manager/assignments" />}>Manage staff assignments</Button>
        </CardContent>
      </Card>
      </ManagementColumns>
    </ManagementWorkspace>
  );
}

export default function NewStaffPage() {
  return (
    <main>
      <Suspense fallback={<div className="p-6"><PageState kind="loading" title="Checking manager access…" /></div>}>
        <ManagerContent />
      </Suspense>
    </main>
  );
}
