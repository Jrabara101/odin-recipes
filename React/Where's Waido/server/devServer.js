import http from 'node:http';
import process from 'node:process';
import { createApiHandler } from './app.js';

const port = Number(process.env.PORT || 3001);
const apiHandler = createApiHandler();

const server = http.createServer((req, res) => {
  apiHandler(req, res);
});

server.listen(port, () => {
  console.log(`[waldo-api] listening on http://localhost:${port}`);
});
