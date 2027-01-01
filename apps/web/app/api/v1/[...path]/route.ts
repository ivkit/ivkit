import { handleApiProxyRequest } from "../../../../src/server/apiProxy.server";

interface RouteContext {
  params: {
    path?: string[];
  };
}

export function GET(request: Request, context: RouteContext) {
  return handleApiProxyRequest(request, context.params?.path ?? []);
}

export function POST(request: Request, context: RouteContext) {
  return handleApiProxyRequest(request, context.params?.path ?? []);
}
