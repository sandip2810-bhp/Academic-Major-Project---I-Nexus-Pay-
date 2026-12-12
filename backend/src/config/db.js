const { PrismaClient } = require('@prisma/client');

// Clean up any accidental quotes, spaces, or 'psql ' prefix from DATABASE_URL
let rawUrl = (process.env.DATABASE_URL || '').trim();
rawUrl = rawUrl.replace(/^psql\s+/i, '').replace(/^['"]|['"]$/g, '').trim();

console.log('Loaded DB URL starts with:', rawUrl.slice(0, 25));

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: rawUrl,
    },
  },
  log: ['error'],
});

async function connectWithRetry(retries = 5) {
  for (let i = 1; i <= retries; i++) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      console.log('Neon PostgreSQL connected & awake');
      return;
    } catch (err) {
      console.log(`Waiting for Neon DB to wake up (attempt ${i}/${retries})...`);
      await new Promise((res) => setTimeout(res, 2500));
    }
  }
}

connectWithRetry();

setInterval(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (_) {}
}, 4 * 60 * 1000);

module.exports = prisma;