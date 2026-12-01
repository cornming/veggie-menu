import type { Context } from '@netlify/functions';
import aiProxyHandler from '../netlify/functions/ai-proxy.js';

const emptyContext = {} as Context;

export const POST = (req: Request) => aiProxyHandler(req, emptyContext);
