/**
 * Non-destructive, idempotent MongoDB migration utility.
 * Copies all collections & documents from SOURCE_DB (default: hospital_nexus)
 * into TARGET_DB (default: medisphere) without deleting or modifying the source database.
 */
const mongoose = require('mongoose');
const env = require('../config/env');

const SOURCE_DB_NAME = process.env.MIGRATE_SOURCE_DB || 'hospital_nexus';
const TARGET_DB_NAME = process.env.MIGRATE_TARGET_DB || 'medisphere';

async function migrateDatabase() {
  const baseUri = env.mongodbUri.replace(/\/[^/?]+(\?.*)?$/, '');
  const conn = await mongoose.createConnection(`${baseUri}/${SOURCE_DB_NAME}`).asPromise();

  try {
    const sourceDb = conn.useDb(SOURCE_DB_NAME).db;
    const targetDb = conn.useDb(TARGET_DB_NAME).db;

    const collections = await sourceDb.listCollections().toArray();
    if (collections.length === 0) {
      console.log(`[Migrate] No collections found in "${SOURCE_DB_NAME}".`);
      return;
    }

    for (const col of collections) {
      if (col.name.startsWith('system.')) continue;

      const srcCol = sourceDb.collection(col.name);
      const dstCol = targetDb.collection(col.name);

      const docs = await srcCol.find({}).toArray();
      if (docs.length === 0) {
        console.log(`[Migrate] ${col.name}: 0 documents (skipped)`);
        continue;
      }

      const ops = docs.map((doc) => ({
        updateOne: {
          filter: { _id: doc._id },
          update: { $setOnInsert: doc },
          upsert: true,
        },
      }));

      const result = await dstCol.bulkWrite(ops, { ordered: false });
      console.log(
        `[Migrate] ${col.name}: source=${docs.length}, inserted=${result.upsertedCount || 0}`
      );
    }

    console.log(
      `\n[Migrate] Safe copy complete (${SOURCE_DB_NAME} -> ${TARGET_DB_NAME}). Source database "${SOURCE_DB_NAME}" was left untouched.`
    );
  } finally {
    await conn.close();
  }
}

migrateDatabase().catch((err) => {
  console.error('[Migrate] Error:', err);
  process.exit(1);
});
