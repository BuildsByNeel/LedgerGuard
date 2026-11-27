import { generateKeyPairSync } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

if (existsSync("keys/private.pem")) {
  console.log("Keys already exist, nothing changed.");
} else {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  mkdirSync("keys", { recursive: true });
  writeFileSync("keys/private.pem", privateKey, { mode: 0o600 });
  writeFileSync("keys/public.pem", publicKey);
  console.log("RSA key pair created in server/keys");
}
