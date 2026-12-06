#!/usr/bin/env node
import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password) {
  console.error("Usage: node scripts/hash-password.mjs <password>");
  process.exit(1);
}

const salt = await bcrypt.genSalt(12);
const hash = await bcrypt.hash(password, salt);
console.log(hash);
console.error(
  `\n# Note: For .env.local (Next.js dotenv-expand), escape $ as \\$:\n# ${hash.replace(/\$/g, "\\$")}`
);
