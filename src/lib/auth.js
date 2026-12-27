import "server-only";

import { getAuthenticatorName, passkey } from "@better-auth/passkey";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";

import {
  hasRecentSession,
  isRecentSignIn,
  lockAccount,
  REAUTHENTICATION_SECONDS,
} from "@/lib/account";
import { db, TRANSACTION_OPTIONS } from "@/lib/db";
import {
  consumeSetupCredential,
  findSetupUser,
  SETUP_COOKIE,
} from "@/lib/setup-credential";

const DAY = 60 * 60 * 24;

const invalidSetupLink = () =>
  new APIError("UNAUTHORIZED", {
    message: "This setup link is invalid or has expired.",
  });

const reauthenticationRequired = () =>
  new APIError("FORBIDDEN", {
    code: "SESSION_NOT_FRESH",
    message: "Confirm your passkey before adding another one.",
  });

/**
 * `client` is a transaction for the requests that change who can sign in, see
 * `handleAuthRequest`. `onVerified` runs once the passkey itself was verified.
 */
function createAuth(client, onVerified = () => {}) {
  const baseURL = process.env.BETTER_AUTH_URL;

  return betterAuth({
    appName: "Obelisk",
    baseURL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: prismaAdapter(client, { provider: "postgresql" }),
    telemetry: { enabled: false },
    advanced: { database: { generateId: "uuid" } },
    session: {
      fields: { userId: "idUser" },
      expiresIn: 30 * DAY,
      updateAge: DAY,
      freshAge: REAUTHENTICATION_SECONDS,
    },
    account: { fields: { userId: "idUser" } },
    user: {
      additionalFields: {
        firstName: { type: "string", input: false },
        lastName: { type: "string", input: false },
      },
    },
    hooks: {
      // The plugin only enforces a recent sign-in when registration always
      // requires a session, and ours must also work for the setup credential.
      // This check is early feedback; afterVerification has the final word.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/passkey/generate-register-options") return;
        const session = await getSessionFromCtx(ctx);
        if (session && !isRecentSignIn(new Date(session.session.createdAt))) {
          throw reauthenticationRequired();
        }
      }),
    },
    plugins: [
      passkey({
        rpName: "Obelisk",
        // rpID and origin are derived from baseURL, never from the request.
        schema: { passkey: { fields: { userId: "idUser" } } },
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
        registration: {
          requireSession: false,
          // Only reached without a session: the setup credential decides who
          // is registering.
          resolveUser: async ({ ctx }) => {
            const user = await findSetupUser(client, ctx.getCookie(SETUP_COOKIE));
            if (!user) throw invalidSetupLink();
            return { id: user.id, name: user.email, displayName: user.name };
          },
          // Runs after the WebAuthn response is verified and before the passkey
          // is stored.
          afterVerification: async ({ ctx, user, verification }) => {
            onVerified();
            await lockAccount(client, user.id);
            const session = await getSessionFromCtx(ctx);
            if (session) {
              if (!(await hasRecentSession(client, user.id, session.session.id))) {
                throw reauthenticationRequired();
              }
            } else {
              const token = ctx.getCookie(SETUP_COOKIE);
              if (!(await consumeSetupCredential(client, token, user.id))) {
                throw invalidSetupLink();
              }
              ctx.setCookie(SETUP_COOKIE, "", { path: "/", maxAge: 0 });
            }
            return {
              name:
                getAuthenticatorName(verification.registrationInfo?.aaguid) ?? "Passkey",
            };
          },
        },
        authentication: {
          // Runs after the WebAuthn response is verified and before the session
          // is created.
          afterVerification: async ({ ctx, verification, clientData }) => {
            onVerified();
            const revoked = () =>
              new APIError("UNAUTHORIZED", {
                code: "PASSKEY_NOT_FOUND",
                message: "Passkey not found",
              });
            const where = { credentialID: clientData.id };
            const passkey = await client.passkey.findUnique({ where });
            if (!passkey) throw revoked();
            await lockAccount(client, passkey.idUser);
            // Also finds out whether the passkey still exists.
            const { credentialBackedUp, credentialDeviceType } =
              verification.authenticationInfo;
            const { count } = await client.passkey.updateMany({
              where,
              data: { backedUp: credentialBackedUp, deviceType: credentialDeviceType },
            });
            if (!count) throw revoked();
            // Confirming a passkey replaces this browser's session.
            const previous = await getSessionFromCtx(ctx);
            if (previous) {
              await client.session.deleteMany({ where: { id: previous.session.id } });
            }
          },
        },
      }),
      nextCookies(), // Must stay last.
    ],
  });
}

let instance;

/** Created on first use so that builds do not need runtime secrets. */
export const getAuth = () => (instance ??= createAuth(db));

class RollbackError extends Error {
  constructor(response) {
    super("The request failed after its passkey was verified.");
    this.response = response;
  }
}

/**
 * Handles a request that stores a passkey or a session as one transaction. The
 * plugin writes in several steps, and a failure between them would for example
 * use up a setup link without storing the passkey. A passkey that could not be
 * verified has changed nothing but its challenge, which must stay used up.
 */
export async function handleAuthRequest(request) {
  try {
    return await db.$transaction(async (tx) => {
      let isVerified = false;
      const auth = createAuth(tx, () => {
        isVerified = true;
      });
      const response = await auth.handler(request);
      if (!response.ok && isVerified) throw new RollbackError(response);
      return response;
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (!(error instanceof RollbackError)) throw error;
    // Its cookies belong to changes that were undone, such as a used setup link.
    error.response.headers.delete("set-cookie");
    return error.response;
  }
}
