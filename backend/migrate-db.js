import 'dotenv/config';
import mongoose from 'mongoose';

const sourceUri = process.env.MONGO_SOURCE_URI?.trim() || process.env.MONGO_URI?.trim();
const targetUri = process.env.MONGO_TARGET_URI?.trim();
const dryRun = process.argv.includes('--dry-run');
const mergeExistingUsers = process.argv.includes('--merge-existing-users');
const batchSize = 500;

if (!sourceUri) {
  throw new Error('Set MONGO_SOURCE_URI or MONGO_URI to the source database connection string.');
}
if (!targetUri) {
  throw new Error('Set MONGO_TARGET_URI to the destination database connection string.');
}

function databaseIdentity(uri) {
  const parsed = new URL(uri);
  const database = decodeURIComponent(parsed.pathname.replace(/^\/+/, '')) || 'test';
  return `${parsed.protocol}//${parsed.host.toLowerCase()}/${database}`;
}

function collectionList(connection) {
  return connection.db.listCollections({}, { nameOnly: false }).toArray();
}

async function copyCollection(sourceInfo, sourceDb, targetDb, targetCollectionNames, targetInitialCounts) {
  const { name, options = {} } = sourceInfo;
  const sourceCollection = sourceDb.collection(name);
  const targetCollection = targetCollectionNames.has(name)
    ? targetDb.collection(name)
    : await targetDb.createCollection(name, options);
  const sourceCount = await sourceCollection.countDocuments();
  const expectedTargetCount = sourceCount + (targetInitialCounts.get(name) || 0);

  const indexes = (await sourceCollection.indexes())
    .filter(index => index.name !== '_id_')
    .map(({ ns, v, background, ...index }) => index);
  if (indexes.length) {
    await targetCollection.createIndexes(indexes);
  }

  let batch = [];
  for await (const document of sourceCollection.find({}).batchSize(batchSize)) {
    batch.push(document);
    if (batch.length === batchSize) {
      await targetCollection.insertMany(batch);
      batch = [];
    }
  }
  if (batch.length) {
    await targetCollection.insertMany(batch);
  }

  const targetCount = await targetCollection.countDocuments();
  if (targetCount !== expectedTargetCount) {
    throw new Error(`Count mismatch after copying ${name}: expected=${expectedTargetCount}, target=${targetCount}.`);
  }

  return { name, count: sourceCount };
}

let source;
let target;
try {
  if (databaseIdentity(sourceUri) === databaseIdentity(targetUri)) {
    throw new Error('Source and target point to the same database. Migration cancelled.');
  }

  source = await mongoose.createConnection(sourceUri).asPromise();
  target = await mongoose.createConnection(targetUri).asPromise();

  const sourceInfos = await collectionList(source);
  const targetInfos = await collectionList(target);
  const sourceCollections = sourceInfos.filter(info => !info.name.startsWith('system.'));
  const targetCollections = targetInfos.filter(info => !info.name.startsWith('system.'));
  const unsupportedSourceCollections = sourceCollections.filter(info => info.type !== 'collection');

  if (unsupportedSourceCollections.length) {
    throw new Error(
      `Source contains unsupported non-collection namespaces: ${unsupportedSourceCollections.map(info => info.name).join(', ')}.`
    );
  }
  const unsupportedTargetCollections = targetCollections.filter(info => info.type !== 'collection');
  if (unsupportedTargetCollections.length) {
    throw new Error(
      `Target contains unsupported non-collection namespaces: ${unsupportedTargetCollections.map(info => info.name).join(', ')}. No data was copied.`
    );
  }

  const targetCounts = await Promise.all(
    targetCollections.map(async info => ({
      name: info.name,
      count: await target.db.collection(info.name).countDocuments()
    }))
  );
  const nonEmptyTargets = targetCounts.filter(collection => collection.count > 0);
  const nonUserData = nonEmptyTargets.filter(collection => collection.name !== 'users');
  if (nonUserData.length) {
    throw new Error(
      `Target contains documents outside the users collection: ${nonUserData.map(info => info.name).join(', ')}. No data was copied.`
    );
  }

  const existingUserCount = targetCounts.find(info => info.name === 'users')?.count || 0;
  if (existingUserCount && !mergeExistingUsers) {
    throw new Error('Target already has users. Re-run with --merge-existing-users only if you intend to preserve them and add the source users.');
  }
  if (existingUserCount) {
    const sourceUsers = await source.db.collection('users').find({}, { projection: { _id: 1, email: 1 } }).toArray();
    const targetUsers = await target.db.collection('users').find({}, { projection: { _id: 1, email: 1 } }).toArray();
    const sourceEmails = new Set(sourceUsers.map(user => user.email?.trim().toLowerCase()));
    const sourceIds = new Set(sourceUsers.map(user => String(user._id)));
    const conflictingEmails = targetUsers.filter(user => sourceEmails.has(user.email?.trim().toLowerCase()));
    const conflictingIds = targetUsers.filter(user => sourceIds.has(String(user._id)));
    if (conflictingEmails.length || conflictingIds.length) {
      throw new Error('Target users conflict with source users by email or ID. No data was copied.');
    }
  }

  const targetCollectionNames = new Set(targetCollections.map(info => info.name));
  const targetInitialCounts = new Map(targetCounts.map(info => [info.name, info.count]));
  const sourceCounts = await Promise.all(
    sourceCollections.map(async info => ({
      name: info.name,
      count: await source.db.collection(info.name).countDocuments()
    }))
  );
  const totalDocuments = sourceCounts.reduce((total, collection) => total + collection.count, 0);

  console.log(
    `${dryRun ? 'Dry run' : 'Migration'}: ${sourceCollections.length} source collections, ${totalDocuments} source documents.`
  );
  if (existingUserCount) {
    console.log(`Existing target users preserved: ${existingUserCount}`);
  }
  for (const collection of sourceCounts) {
    console.log(`${collection.name}: ${collection.count}`);
  }

  if (!dryRun) {
    for (const info of sourceCollections) {
      await copyCollection(info, source.db, target.db, targetCollectionNames, targetInitialCounts);
    }
    console.log('Migration completed and document counts verified.');
  }
} finally {
  if (source) await source.close();
  if (target) await target.close();
}
