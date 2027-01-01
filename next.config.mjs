// The build reads this file in several processes, which inherit the first value.
process.env.BUILD_VERSION ??= Date.now().toString(36);

const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  env: { BUILD_VERSION: process.env.BUILD_VERSION }, // Becomes part of the code.
  // `next dev` would print what is saved or imported, which is personal data.
  logging: { serverFunctions: false },
  experimental: {
    // See MAX_IMPORT_BYTES for how this follows from the size of an import.
    serverActions: { bodySizeLimit: "2mb" },
  },
  headers: () => [
    {
      source: "/:path*",
      headers: [
        {
          key: "Content-Security-Policy",
          value:
            "base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
        },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
};

export default nextConfig;
