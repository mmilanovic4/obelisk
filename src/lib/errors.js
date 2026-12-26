/** An expected failure whose message is safe and useful to show. */
export class UserError extends Error {
  constructor(message, issues = []) {
    super(message);
    this.issues = issues;
  }
}

export const isUniqueViolation = (error) => error.code === "P2002";

/** Foreign key (P2003) or required relation (P2014) violation. */
export const isReferenceViolation = (error) =>
  ["P2003", "P2014"].includes(error.code ?? "");
