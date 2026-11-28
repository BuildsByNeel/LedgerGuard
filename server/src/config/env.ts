import { readFileSync } from "node:fs";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required("MONGO_URI"),
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  allowFailureSimulation: process.env.NODE_ENV !== "production",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  privateKey: readFileSync(required("JWT_PRIVATE_KEY_PATH"), "utf8"),
  publicKey: readFileSync(required("JWT_PUBLIC_KEY_PATH"), "utf8"),
};
