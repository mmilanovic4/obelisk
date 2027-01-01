/** What two spellings of the same merchant have in common, or null without a merchant. */
export const merchantKey = (merchant) =>
  merchant?.normalize("NFKC").toLowerCase().replaceAll(/\s+/g, " ").trim() || null;
