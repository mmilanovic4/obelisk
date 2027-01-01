"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { DateInput } from "@/components/date-input";
import {
  FieldGrid,
  Form,
  FormActions,
  FormField,
  FormFooter,
  TextField,
} from "@/components/form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { KINDS } from "@/features/finances/config";
import { CURRENCIES, CURRENCY_CODES } from "@/features/finances/currencies";
import { transactionHref, transactionsHref } from "@/features/finances/href";
import { MerchantCombobox } from "@/features/finances/merchants/merchant-combobox";
import { createTransaction, editTransaction } from "@/features/finances/transactions/actions";
import {
  changeKind,
  toFormState,
  toTransactionInput,
} from "@/features/finances/transactions/form-state";
import { sendTimezone } from "@/hooks/use-timezone";
import { callAction } from "@/lib/call-action";

/** Adds a transaction, or edits `transaction` if there is one. */
export function TransactionForm({
  transaction: initialTransaction,
  categories,
  merchants,
  dateFormat: initialDateFormat,
}) {
  const router = useRouter();
  // The page can receive a newer version, or other preferences, while the form still
  // shows these.
  const [transaction] = useState(initialTransaction);
  const [dateFormat] = useState(initialDateFormat);
  // Generated once per opened form, so submitting it twice saves it once.
  const [id] = useState(() => transaction?.id ?? crypto.randomUUID());
  const [state, setState] = useState(() => toFormState(transaction));
  const [issues, setIssues] = useState([]);
  const [failure, setFailure] = useState(null);
  const [isPending, startTransition] = useTransition();
  // Stays true while the browser moves on to the list.
  const [isSaved, setIsSaved] = useState(false);

  const update = (change) => setState((current) => ({ ...current, ...change }));

  const { type } = KINDS[state.kind];
  const offered = categories.filter(
    (category) =>
      category.type === type &&
      (!category.isArchived || category.id === transaction?.category.id),
  );
  const currencies = [...new Set([...CURRENCY_CODES, transaction?.currency])].filter(Boolean);

  function submit(event) {
    event.preventDefault();
    const { input, issues: found } = toTransactionInput(state, dateFormat);
    setIssues(found);
    setFailure(null);
    if (found.length) return;

    sendTimezone(); // The server refuses dates that are in the future here.
    startTransition(async () => {
      const result = await callAction(
        transaction
          ? editTransaction(id, transaction.revision, input)
          : createTransaction(id, input),
        transaction
          ? "The connection was lost. Save again: if the first attempt was saved after all, nothing is overwritten and you are told so."
          : "The connection was lost. Save again: it is never saved twice.",
      );
      if (!result.ok) {
        setIssues(result.issues);
        if (!result.issues.length) setFailure(result);
        return;
      }
      setIsSaved(true);
      toast.success("Transaction saved.");
      router.push(transactionsHref());
    });
  }

  return (
    <Form
      issues={issues}
      isPending={isPending || isSaved}
      onSubmit={submit}
      className="max-w-2xl"
    >
      <FieldGrid>
        <FormField
          path="kind"
          label="Type"
          hint={
            state.kind === "refund" &&
            "Money back for an expense. Reduces the spending of the month of its date."
          }
        >
          {(control) => (
            <NativeSelect
              {...control}
              className="w-full"
              value={state.kind}
              onChange={(event) =>
                setState((current) => changeKind(current, event.target.value, categories))
              }
            >
              {Object.entries(KINDS).map(([kind, { label }]) => (
                <NativeSelectOption key={kind} value={kind}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField path="date" label="Date">
          {(control) => (
            <DateInput
              {...control}
              format={dateFormat}
              defaultValue={state.date}
              onChange={(date) => update({ date })}
            />
          )}
        </FormField>
        <TextField
          path="amount"
          label="Amount"
          inputMode="decimal"
          placeholder="0.00"
          value={state.amount}
          onChange={(amount) => update({ amount })}
        />
        <FormField path="currency" label="Currency">
          {(control) => (
            <NativeSelect
              {...control}
              className="w-full"
              value={state.currency}
              onChange={(event) => update({ currency: event.target.value })}
            >
              <NativeSelectOption value="" disabled>
                Choose currency
              </NativeSelectOption>
              {currencies.map((code) => (
                <NativeSelectOption key={code} value={code}>
                  {[code, CURRENCIES[code]?.name].filter(Boolean).join(" – ")}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField path="idCategory" label="Category">
          {(control) => (
            <NativeSelect
              {...control}
              className="w-full"
              value={state.idCategory}
              onChange={(event) => update({ idCategory: event.target.value })}
            >
              <NativeSelectOption value="" disabled>
                Choose category
              </NativeSelectOption>
              {offered.map((category) => (
                <NativeSelectOption key={category.id} value={category.id}>
                  {category.name}
                  {category.isArchived && " (archived)"}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField path="idMerchant" label="Merchant" optional>
          {(control) => (
            <MerchantCombobox
              {...control}
              merchants={merchants}
              value={state.idMerchant}
              onChange={(idMerchant) => update({ idMerchant })}
            />
          )}
        </FormField>
        <FormField path="description" label="Description" optional span="full">
          {(control) => (
            <Textarea
              {...control}
              maxLength={500}
              value={state.description}
              onChange={(event) => update({ description: event.target.value })}
            />
          )}
        </FormField>
      </FieldGrid>

      {failure && (
        <Alert variant="destructive">
          <AlertTitle>
            {failure.isUncertain
              ? "It is not known whether the transaction was saved"
              : "The transaction was not saved"}
          </AlertTitle>
          <AlertDescription>
            <p>{failure.message}</p>
            {transaction && (
              <p>
                What you entered is still here.{" "}
                <a href={transactionHref(id)} target="_blank">
                  Open the transaction in a new tab
                </a>{" "}
                to compare it with what is saved now, and edit it from there.
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}

      <FormFooter>
        <FormActions
          submitLabel="Save transaction"
          isPending={isPending || isSaved}
          cancelHref={transactionsHref()}
        />
      </FormFooter>
    </Form>
  );
}
