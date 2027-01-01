import { z } from "zod";

import { storableText } from "@/lib/validation";

export const merchantInputSchema = z.strictObject({
  name: storableText().trim().min(1, "Enter a name.").max(100),
});
