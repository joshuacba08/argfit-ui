import { handleArgfitMcpRequest } from '../tools/mcp/dist/http.js';

export const config = {
  maxDuration: 10,
};

/** @type {typeof handleArgfitMcpRequest} */
export default async function handler(request, response) {
  await handleArgfitMcpRequest(request, response);
}
