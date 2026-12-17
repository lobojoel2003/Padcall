#!/usr/bin/env node
/**
 * Padcall production server.
 *
 *   node server.js
 *
 * Serves the built app over HTTP and, when a certificate is configured, over
 * HTTPS as well. Phones scanning a card's QR code use plain HTTP; tablets that
 * scan with the live camera need HTTPS, because browsers only allow camera
 * access from a secure origin.
 *
 * Environment:
 *   PORT                 HTTP port (default 3000)
 *   HOST                 Listen address (default 0.0.0.0)
 *   PADCALL_DB           SQLite file (default ./data/padcall.db)
 *   PADCALL_TLS_CERT     PEM certificate file, enables HTTPS
 *   PADCALL_TLS_KEY      PEM private key file
 *   PADCALL_HTTPS_PORT   HTTPS port (default 3443)
 */
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';

// node:sqlite prints an experimental warning on every start; it is expected.
process.removeAllListeners('warning');
process.on('warning', (warning) => {
	if (warning.name === 'ExperimentalWarning' && /SQLite/i.test(warning.message)) return;
	console.warn(warning);
});

// The app works out its own origin from the Host header and this header, which
// the server sets itself, so the same build answers on any address or name.
const PROTO_HEADER = 'x-padcall-forwarded-proto';
process.env.PROTOCOL_HEADER = PROTO_HEADER;

const { handler } = await import('./build/handler.js');

const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 3000);

/** @param {'http' | 'https'} proto */
function withProto(proto) {
	/** @type {http.RequestListener} */
	return (req, res) => {
		req.headers[PROTO_HEADER] = proto;
		handler(req, res, () => {
			res.statusCode = 404;
			res.end('Not found');
		});
	};
}

/** @type {(http.Server | https.Server)[]} */
const servers = [];

const plain = http.createServer(withProto('http'));
plain.listen(port, host, () => console.info(`[padcall] listening on http://${host}:${port}`));
servers.push(plain);

if (process.env.PADCALL_TLS_CERT && process.env.PADCALL_TLS_KEY) {
	const httpsPort = Number(process.env.PADCALL_HTTPS_PORT || 3443);
	const secure = https.createServer(
		{ cert: readFileSync(process.env.PADCALL_TLS_CERT), key: readFileSync(process.env.PADCALL_TLS_KEY) },
		withProto('https')
	);
	secure.listen(httpsPort, host, () => console.info(`[padcall] listening on https://${host}:${httpsPort}`));
	servers.push(secure);
}

for (const server of servers) {
	// Server-Sent Events hold connections open; do not time them out.
	server.requestTimeout = 0;
	server.keepAliveTimeout = 65_000;
}

function shutdown() {
	console.info('[padcall] shutting down');
	for (const server of servers) {
		server.close();
		server.closeAllConnections?.();
	}
	setTimeout(() => process.exit(0), 2_000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
