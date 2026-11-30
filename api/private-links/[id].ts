import type { Context } from '@netlify/functions';
import privateLinksHandler from '../../netlify/functions/private-links';

const emptyContext = {} as Context;

export const GET = (req: Request) => privateLinksHandler(req, emptyContext);
