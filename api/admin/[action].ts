import type { Context } from '@netlify/functions';
import adminHandler from '../../netlify/functions/admin.js';

const emptyContext = {} as Context;

export const GET = (req: Request) => adminHandler(req, emptyContext);
export const POST = (req: Request) => adminHandler(req, emptyContext);
