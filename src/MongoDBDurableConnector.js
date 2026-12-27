import { DurableObject } from 'cloudflare:workers';
import { MongoClient } from 'mongodb';

export class MongoDBDurableConnector extends DurableObject {
	constructor(state, env) {
		super(state, env);
		this.env = env;
		this.client = null;
		this.connection = null;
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
