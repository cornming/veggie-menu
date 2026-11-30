import type { Context } from '@netlify/functions';
import postCommentsHandler from '../../../netlify/functions/post-comments.js';

const emptyContext = {} as Context;

export const GET = (req: Request) => postCommentsHandler(req, emptyContext);
export const POST = (req: Request) => postCommentsHandler(req, emptyContext);
