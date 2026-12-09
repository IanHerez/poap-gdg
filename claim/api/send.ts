// Función serverless de Vercel: POST /api/send
import { handleRelay } from "./_relay.js";

export async function POST(request: Request): Promise<Response> {
  return handleRelay(request, process.env);
}
