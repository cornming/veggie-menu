import type { Context } from '@netlify/functions';
import commentDetailHandler from '../../netlify/functions/comment-detail.js';

const emptyContext = {} as Context;

export const DELETE = (req: Request) => commentDetailHandler(req, emptyContext);
