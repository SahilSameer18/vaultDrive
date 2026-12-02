import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URL;

const adapter = new PrismaNeon({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 5000, max: 10 });

const prisma = new PrismaClient({ adapter });

export default prisma;

