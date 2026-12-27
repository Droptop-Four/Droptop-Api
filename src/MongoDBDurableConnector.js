import { DurableObject } from 'cloudflare:workers';
import { MongoClient } from 'mongodb';

const CACHE_MS = 60_000;

export class MongoDBDurableConnector extends DurableObject {
	constructor(state, env) {
		super(state, env);
		this.env = env;
		this.client = null;
		this.connection = null;
		this.cache = new Map();
	}

	cached(key, load) {
		const entry = this.cache.get(key);
		if (entry && Date.now() < entry.expires) return entry.promise;

		const promise = load().catch((error) => {
			this.cache.delete(key);
			throw error;
		});
		this.cache.set(key, { promise, expires: Date.now() + CACHE_MS });

		return promise;
	}

	ensureConnection() {
		this.connection ??= this.connect().catch((error) => {
			this.connection = null;
			throw error;
		});

		return this.connection;
	}

	async connect() {
		const client = new MongoClient(this.env.MONGO_URI);

		try {
			await client.connect();
		} catch (error) {
			await client.close().catch(() => {});
			throw error;
		}

		this.client = client;
	}

	async findOne(dbName, collectionName, { id, uuid, name, query } = {}) {
		await this.ensureConnection();

		const collection = this.client.db(dbName).collection(collectionName);
		let searchQuery = {};

		if (id !== undefined) {
			searchQuery = { id: Number(id) };
		} else if (uuid !== undefined) {
			searchQuery = { uuid: uuid };
		} else if (name !== undefined) {
			searchQuery = { name: name };
		} else if (query !== undefined) {
			searchQuery = query;
		}

		return await collection.findOne(searchQuery, { projection: { _id: 0 } });
	}

	async findAll(dbName, collectionName) {
		await this.ensureConnection();

		const collection = this.client.db(dbName).collection(collectionName);

		return await collection.find({}, { projection: { _id: 0 } }).toArray();
	}

	async getCachedVersion(dbName, collectionName) {
		return await this.cached('version', () => this.findOne(dbName, collectionName));
	}

	async getCachedAppVersions(dbName, collectionName) {
		return await this.cached('appVersions', async () => {
			await this.ensureConnection();

			const collection = this.client.db(dbName).collection(collectionName);

			return await collection.find({}, { projection: { _id: 0, name: 1, version: 1 } }).toArray();
		});
	}

	async updateDownloads(dbName, collectionName, uuid) {
		await this.ensureConnection();

		const collection = this.client.db(dbName).collection(collectionName);

		return await collection.findOneAndUpdate(
			{ uuid: uuid },
			{ $inc: { downloads: 1 } },
			{ projection: { _id: 0 }, returnDocument: 'after' },
		);
	}
}
