import { parseArgs } from "node:util";

import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

const USAGE = `Usage:
  npm run admin -- create-user --name "Full Name" --email you@example.com
  npm run admin -- setup-link [--revoke-passkeys]

create-user   Creates the account with its initial sports, labels and categories and prints
              a setup link.
setup-link    Prints a new setup link for the existing account. Use it when the
              previous link expired or when every passkey has been lost.
              --revoke-passkeys also deletes all passkeys and sessions.
check-database [--migrated]
              Checks that DATABASE_URL and DATABASE_URL_UNPOOLED lead to the
              "public" schema of the same database and describes what it contains.
              --migrated also checks that the application finds all its tables and
              columns there. Changes nothing.`;

function requireVariables(...names) {
  for (const name of names) {
    if (!process.env[name]) throw new Error(`${name} is not set.`);
  }
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      name: { type: "string" },
      email: { type: "string" },
      "revoke-passkeys": { type: "boolean", default: false },
      migrated: { type: "boolean", default: false },
    },
  });

  const [command] = positionals;
  if (!["create-user", "setup-link", "check-database"].includes(command)) {
    console.log(USAGE);
    process.exitCode = 1;
    return;
  }

  // Everything is checked before the database is touched, because recovery
  // deletes passkeys and must not fail after that.
  requireVariables("DATABASE_URL");
  if (command === "check-database") requireVariables("DATABASE_URL_UNPOOLED");
  else requireVariables("BETTER_AUTH_URL");
  const { databaseUrlSchema } = await import("@/lib/database-url");
  for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
    const url = databaseUrlSchema.safeParse(process.env[name]);
    if (process.env[name] && !url.success) {
      throw new Error(`${name}: ${url.error.issues[0].message}`);
    }
  }
  const { originSchema } = await import("@/lib/origin");
  const origin = originSchema.safeParse(process.env.BETTER_AUTH_URL);
  if (command !== "check-database" && !origin.success) {
    throw new Error(`BETTER_AUTH_URL: ${origin.error.issues[0].message}`);
  }

  // Imported late so that the environment is loaded first.
  const { db } = await import("@/lib/db");
  const account = await import("@/lib/account");

  try {
    if (command === "check-database") {
      const { checkTables, describeDatabase } = await import("@/lib/check-database");
      console.log(await describeDatabase(process.env.DATABASE_URL_UNPOOLED));
      if (values.migrated) {
        await checkTables();
        console.log("The application finds all its tables.");
      }
      return;
    }

    let token;
    if (command === "create-user") {
      token = await account.createInitialUser({
        name: values.name ?? "",
        email: values.email ?? "",
      });
    } else {
      const revokePasskeys = values["revoke-passkeys"];
      const link = await account.issueSetupLink({ revokePasskeys });
      token = link.token;
      console.log(
        `Account: ${link.email}${revokePasskeys ? "\nAll passkeys and sessions were deleted." : ""}`,
      );
    }

    const { SETUP_LIFETIME_MINUTES } = await import("@/lib/setup-credential");
    console.log(
      `\nOpen this link in the browser that will hold the passkey. It works once and expires in ${SETUP_LIFETIME_MINUTES} minutes:\n\n  ${origin.data}/setup#${token}\n`,
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  // Database errors may include connection details, so print only their code.
  const isExpected = error.name === "Error" && !error.code;
  console.error(
    isExpected ? error.message : `Command failed (${error.code ?? error.name}).`,
  );
  process.exitCode = 1;
});
