import type { Context } from '@netlify/functions';
import postDetailHandler from '../../../netlify/functions/post-detail.js';

const emptyContext = {} as Context;

export const GET = (req: Request) => postDetailHandler(req, emptyContext);
export const PATCH = (req: Request) => postDetailHandler(req, emptyContext);
export const DELETE = (req: Request) => postDetailHandler(req, emptyContext);
