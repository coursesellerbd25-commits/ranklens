import { AlertCircle, Mail } from "lucide-react";
import { Link } from "@tanstack/react-router";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type AuditTrialLimitDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  used?: number;
  limit?: number;
};

export function AuditTrialLimitDialog({
  open,
  onOpenChange,
  used = 3,
  limit = 3,
}: AuditTrialLimitDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 sm:mx-0">
            <AlertCircle className="h-6 w-6" aria-hidden />
          </div>
          <AlertDialogTitle>No more audits available</AlertDialogTitle>
          <AlertDialogDescription>
            You’ve used all {limit} free trial audits on this account ({used}/{limit}). Your trial
            includes three audits in total across Business Profile and Website SEO audits.
            Deleting an old report will not reset your trial allowance.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={() => onOpenChange(false)}>Got it</AlertDialogAction>
          <Link
            to="/contact"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <Mail className="h-4 w-4" aria-hidden />
            Contact us
          </Link>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
