// Helper functions

const checkAuthentication = (req, env) => {
	if (req.headers.get('authorization') !== env.DROPTOP_APIKEY) {
		return createErrorResponse('Unauthorized', 401, 'You need to specify a valid API KEY.');
	}
	return null;
};

const createErrorResponse = (type, status, message) => {
	return new Response(
		JSON.stringify({
			error: { type, status, message },
		}),
		{ status },
	);
};

const createGitHubHeaders = (githubApiKey) => ({
	Accept: 'application/vnd.github+json',
	Authorization: `Bearer ${githubApiKey}`,
	'X-GitHub-Api-Version': '2026-03-10',
	'User-Agent': 'droptop-api',
});

const encodeJsonContent = (data) => Buffer.from(JSON.stringify(data, null, 4), 'utf8').toString('base64');

const decodeJsonContent = (content) => JSON.parse(Buffer.from(content, 'base64').toString('utf8'));

const handleError = (error) => {
	if (error instanceof Response) {
		return error;
	}
	throw error;
};

const validateNumericId = (id) => {
	if (isNaN(id)) {
		return createErrorResponse('Invalid id', 400, `The '${id}' id is not a number.`);
	}
	return null;
};

// '4.XXY' first, then the 'NN' mini version
const isNewerVersion = (a, b) => {
	const versionDiff = Number(a.version) - Number(b.version);
	return versionDiff !== 0 ? versionDiff > 0 : Number(a.miniversion) > Number(b.miniversion);
};

const getLegacyEntry = ({ legacy }) => {
	if (!legacy?.version) return {};

	return { legacy: { version: legacy.version, miniversion: legacy.miniversion } };
};

const getBetaEntry = ({ base, legacy, beta }) => {
	const stable = legacy?.version ? legacy : base;
	if (!beta?.version || !isNewerVersion(beta, stable)) return {};

	const { version, miniversion } = beta;
	return { beta: { version, miniversion, tag: `v${version}.${miniversion}` } };
};

export {
	checkAuthentication,
	createErrorResponse,
	createGitHubHeaders,
	decodeJsonContent,
	encodeJsonContent,
	getBetaEntry,
	getLegacyEntry,
	handleError,
	validateNumericId,
};
