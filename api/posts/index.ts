import type { Context } from '@netlify/functions';
import postsHandler from '../../netlify/functions/posts.js';

const emptyContext = {} as Context;

export const GET = (req: Request) => postsHandler(req, emptyContext);
export const POST = (req: Request) => postsHandler(req, emptyContext);
