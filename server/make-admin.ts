import { db } from './db.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) { console.error('Usage: npm run make-admin -- person@example.org'); process.exit(1); }
const { rowCount } = await db().query(`UPDATE "User" SET "role" = 'ADMIN' WHERE "email" = $1`, [email]);
console.log(rowCount ? `${email} is now an administrator. It takes effect within 30 seconds.` : `No account uses ${email}. Sign up on the site first.`);
await db().end();
process.exit(rowCount ? 0 : 1);
