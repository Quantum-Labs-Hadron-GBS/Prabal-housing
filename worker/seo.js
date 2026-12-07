// Server-side touches that help search engines read pages without running JavaScript.

import { escapeHTML } from './util.js';
import * as db from './db.js';

function formatPrice(p) {
    if (p.price_label) return p.price_label;
    if (!p.price_lakhs) return 'Price on request';
    const trim = n => n.toFixed(2).replace(/\.?0+$/, '');
    const label = p.price_lakhs >= 100 ? `₹${trim(p.price_lakhs / 100)} Cr` : `₹${trim(p.price_lakhs)} L`;
    return p.price_onwards ? `${label} onwards` : label;
}

function projectItem(p) {
    const has = (text, part) => !part || text.toLowerCase().includes(part.toLowerCase());
    // Titles often already start with the builder ("LODHA MASSIMO"), and locations often end in the city.
    const builderWord = (p.developer || '').split(/\s+/)[0];
    const name = has(p.title, builderWord) ? p.title : `${p.title} by ${p.developer}`;
    const place = has(p.location, p.city) ? p.location : `${p.location}, ${p.city}`;
    const details = [p.configurations.join(', '), formatPrice(p), p.status === 'new_launch' ? 'New launch' : '']
        .filter(Boolean).join(' · ');
    return `<li><strong>${escapeHTML(name)}</strong>, ${escapeHTML(place)}<span>${escapeHTML(details)}</span></li>`;
}

/**
 * /properties: fill <ul data-project-index> with the live, open listings so the page
 * carries real content in its HTML (the card grid itself is drawn by js/listings.js).
 * If the database is unavailable the page is returned unchanged.
 */
export async function withProjectIndex(response, env) {
    let open = [];
    try {
        open = (await db.listProperties(env)).filter(p => p.status !== 'closed');
    } catch (err) {
        console.error('project index', err);
        return response;
    }
    if (!open.length) return response;
    const items = open.map(projectItem).join('');
    return new HTMLRewriter()
        .on('ul[data-project-index]', { element: el => el.setInnerContent(items, { html: true }) })
        .transform(response);
}
