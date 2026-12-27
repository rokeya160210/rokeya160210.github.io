import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router-dom';
import { PublicApp, pageTitle } from './public/PublicApp';
import type { SiteContent } from './lib/types';

export const render = (content: SiteContent) => renderToString(<StrictMode><StaticRouter location="/"><Routes><Route path="*" element={<PublicApp initial={content} />} /></Routes></StaticRouter></StrictMode>);
export { pageTitle };
