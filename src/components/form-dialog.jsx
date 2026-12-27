"use client";

import { Form, FormActions } from "@/components/form";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** A form in a dialog that is open for as long as it is rendered. */
export function FormDialog({
  title,
  size,
  issues,
  isPending,
  onSubmit,
  onClose,
  children,
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent size={size} aria-describedby={undefined}>
        <Form issues={issues} isPending={isPending} onSubmit={onSubmit} className="gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {children}
          <DialogFooter>
            <FormActions isPending={isPending} onCancel={onClose} />
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
