"use client";

import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormField, FormFooter } from "@/components/form";
import { ImportFailure } from "@/components/import-failure";
import { PendingButton } from "@/components/pending-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { CategoryName } from "@/features/finances/category-mark";
import { getTitle, TYPES } from "@/features/finances/config";
import { CurrencySummary } from "@/features/finances/currency-summary";
import { transactionsHref } from "@/features/finances/href";
import { confirmImport, previewImport } from "@/features/finances/import/actions";
import { merchantKey } from "@/features/finances/merchant";
import { getTotalsByCurrency } from "@/features/finances/totals";
import { SignedMoney } from "@/features/finances/transactions/transaction-table";
import { sendTimezone } from "@/hooks/use-timezone";
import { callAction } from "@/lib/call-action";
import { DEFAULT_COLOR } from "@/lib/color-presets";
import { formatDate } from "@/lib/datetime";
import { IMPORT_TOO_LARGE, isImportTooLarge } from "@/lib/import-limits";
import { titleFromSlug } from "@/lib/slug";

const pluralize = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function ImportForm({ dateFormat }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [lastReview, setReview] = useState(null);
  const [isPending, startTransition] = useTransition();

  // Never show or import a review of any other text than the one on screen.
  const review = lastReview?.text === text ? lastReview : null;

  function validate(event) {
    event.preventDefault();
    if (isImportTooLarge(text)) {
      setReview({
        text,
        preview: null,
        failure: { message: IMPORT_TOO_LARGE, issues: [] },
      });
      return;
    }
    sendTimezone(); // The server refuses dates that are in the future here.
    startTransition(async () => {
      const result = await callAction(
        previewImport(text),
        "Obelisk could not be reached. Try again.",
      );
      if (!result.ok) {
        setReview({ text, preview: null, failure: result });
        return;
      }
      const { references, transactions } = result.data;
      setReview({
        text,
        preview: result.data,
        resolutions: references.map(({ slug, id }) =>
          id
            ? { slug, action: "keep", id }
            : { slug, action: "create", name: titleFromSlug(slug) },
        ),
        // Whether a row is imported. What is probably saved already has to be chosen.
        selected: transactions.map(({ duplicate }) => duplicate !== "saved"),
        failure: null,
        mustRetry: false,
      });
    });
  }

  function confirm({ preview, selected, resolutions, ...reviewed }) {
    const rows = preview.transactions.map((row, index) => ({ ...row, index }));
    const chosen = rows.filter(({ index }) => selected[index]);
    const slugs = new Set(chosen.map(({ category }) => category));
    sendTimezone();
    startTransition(async () => {
      const result = await callAction(
        confirmImport({
          idImport: preview.idImport,
          text: reviewed.text,
          excluded: rows
            .filter(({ index }) => !selected[index])
            .map(({ index }) => index),
          acknowledged: chosen
            .filter(({ duplicate }) => duplicate === "saved")
            .map(({ index }) => index),
          resolutions: resolutions.filter(({ slug }) => slugs.has(slug)),
        }),
        "The connection was lost.",
      );
      if (!result.ok) {
        setReview({
          ...reviewed,
          preview,
          selected,
          resolutions,
          failure: result,
          mustRetry: !!result.isUncertain,
        });
        return;
      }
      const { count, alreadyImported } = result.data;
      if (alreadyImported) {
        toast.info("This import was already saved earlier. Nothing was added now.");
      } else {
        toast.success(`${pluralize(count, "transaction")} imported.`);
      }
      router.push(transactionsHref());
    });
  }

  const cancel = (
    <Button asChild variant="outline">
      <Link href={transactionsHref()}>Cancel</Link>
    </Button>
  );
  const isLocked = isPending || !!review?.mustRetry;
  const count = review?.preview ? review.selected.filter(Boolean).length : 0;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <form onSubmit={validate} className="flex flex-col gap-4">
        <FormField
          path="text"
          label="JSON"
          hint='Every amount in quotes, with its own currency, for example "1100.00" and "RSD". Nothing is saved until you confirm.'
        >
          {(control) => (
            <Textarea
              {...control}
              className="field-sizing-fixed h-64 font-mono md:text-xs"
              spellCheck={false}
              autoComplete="off"
              readOnly={isPending}
              placeholder='{ "transactions": [ … ] }'
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </FormField>
        <FormFooter>
          {!review?.preview && cancel}
          <PendingButton
            type="submit"
            variant={review?.preview ? "outline" : "default"}
            isPending={isPending && !review?.preview}
            disabled={isPending || !text.trim()}
          >
            Validate
          </PendingButton>
        </FormFooter>
      </form>

      {review?.preview && (
        <>
          <CategoriesSection
            review={review}
            disabled={isLocked}
            onChange={(resolutions) => setReview({ ...review, resolutions })}
          />
          <PreviewSection
            review={review}
            dateFormat={dateFormat}
            disabled={isLocked}
            onSelect={(selected) => setReview({ ...review, selected })}
          />
        </>
      )}

      {review?.failure && (
        <ImportFailure
          failure={review.failure}
          mustRetry={!!review.preview && review.mustRetry}
          items="transactions"
        />
      )}

      {review?.preview && (
        <FormFooter>
          {cancel}
          <PendingButton
            isPending={isPending}
            disabled={count === 0}
            onClick={() => confirm(review)}
          >
            {review.mustRetry
              ? "Retry this confirmation"
              : `Import ${pluralize(count, "transaction")}`}
          </PendingButton>
        </FormFooter>
      )}
    </div>
  );
}

/** Only for the slugs that no category has and that a selected row uses. */
function CategoriesSection({ review, onChange, disabled }) {
  const { preview, resolutions, selected } = review;
  const used = new Set(
    preview.transactions
      .filter((_, index) => selected[index])
      .map(({ category }) => category),
  );
  const types = new Map(preview.references.map(({ slug, type }) => [slug, type]));
  const unknown = resolutions.filter(
    ({ slug, action }) => action !== "keep" && used.has(slug),
  );
  if (!unknown.length) return null;

  const replace = (next) =>
    onChange(resolutions.map((item) => (item.slug === next.slug ? next : item)));

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-medium">Not in your categories</h2>
        <p className="text-sm text-muted-foreground">
          Create each category, or use one you already have.
        </p>
      </div>
      <ul className="flex flex-col divide-y rounded-lg border bg-card">
        {unknown.map((resolution) => {
          const { slug } = resolution;
          const type = types.get(slug);
          return (
            <li key={slug} className="grid items-start gap-3 p-3 sm:grid-cols-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-sm">{slug}</p>
                <p className="text-sm text-muted-foreground">{TYPES[type].label}</p>
              </div>
              <NativeSelect
                className="w-full"
                aria-label={`What to do with ${slug}`}
                disabled={disabled}
                value={resolution.action === "map" ? resolution.id : ""}
                onChange={(event) => {
                  const id = event.target.value;
                  replace(
                    id
                      ? { slug, action: "map", id }
                      : { slug, action: "create", name: titleFromSlug(slug) },
                  );
                }}
              >
                <NativeSelectOption value="">Create new</NativeSelectOption>
                {preview.categories
                  .filter((category) => category.type === type && !category.isArchived)
                  .map((category) => (
                    <NativeSelectOption key={category.id} value={category.id}>
                      Use {category.name}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
              {resolution.action === "create" && (
                <Input
                  aria-label={`Name of ${slug}`}
                  maxLength={100}
                  disabled={disabled}
                  value={resolution.name}
                  onChange={(event) =>
                    replace({ ...resolution, name: event.target.value })
                  }
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const DUPLICATE_LABELS = {
  saved: "Possible duplicate of a saved transaction",
  import: "Possible duplicate within this import",
};

const CHECKBOX = "size-4 shrink-0 accent-highlight disabled:opacity-50";

function PreviewSection({ review, dateFormat, disabled, onSelect }) {
  const { preview, resolutions, selected } = review;
  const { transactions, categories } = preview;
  const choices = new Map(resolutions.map((item) => [item.slug, item]));

  /** The category that a slug stands for, which may be a new one. */
  const categoryOf = (slug) => {
    const resolution = choices.get(slug);
    return resolution.action === "create"
      ? { name: resolution.name, color: DEFAULT_COLOR }
      : categories.find(({ id }) => id === resolution.id);
  };

  const count = selected.filter(Boolean).length;
  const duplicateCount = transactions.filter(({ duplicate }) => duplicate).length;
  // By key, because one merchant can be written in several ways.
  const newMerchants = Map.groupBy(
    transactions.filter(({ isNewMerchant }, index) => isNewMerchant && selected[index]),
    ({ merchant }) => merchantKey(merchant),
  );
  const totals = getTotalsByCurrency(
    transactions.filter((_, index) => selected[index]).map((row) => ({ ...row, count: 1 })),
  );

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-medium">Preview</h2>
        {duplicateCount > 0 && (
          <p className="text-sm text-muted-foreground">
            {pluralize(duplicateCount, "possible duplicate")}. The ones that look like a
            saved transaction are left out unless you select them.
          </p>
        )}
        {newMerchants.size > 0 && (
          <p className="text-sm wrap-anywhere text-muted-foreground">
            {pluralize(newMerchants.size, "new merchant")}:{" "}
            {[...newMerchants.values()].map(([{ merchant }]) => merchant).join(", ")}
          </p>
        )}
      </div>
      {totals.length > 0 && <CurrencySummary totals={totals} level="h3" />}
      <div className="rounded-lg border bg-card text-sm">
        <label className="flex items-center gap-3 border-b px-3 py-2 font-medium">
          <input
            type="checkbox"
            className={CHECKBOX}
            ref={(node) => {
              if (node) node.indeterminate = count > 0 && count < selected.length;
            }}
            checked={count === selected.length}
            disabled={disabled}
            onChange={(event) => onSelect(selected.map(() => event.target.checked))}
          />
          {count} of {selected.length} selected
        </label>
        <ol className="divide-y">
          {transactions.map((row, index) => {
            const category = categoryOf(row.category);
            return (
              <li key={index}>
                <label
                  className={`flex items-start gap-3 px-3 py-2 ${selected[index] ? "" : "bg-muted/50"}`}
                >
                  <input
                    type="checkbox"
                    className={`${CHECKBOX} mt-0.5`}
                    checked={selected[index]}
                    disabled={disabled}
                    onChange={(event) =>
                      onSelect(selected.with(index, event.target.checked))
                    }
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium wrap-anywhere">
                        {getTitle(row)}
                      </span>
                      {row.isRefund && <Badge variant="secondary">Refund</Badge>}
                      {category.isArchived && (
                        <Badge variant="secondary">Archived category</Badge>
                      )}
                      {row.duplicate && (
                        <Badge variant="warning" className="h-auto whitespace-normal">
                          <TriangleAlertIcon />
                          {DUPLICATE_LABELS[row.duplicate]}
                        </Badge>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-muted-foreground tabular-nums">
                      <CategoryName category={category} />
                      {formatDate(row.date, dateFormat)}
                    </span>
                    {row.merchant && row.description && (
                      <span className="wrap-anywhere text-muted-foreground">
                        {row.description}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-right font-medium">
                    <SignedMoney transaction={row} />
                  </span>
                </label>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
