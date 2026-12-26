const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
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
