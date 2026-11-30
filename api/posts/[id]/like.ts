import type { Context } from '@netlify/functions';
import postLikeHandler from '../../../netlify/functions/post-like.js';

const emptyContext = {} as Context;

export const POST = (req: Request) => postLikeHandler(req, emptyContext);
