import type { Context } from '@netlify/functions';
import reportHandler from '../netlify/functions/report';

const emptyContext = {} as Context;

export const POST = (req: Request) => reportHandler(req, emptyContext);
