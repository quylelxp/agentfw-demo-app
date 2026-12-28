import { createServer } from "node:http";
import { createApp } from "./src/api/app.js";

const port = Number(process.env.PORT ?? 8080);
const version = process.env.APP_SHA ?? "dev";
createServer(createApp({ version })).listen(port, () => console.log(`listening on :${port}, version ${version}`));
