import { readFile } from "node:fs/promises";
import type { PoolConfig } from "pg";

export async function postgresConfig(url: string): Promise<PoolConfig> {
  const uri = URL.parse(url);
  if (!uri || !["postgres:", "postgresql:"].includes(uri.protocol) ||
      !uri.hostname || !uri.username || !uri.password || uri.hash ||
      [...uri.searchParams.keys()].some(key => key !== "sslmode"))
    throw new Error("Provjeri PostgreSQL URL i kodiranje lozinke.");

  // Odvojena polja sprječavaju da sslmode iz URL-a zamijeni TLS postavke.
  return {
    host: uri.hostname,
    port: Number(uri.port || 5432),
    database: decodeURIComponent(uri.pathname.slice(1)) || "postgres",
    user: decodeURIComponent(uri.username),
    password: decodeURIComponent(uri.password),
    connectionTimeoutMillis: 10000,
    ssl: {
      ca: await readFile(process.env.SUPABASE_CA_FILE || "certs/prod-ca-2021.crt", "utf8"),
      rejectUnauthorized: true,
      servername: uri.hostname,
      minVersion: "TLSv1.2",
    },
  };
}
